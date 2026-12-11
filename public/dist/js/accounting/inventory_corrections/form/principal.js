import { api_get } from "../../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { buscarInventario, textoInventario, buscarItemInventario, textoItemInventario } from "../../../helpers/buscas/inventario.js";
import { casasDecimais, quantidadeBr, motivoBloqueio, verInventario, seloEntSai, seloStatus } from "../utils/listagem.js";

/*
 * Lançamento de correção do inventário SPED (criar, editar e visualizar), como u_cadastroCorrecaoInventarioSped.pas do
 * desktop, com as correções do commit 40a366ca4:
 *   - inventário encerrado (das empresas liberadas) obrigatório; abre no último encerrado, como o desktop;
 *   - produto que é item do inventário, quantidade maior que zero, entrada/saída e data até a data final do inventário;
 *   - a quantidade é gravada na unidade padrão de entrada do produto (na alteração do mesmo produto, fica a do lançamento);
 *   - lançamento já usado no bloco K do SPED não é alterado.
 * A API confere tudo de novo (422 com a lista dos problemas, 409 para o lançamento usado no bloco K).
 */

let alterado = false;
let registro = null;
let inventario = null; // { id, codigo, filial, empresa, data_inicial, data_final, situacao, situacao_nome }
let produto = null; // { produto, descricao, referencia, qtde_inventario, unidade: { item, sigla, fator_val, fator_qtde } | null }

const urlBase = () => window.base_url || "";
const LISTAGEM = () => urlBase() + "/accounting/inventory_corrections";
const dataBr = (iso) => (iso && /^\d{4}-\d{2}-\d{2}/.test(iso) ? iso.slice(0, 10).split("-").reverse().join("/") : "—");
const numeroBr = (v) => (Number(v) || 0).toLocaleString("pt-BR", { maximumFractionDigits: 7 });

function escapar(texto) {
    return String(texto ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

/** "1.234,5" ou "1234.5" → 1234.5; NaN se não for número. */
function lerQuantidade(texto) {
    const t = String(texto || "").trim();
    if (!t) return NaN;
    const valor = Number(t.includes(",") ? t.replace(/\./g, "").replace(",", ".") : t);
    return Number.isFinite(valor) ? valor : NaN;
}

/** Quantidade no campo, sem separador de milhar (para não ser lida como decimal), com as casas da empresa. */
function quantidadeCampo(valor, filial) {
    const casas = Number(casasDecimais.porEmpresa[filial] ?? 2);
    return (Number(valor) || 0).toLocaleString("pt-BR", { useGrouping: false, minimumFractionDigits: 0, maximumFractionDigits: Math.max(casas, 7) });
}

const SITUACOES = {
    E: '<span class="badge badge-success">Encerrado</span>',
    A: '<span class="badge badge-info">Aberto</span>',
    X: '<span class="badge badge-danger">Com erro</span>',
};

function mostrarInventario(inv) {
    inventario = inv;
    $("#inventario_id").val(inv ? inv.id : "");
    $("#inventario_texto").text(inv ? textoInventario(inv) : "Selecione o inventário").toggleClass("text-muted", !inv).toggleClass("is-invalid", false);
    $("#inv_empresa").text(inv ? `${inv.filial}${inv.empresa ? ` - ${inv.empresa}` : ""}` : "—");
    $("#inv_data_inicial").text(inv ? dataBr(inv.data_inicial) : "—");
    $("#inv_data_final").text(inv ? dataBr(inv.data_final) : "—");
    $("#inv_situacao").html(inv ? SITUACOES[inv.situacao] || escapar(inv.situacao_nome || inv.situacao) : "—");
    // A data da correção vai até a data final do inventário
    $("#data_mvto").attr("max", inv && inv.data_final ? String(inv.data_final).slice(0, 10) : "2099-12-31");
}

function mostrarProduto(p, unidadeLancamento = null) {
    produto = p;
    $("#produto").val(p ? p.produto : "");
    $("#produto_texto").text(p ? textoItemInventario(p) : "Selecione o produto").toggleClass("text-muted", !p);
    if (p) $("#produto_texto").removeClass("is-invalid");
    $("#qtde_inventario").text(p && p.qtde_inventario !== null && p.qtde_inventario !== undefined
        ? quantidadeBr(p.qtde_inventario, inventario ? inventario.filial : null)
        : "—");
    const unidade = unidadeLancamento || (p && p.unidade ? p.unidade.sigla : "");
    $("#unidade").text(unidade || (p ? "Sem unidade padrão de entrada" : "—"));
    $("#alerta_produto").addClass("d-none").text("");
    if (p && !unidadeLancamento && !p.unidade) {
        $("#alerta_produto").removeClass("d-none").text(`O produto ${p.produto} não tem unidade padrão de entrada no cadastro: marque uma em Produtos antes de lançar a correção.`);
    }
    if (p && Number(p.qtde_inventario) < 0) {
        $("#alerta_produto").removeClass("d-none").text(`A quantidade do produto no inventário está negativa (${quantidadeBr(p.qtde_inventario, inventario ? inventario.filial : null)}).`);
    }
}

/** O produto como item do inventário (quantidade no inventário e unidade padrão de entrada); null se não for item. */
async function lerProdutoDoInventario(inventarioId, codigo) {
    const r = await api_requisicao("GET", `/contabil_correcao_inventario/produto?inventario=${encodeURIComponent(inventarioId)}&produto=${encodeURIComponent(codigo)}`);
    return r.ok && r.dados ? r.dados : null;
}

async function escolherProduto(p) {
    if (!inventario) return;
    const item = await lerProdutoDoInventario(inventario.id, p.produto);
    if (!item) {
        Swal.fire({ icon: "warning", title: "Produto não disponível", text: `O produto ${p.produto} não é item do inventário ${inventario.codigo}.` });
        return;
    }
    // Mesmo produto do lançamento na alteração: a unidade continua a do lançamento
    const mesmo = registro && registro.produto === item.produto;
    mostrarProduto(item, mesmo ? registro.unidade : null);
    alterado = true;
    $("#quantidade").trigger("focus");
}

async function escolherInventario(inv) {
    const anterior = inventario;
    mostrarInventario(inv);
    alterado = true;
    // Outro inventário: o produto só fica se também for item dele
    if (produto && (!anterior || anterior.id !== inv.id)) {
        const item = await lerProdutoDoInventario(inv.id, produto.produto);
        if (item) {
            const mesmo = registro && registro.produto === item.produto;
            mostrarProduto(item, mesmo ? registro.unidade : null);
        } else {
            const codigo = produto.produto;
            mostrarProduto(null);
            $("#alerta_produto").removeClass("d-none").text(`O produto ${codigo} não é item do inventário ${inv.codigo}: escolha outro produto.`);
        }
    }
}

function abrirBuscaInventario() {
    buscarInventario({
        titulo: "Selecionar inventário encerrado",
        params: { situacao: "E" },
        aoSelecionar: (r) => escolherInventario({
            id: r.id, codigo: r.codigo, filial: r.filial, empresa: r.empresa, data_inicial: r.data_inicial,
            data_final: r.data_final, situacao: r.situacao, situacao_nome: r.situacao_nome,
        }),
    });
}

function abrirBuscaProduto() {
    if (!inventario) {
        Swal.fire({ icon: "info", title: "Escolha o inventário", text: "O produto é escolhido entre os itens do inventário: escolha o inventário antes." })
            .then(() => $("#inventario_texto").trigger("focus"));
        return;
    }
    buscarItemInventario({
        inventarioId: inventario.id,
        titulo: `Produtos do inventário ${inventario.codigo}`,
        aoSelecionar: (p) => escolherProduto(p),
    });
}

function lerDados() {
    return {
        inventario_id: Number($("#inventario_id").val()) || 0,
        produto: Number($("#produto").val()) || 0,
        quantidade: lerQuantidade($("#quantidade").val()),
        ent_sai: $("#ent_sai").val(),
        data_mvto: $("#data_mvto").val(),
    };
}

function validar() {
    $(".is-invalid").removeClass("is-invalid");
    const pendentes = [];
    const d = lerDados();
    if (!d.inventario_id) pendentes.push({ campo: "#inventario_texto", texto: "Inventário" });
    else if (inventario && inventario.situacao !== "E") pendentes.push({ campo: "#inventario_texto", texto: `O inventário ${inventario.codigo} não está encerrado` });
    if (!d.produto) pendentes.push({ campo: "#produto_texto", texto: "Produto (item do inventário)" });
    else if (produto && !produto.unidade && !(registro && registro.produto === d.produto)) {
        pendentes.push({ campo: "#produto_texto", texto: "Produto sem unidade padrão de entrada no cadastro" });
    }
    if (!(d.quantidade > 0)) pendentes.push({ campo: "#quantidade", texto: "Quantidade para correção maior que zero" });
    if (!d.ent_sai) pendentes.push({ campo: "#ent_sai", texto: "Entrada ou saída" });
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d.data_mvto || "")) pendentes.push({ campo: "#data_mvto", texto: "Data da correção" });
    else if (inventario && inventario.data_final && d.data_mvto > String(inventario.data_final).slice(0, 10)) {
        pendentes.push({ campo: "#data_mvto", texto: `Data da correção até a data final do inventário (${dataBr(inventario.data_final)})` });
    }
    if (!pendentes.length) return true;

    pendentes.forEach((p) => $(p.campo).addClass("is-invalid"));
    Swal.fire({
        icon: "warning",
        title: "Revise os campos",
        html: `<ul class="text-left mb-0">${pendentes.map((p) => `<li>${escapar(p.texto)}</li>`).join("")}</ul>`,
    }).then(() => $(pendentes[0].campo).trigger("focus"));
    return false;
}

/** Prepara a próxima correção: o inventário, a data e a entrada/saída ficam; o produto e a quantidade são limpos. */
function prepararOutro() {
    mostrarProduto(null);
    $("#quantidade").val("");
    alterado = false;
    $("#produto_buscar").trigger("focus");
}

async function salvar(modo, incluirOutro = false) {
    if (!validar()) return;

    const $botoes = $("#btn_salvar, #btn_salvar_outro").prop("disabled", true);
    const $botao = incluirOutro ? $("#btn_salvar_outro") : $("#btn_salvar");
    const original = $botao.html();
    $botao.html('<span class="spinner-border spinner-border-sm mr-1"></span> Salvando...');
    // A API devolve o motivo (403 com o caminho da permissão, 422 com os campos, 409 usado no bloco K); os dados ficam na tela
    const resultado = modo === "edit"
        ? await api_requisicao("PUT", "/contabil_correcao_inventario/" + encodeURIComponent($("#id").val()), lerDados())
        : await api_requisicao("POST", "/contabil_correcao_inventario/", lerDados());
    $botoes.prop("disabled", false);
    $botao.html(original);
    if (!resultado.ok) {
        avisarErroApi(resultado, "Não foi possível salvar a correção");
        return;
    }

    const r = resultado.dados && resultado.dados.registro;
    toastr["success"](modo === "edit"
        ? "Correção alterada."
        : `Correção do produto ${r ? r.produto : ""} gravada no inventário ${r ? r.inventario : ""} (item ${r ? r.item : ""}).`, "Sucesso");
    if (incluirOutro) {
        prepararOutro();
        return;
    }
    alterado = false;
    setTimeout(() => (location.href = LISTAGEM()), 600);
}

function mostrar(r, modo) {
    registro = r;
    $("#titulo_lancamento").text(`nº ${r.codigo}`);
    mostrarInventario(r.inventario_encontrado
        ? {
            id: r.inventario_id, codigo: r.inventario, filial: r.filial, empresa: r.empresa, data_inicial: r.data_inicial,
            data_final: r.data_final, situacao: r.situacao_inventario, situacao_nome: r.situacao_inventario_nome,
        }
        : null);
    if (!r.inventario_encontrado) {
        $("#inventario_texto").text(`Inventário ${r.inventario} (não encontrado)`).removeClass("text-muted");
        $("#inv_situacao").html('<span class="badge badge-danger">Não encontrado</span>');
    }
    mostrarProduto({
        produto: r.produto, descricao: r.descricao, referencia: r.referencia, qtde_inventario: r.qtde_inventario,
        unidade: r.item_unid ? { item: r.item_unid, sigla: r.unidade, fator_val: r.fator_val, fator_qtde: r.fator_qtde } : null,
    }, r.unidade || "—");
    $("#quantidade").val(modo === "view" ? quantidadeBr(r.quantidade, r.filial) : quantidadeCampo(r.quantidade, r.filial));
    $("#ent_sai").val(r.ent_sai);
    $("#data_mvto").val(r.data_mvto ? String(r.data_mvto).slice(0, 10) : "");
    $("#lanc_codigo").text(r.codigo);
    $("#lanc_item").text(r.item || "—");
    $("#lanc_fatores").text(`Valor ${numeroBr(r.fator_val)} · Quantidade ${numeroBr(r.fator_qtde)}`);
    $("#lanc_status").html(`${seloStatus(r)} ${seloEntSai(r)}`);

    const motivo = motivoBloqueio(r);
    if (motivo) $("#alerta_bloqueio").removeClass("d-none").text(motivo);
    if (modo === "view") {
        if (motivo) $("#btn_editar").attr({ href: "#", "data-indisponivel": motivo });
        if (r.inventario_encontrado) $("#btn_ver_inventario").on("click", () => verInventario(r));
        else $("#btn_ver_inventario").attr("data-indisponivel", "O inventário deste lançamento não existe mais (pode ter sido excluído).");
    }
}

async function carregar(modo) {
    const resultado = await api_requisicao("GET", "/contabil_correcao_inventario/" + encodeURIComponent($("#id").val()));
    if (!resultado.ok || !resultado.dados || resultado.dados.codigo === undefined) {
        if (resultado.status && resultado.status !== 404) {
            await avisarErroApi(resultado, "Não foi possível abrir a correção");
        } else {
            await Swal.fire({ icon: "error", title: "Lançamento não encontrado", text: resultado.mensagem || "Ele pode ter sido excluído ou ser de uma empresa não liberada para você." });
        }
        location.href = LISTAGEM();
        return false;
    }
    const r = resultado.dados;
    // Usado no bloco K, inventário excluído ou reaberto: a edição volta para a visualização com a explicação
    const motivo = motivoBloqueio(r);
    if (modo === "edit" && motivo) {
        Swal.fire({ icon: "info", title: "Lançamento não pode ser alterado", text: motivo })
            .then(() => (location.href = `${LISTAGEM()}/view/${encodeURIComponent($("#id").val())}`));
        return false;
    }
    mostrar(r, modo);
    return true;
}

async function carregarOpcoes() {
    const r = await api_get("/contabil_correcao_inventario/opcoes").catch(() => null);
    if (r && r.decimais) casasDecimais.porEmpresa = r.decimais;
    return r || {};
}

export function iniciarFormulario(modo) {
    $(async function () {
        const opcoes = await carregarOpcoes();
        if (modo !== "create") {
            iniciarHistorico({ tabela: "correcao_inventario_sped", registroId: $("#id").val() });
            if (!(await carregar(modo))) return;
        } else {
            // Nova: o último inventário encerrado das empresas liberadas (como o desktop) e a data de hoje, limitada à
            // data final dele; entrada por padrão
            mostrarInventario(opcoes.ultimo_inventario || null);
            mostrarProduto(null);
            const hoje = opcoes.hoje || new Date().toISOString().slice(0, 10);
            const limite = inventario && inventario.data_final ? String(inventario.data_final).slice(0, 10) : "";
            $("#data_mvto").val(limite && hoje > limite ? limite : hoje);
            $("#ent_sai").val("E").trigger("change");
            if (!opcoes.ultimo_inventario) {
                $("#alerta_bloqueio").removeClass("d-none")
                    .text("Nenhum inventário encerrado nas empresas liberadas para você. A correção só vale para inventário encerrado: encerre o inventário em Inventários.");
            }
        }
        if (modo === "view") return;

        $("#inventario_texto, #inventario_buscar").on("click", abrirBuscaInventario);
        $("#produto_texto, #produto_buscar").on("click", abrirBuscaProduto);
        $("#quantidade").on("keydown", (e) => {
            if (e.key === "Enter") {
                e.preventDefault();
                salvar(modo);
            }
        });
        $("#quantidade").on("blur", function () {
            const valor = lerQuantidade($(this).val());
            if (Number.isFinite(valor) && inventario) $(this).val(quantidadeCampo(valor, inventario.filial));
        });
        $("#form-correcao").on("input change", () => (alterado = true));
        // O campo corrigido deixa de aparecer como pendente
        $("#form-correcao").on("input change", "input, select", function () {
            $(this).removeClass("is-invalid");
        });
        $("#btn_salvar").on("click", () => salvar(modo));
        $("#btn_salvar_outro").on("click", () => salvar(modo, true));
        $(window).on("beforeunload", (e) => {
            if (!alterado) return undefined;
            e.preventDefault();
            return "";
        });
        alterado = false;
        (modo === "create" ? (inventario ? $("#produto_buscar") : $("#inventario_buscar")) : $("#quantidade")).trigger("focus");
    });
}

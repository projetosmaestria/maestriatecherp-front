import { api_get } from "../../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { abrirBusca } from "../../../helpers/modal_busca.js";
import { escapar, moeda, dataBr, base } from "../../../helpers/acoes_registro.js";
import { iniciarItens, coletarItens, quantidadeItens } from "./itens.js";
import { iniciarCaracteristicas, coletarCaracteristicas } from "./caracteristicas.js";
import { iniciarFotos } from "./fotos.js";
import { menuAcoes, ligarAcoes } from "../utils/acoes.js";
import { seloAtivo } from "../utils/listagem.js";
import { comTipo, ehServico, nomeItem, rota } from "../utils/tipo.js";

/*
 * Padronizado (Novo, Alterar e Ver), como o TCad_Padronizado do desktop: dados, produtos (itens com tabela, unidade,
 * quantidade, valor e desconto), códigos e classificação, e-commerce, características, fotos, integrações e uso.
 * Novo com ?copiar= traz os dados e os produtos de outro padronizado (o "Copiar" do desktop).
 */

let alterado = false;
let registro = null;
const tela = () => $(".tela").first();
const marcarAlterado = () => { alterado = true; };
const CAMPOS_TEXTO = ["descricao", "identificacao", "codigo_barras", "numero_original", "outro_codigo", "descricao_ecommerce", "informacao_html", "aplicacao", "observacao1", "observacao2", "observacao3"];
const CHAVES_SN = ["permitir_venda_sax", "destacar", "integrar_wapstore"];
const pesoTexto = (v) => (Number(v) ? Number(v).toLocaleString("pt-BR", { minimumFractionDigits: 0, maximumFractionDigits: 4 }) : "");

function definir(id, codigo, texto) {
    $(`#${id}`).val(codigo || "");
    $(`#${id}_texto`).val(codigo ? texto : "").removeClass("is-invalid");
}

async function carregarSubgrupos(grupo, selecionado = 0) {
    const $s = $("#subgrupo").html('<option value="0">Sem subgrupo</option>');
    if (!Number(grupo)) return;
    const r = await api_get("/subgrupo/", { cod_grupo: grupo, limit: -1, ordem: JSON.stringify([{ campo: "descricao", ordem: "asc" }]) }).catch(() => null);
    const lista = r && Array.isArray(r.data) ? r.data : [];
    $s.append(lista.map((s) => `<option value="${s.codigo}">${escapar(s.descricao)}${s.ativo === "N" ? " (inativo)" : ""}</option>`).join(""));
    if (Number(selecionado) && !lista.some((s) => Number(s.codigo) === Number(selecionado))) $s.append(`<option value="${selecionado}">${selecionado} - não existe neste grupo</option>`);
    $s.val(String(selecionado || 0));
}

const BUSCAS = {
    marca: () => abrirBusca({
        titulo: "Marca", endpoint: "/marca/", params: { ativo: "S" }, placeholder: "Nome ou código", ordem: { campo: "descricao", ordem: "asc" },
        item: (m) => ({ codigo: m.codigo, titulo: m.descricao }), aoSelecionar: (m) => { definir("marca", m.codigo, `${m.codigo} - ${m.descricao}`); marcarAlterado(); },
        aoLimpar: () => { definir("marca", 0, ""); marcarAlterado(); }, temValor: () => !!Number($("#marca").val()),
    }),
    grupo: () => abrirBusca({
        titulo: "Grupo de produtos", endpoint: "/grupo/", params: { ativo: "S" }, placeholder: "Nome ou código", ordem: { campo: "nome", ordem: "asc" },
        item: (g) => ({ codigo: g.codigo, titulo: g.nome }),
        aoSelecionar: async (g) => { const mudou = Number($("#grupo").val()) !== Number(g.codigo); definir("grupo", g.codigo, `${g.codigo} - ${g.nome}`); if (mudou) await carregarSubgrupos(g.codigo); marcarAlterado(); },
        aoLimpar: async () => { definir("grupo", 0, ""); await carregarSubgrupos(0); marcarAlterado(); }, temValor: () => !!Number($("#grupo").val()),
    }),
    classificacao_fiscal: () => abrirBusca({
        titulo: "Classificação fiscal (NCM)", endpoint: "/class_fiscal/", placeholder: "NCM ou descrição", ordem: { campo: "ncm", ordem: "asc" },
        item: (c) => ({ codigo: c.codigo, titulo: c.ncm, subtitulo: String(c.descricao || "").split(";").pop().replace(/^[\s-]+/, "") }),
        aoSelecionar: (c) => { definir("classificacao_fiscal", c.codigo, `${c.ncm} - ${String(c.descricao || "").split(";").pop().replace(/^[\s-]+/, "").trim()}`); marcarAlterado(); },
        aoLimpar: () => { definir("classificacao_fiscal", 0, ""); marcarAlterado(); }, temValor: () => !!Number($("#classificacao_fiscal").val()),
    }),
};

/** Preenche os campos com o padronizado (o gravado ou o copiado). */
async function preencher(d, { copia = false } = {}) {
    CAMPOS_TEXTO.forEach((c) => $(`#${c}`).val(d[c] || ""));
    CHAVES_SN.forEach((c) => $(`#${c}`).prop("checked", d[c] === "S"));
    $("#ativo").val(d.ativo === "N" ? "N" : "S");
    $("#garantia").val(d.garantia || "");
    $("#peso").val(pesoTexto(d.peso));
    $("#origem").val(d.origem || "0");
    definir("marca", d.marca, `${d.marca} - ${d.marca_nome || ""}`);
    definir("grupo", d.grupo, `${d.grupo} - ${d.grupo_nome || ""}`);
    definir("classificacao_fiscal", d.classificacao_fiscal, d.classificacao_fiscal_nome || String(d.classificacao_fiscal));
    await carregarSubgrupos(d.grupo, d.subgrupo);
    if (copia) {
        $("#descricao").val(`${d.descricao} (cópia)`.slice(0, 50));
        return;
    }
    $("#cadastro").val(dataBr(d.cadastro));
    $("#titulo_codigo").text(`nº ${d.codigo}`);
    $("#selos_padronizado").html(seloAtivo(d.ativo));
    const usos = [d.uso.orcamentos && `${d.uso.orcamentos} orçamento(s)/pedido(s)`, d.uso.notas && `${d.uso.notas} nota(s)`].filter(Boolean).join(" e ");
    $("#integracoes_uso").html(`
        ${d.integracoes.length ? `<p class="mb-1"><b>Integrações</b> (configuradas por empresa no SAX desktop, em Padronizados &gt; Integrações):</p>
            <ul class="mb-2">${d.integracoes.map((x) => `<li>${escapar(x.integracao)}: ${escapar(x.empresas.map((e) => e.nome).join(", "))}</li>`).join("")}</ul>`
        : '<p class="mb-2">Não está ligado a nenhuma integração de e-commerce ou marketplace.</p>'}
        <p class="mb-0"><b>Uso em vendas:</b> ${usos ? `lançado em ${usos}. Não pode ser excluído; inative para tirá-lo das vendas.` : "ainda não foi usado em vendas."}</p>`);
}

function coletar() {
    const d = {};
    CAMPOS_TEXTO.forEach((c) => { d[c] = String($(`#${c}`).val() || "").trim(); });
    d.informacao_html = String($("#informacao_html").val() || "");
    CHAVES_SN.forEach((c) => { d[c] = $(`#${c}`).is(":checked") ? "S" : "N"; });
    Object.assign(d, {
        ativo: $("#ativo").val(), garantia: Number($("#garantia").val()) || 0, peso: $("#peso").val(), origem: $("#origem").val(),
        marca: Number($("#marca").val()) || 0, grupo: Number($("#grupo").val()) || 0, subgrupo: Number($("#subgrupo").val()) || 0,
        classificacao_fiscal: Number($("#classificacao_fiscal").val()) || 0, itens: coletarItens(), caracteristicas: coletarCaracteristicas(),
    });
    return d;
}

function validar(d) {
    $(".is-invalid").removeClass("is-invalid");
    const p = [];
    if (!d.descricao) p.push(["#descricao", "Descrição"]);
    if (!d.identificacao) p.push(["#identificacao", "Identificação"]);
    if (!quantidadeItens()) p.push(["#btn_adicionar_item", `Ao menos um ${nomeItem()}`]);
    if (!p.length) return true;
    p.forEach(([c]) => $(c).addClass("is-invalid"));
    Swal.fire({ icon: "warning", title: "Revise os campos", html: `<ul class="text-left mb-0">${p.map(([, t]) => `<li>${escapar(t)}</li>`).join("")}</ul>` }).then(() => $(p[0][0]).trigger("focus"));
    return false;
}

async function salvar(modo, confirmarIdentificacao = false) {
    const d = coletar();
    if (!validar(d)) return;
    const $b = $("#btn_salvar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Gravando...');
    const corpo = comTipo({ ...d, confirmar_identificacao: confirmarIdentificacao });
    const r = modo === "edit" ? await api_requisicao("PUT", `/padronizado_cadastro/${tela().data("id")}`, corpo) : await api_requisicao("POST", "/padronizado_cadastro/", corpo);
    $b.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');
    if (!r.ok) {
        // Identificação repetida: o desktop pergunta "Deseja continuar?"
        if (r.status === 409 && r.dados && r.dados.tipo === "identificacao") {
            const ok = await Swal.fire({ icon: "question", title: "Identificação repetida", text: r.mensagem, showCancelButton: true, confirmButtonText: "Gravar mesmo assim", cancelButtonText: "Voltar", confirmButtonColor: "#375265" });
            if (ok.isConfirmed) return salvar(modo, true);
            return $("#identificacao").addClass("is-invalid").trigger("focus");
        }
        return avisarErroApi(r, "Não foi possível gravar o padronizado");
    }
    alterado = false;
    toastr["success"](r.dados.message, "Sucesso");
    setTimeout(() => (location.href = `${base()}/${rota()}/view/${r.dados.codigo}`), 700);
}

export function iniciarFormulario(modo) {
    $(async function () {
        const filtros = await api_get("/padronizado_cadastro/filtros", comTipo()).catch(() => null);
        $("#origem").html(((filtros && filtros.origens) || [{ codigo: "0", texto: "0 - Nacional" }]).map((o) => `<option value="${o.codigo}">${escapar(o.texto)}</option>`).join(""));
        const caracteristicas = await api_get("/padronizado_cadastro/caracteristicas").then((r) => (r && r.data) || []).catch(() => []);

        if (modo !== "create") {
            const r = await api_requisicao("GET", `/padronizado_cadastro/${tela().data("id")}`);
            if (!r.ok || !r.dados) {
                await avisarErroApi(r.status ? r : { status: 404, mensagem: "Padronizado não encontrado." }, "Padronizado não disponível");
                location.href = `${base()}/${rota()}`;
                return;
            }
            registro = r.dados;
            // Padronizado do outro tipo (ex.: link do log): abre na tela certa (produtos ou serviços)
            if ((registro.prod_serv === "S") !== ehServico()) { location.replace(`${base()}/general/${registro.prod_serv === "S" ? "service_kits" : "standard_kits"}/${modo}/${registro.codigo}`); return; }
            await preencher(registro);
            await iniciarItens({ lista: registro.itens, modo, aoAlterar: marcarAlterado });
            iniciarCaracteristicas({ caracteristicas: registro.caracteristicas, modo, aoAlterar: marcarAlterado });
            const fotos = await api_get(`/padronizado_cadastro/${registro.codigo}/fotos`).catch(() => null);
            iniciarFotos({ padronizado: registro.codigo, lista: (fotos && fotos.data) || [], situacao: fotos && fotos.situacao, modo });
            iniciarHistorico({ tabela: "cad_padr", registroId: registro.historico_id });
        } else {
            const copiar = Number(tela().data("copiar")) || 0;
            const origem = copiar ? await api_requisicao("GET", `/padronizado_cadastro/${copiar}`) : null;
            if (origem && origem.ok) {
                await preencher(origem.dados, { copia: true });
                await iniciarItens({ lista: origem.dados.itens.map((i) => ({ ...i })), modo, aoAlterar: marcarAlterado });
                iniciarCaracteristicas({ caracteristicas: origem.dados.caracteristicas, modo, aoAlterar: marcarAlterado });
                toastr["info"](`Copiado do padronizado ${origem.dados.codigo}. Ajuste a descrição e a identificação antes de salvar.`);
            } else {
                await iniciarItens({ lista: [], modo, aoAlterar: marcarAlterado });
                iniciarCaracteristicas({ caracteristicas, modo, aoAlterar: marcarAlterado });
            }
            $("#cadastro").val(new Date().toLocaleDateString("pt-BR"));
        }
        if (window.iniciarSegmentos) window.iniciarSegmentos(document.querySelector("#form-cadastro"));

        if (modo === "view") {
            $("#menu_padronizado").html(menuAcoes(registro));
            ligarAcoes({ registro: () => registro, aoConcluir: () => { location.href = `${base()}/${rota()}`; } });
            return;
        }
        $("#form-cadastro").on("click", "[data-busca]", function () { if (!$(this).prop("disabled")) BUSCAS[$(this).data("busca")](); });
        $("#peso").on("blur", function () { const v = String($(this).val()).replace(/\./g, "").replace(",", "."); if ($(this).val().trim()) $(this).val(pesoTexto(Number(v) || 0)); });
        $("#btn_salvar").on("click", () => salvar(modo));
        $("#form-cadastro").on("input change", "input, select, textarea", marcarAlterado);
        window.addEventListener("beforeunload", (e) => { if (!alterado) return; e.preventDefault(); e.returnValue = ""; });
        alterado = modo === "create" && Number(tela().data("copiar")) > 0;
        $("#descricao").trigger("focus");
    });
}

export { moeda };

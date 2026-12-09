import { api_get } from "../../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { buscarProduto, textoProduto } from "../../../helpers/buscas/produto.js";
import { escapar } from "../../../helpers/acoes_registro.js";
import {
    produtosDoEndereco, reposicoesDoEndereco, saldosNoSetor, quantidade, lerQuantidade, listaReposicao, ligarFinalizar, pedirReposicao,
} from "../utils/comum.js";

/*
 * Formulário do endereço (criar, editar e visualizar), página única (decisão 10 de api/docs/enderecamento/decisoes.md):
 *   - Identificação: setor de endereçamento (a área, o setor de estoque e a empresa vêm dele), nome, seta e situação
 *     (API /enderecamento, 1039.02 / 1039.03);
 *   - Produtos do endereço: busca compartilhada de produto, mínimo e máximo decimais e o endereço principal; gravados
 *     pelo POST /vinculo_prod_enderecamento/sync, em transação, ao salvar (1039.06). Avisos da API (ex.: o principal
 *     saiu de outro endereço) aparecem depois de salvar;
 *   - Reposição: pedir e finalizar valem na hora (1039.07);
 *   - Histórico do endereço e dos produtos (065.01).
 * Editar abre também só com 1039.06: a identificação fica travada e só os produtos mudam.
 */

const $tela = () => $(".tela");
let modo = "create";
let leitura = false;
let podeAlterar = true;
let podeVincular = true;
let dadosAlterados = false;
let produtosAlterados = false;
let produtos = []; // [{ produto_id, descricao, qtd_minima (texto), qtd_maxima (texto), principal, gravado: { min, max, principal } | null }]
let saldos = {};
let reposicoes = [];
const setores = new Map(); // código -> setor de endereçamento (com a área, o setor de estoque e a empresa)

const urlBase = () => window.base_url || "";
const setorAtual = () => setores.get(String($("#id_setor").val())) || null;
const exigeMinMax = () => { const s = setorAtual(); return !!(s && s.area && s.area.exige_qtd_min_max === "S"); };
const formatarQtd = (v) => (Number(v) ? quantidade(v) : "");

async function carregarSetores() {
    const r = await api_get("/enderecamento_setor", {}).catch(() => null);
    const lista = r && Array.isArray(r.data) ? r.data : [];
    lista.sort((a, b) => String(a.area_descricao).localeCompare(String(b.area_descricao)) || String(a.descricao).localeCompare(String(b.descricao)));
    const grupos = new Map();
    for (const s of lista) {
        setores.set(String(s.codigo), s);
        const chave = `${s.area_descricao || "Sem área"}${s.setor_estoque_nome ? ` — ${s.setor_estoque_nome}` : ""}${s.area_ativo === "N" ? " (área inativa)" : ""}`;
        if (!grupos.has(chave)) grupos.set(chave, $(`<optgroup label="${escapar(chave)}"></optgroup>`).appendTo("#id_setor"));
        grupos.get(chave).append(new Option(`${s.descricao}${s.ativo === "N" ? " (inativo)" : ""}`, s.codigo));
    }
}

function mostrarSetor() {
    const s = setorAtual();
    $("#area_nome").val(s ? s.area_descricao || "" : "");
    $("#setor_estoque_nome").val(s ? s.setor_estoque_nome || "" : "");
    $("#empresa_nome").val(s ? s.empresa_nome || "" : "");
    $("#aviso_exige").toggleClass("d-none", !exigeMinMax());
}

async function atualizarSaldos() {
    const s = setorAtual();
    saldos = await saldosNoSetor(produtos.map((p) => p.produto_id), s && s.setor_estoque_id, 200);
    renderizarProdutos();
}

/*
 * Produtos em linhas de grade (Bootstrap): no computador ficam em colunas com o cabeçalho; no celular cada produto
 * vira um bloco com o nome em cima e mínimo, máximo e principal lado a lado, sem rolagem lateral.
 */
function renderizarProdutos() {
    const editavel = !leitura && podeVincular;
    const rotulo = (texto) => `<div class="grid-subtitulo d-md-none">${texto}</div>`;
    const linhas = produtos.map((p, i) => {
        const saldo = saldos[p.produto_id];
        const minimo = lerQuantidade(p.qtd_minima);
        const abaixo = saldo !== undefined && minimo > 0 && saldo < minimo;
        const sub = [
            p.gravado ? "" : "Novo · grava ao salvar",
            saldo === undefined ? "" : `<span class="${abaixo ? "text-danger" : ""}">Saldo no setor ${quantidade(saldo)}${abaixo ? " (abaixo do mínimo)" : ""}</span>`,
        ].filter(Boolean).join(" · ");
        return `<div class="list-group-item px-0 linha-produto" data-indice="${i}">
            <div class="row align-items-center">
                <div class="col-10 col-md-5 mb-2 mb-md-0"><div class="grid-titulo">${escapar(p.descricao)}</div>${sub ? `<div class="grid-subtitulo">${sub}</div>` : ""}</div>
                <div class="col-2 col-md-1 order-md-last text-right mb-2 mb-md-0">${editavel ? '<button type="button" class="btn btn-sm btn-light border btn-remover-produto" title="Retirar do endereço"><i class="fas fa-times text-danger"></i></button>' : ""}</div>
                <div class="col-4 col-md-2">${rotulo("Mínimo")}${editavel
                    ? `<input type="text" inputmode="decimal" class="form-control form-control-sm text-right campo-min" value="${escapar(p.qtd_minima)}" aria-label="Quantidade mínima de ${escapar(p.descricao)}">`
                    : `<span class="grid-numero">${quantidade(minimo)}</span>`}</div>
                <div class="col-4 col-md-2">${rotulo("Máximo")}${editavel
                    ? `<input type="text" inputmode="decimal" class="form-control form-control-sm text-right campo-max" value="${escapar(p.qtd_maxima)}" aria-label="Quantidade máxima de ${escapar(p.descricao)}">`
                    : `<span class="grid-numero">${quantidade(lerQuantidade(p.qtd_maxima))}</span>`}</div>
                <div class="col-4 col-md-2 text-md-center">${rotulo("Principal")}${editavel
                    ? `<div class="custom-control custom-checkbox d-inline-block"><input type="checkbox" class="custom-control-input campo-principal" id="principal_${i}" ${p.principal === "S" ? "checked" : ""}><label class="custom-control-label" for="principal_${i}"><span class="sr-only">Principal</span></label></div>`
                    : (p.principal === "S" ? '<span class="badge badge-primary">Principal</span>' : '<span class="grid-subtitulo">—</span>')}</div>
            </div>
        </div>`;
    });
    $("#lista_produtos").html(linhas.join(""));
    $("#cabecalho_produtos").toggleClass("d-md-flex", produtos.length > 0);
    $("#produtos_vazio").toggleClass("d-none", produtos.length > 0);
    $("#resumo_produtos").text(produtos.length ? `· ${produtos.length}` : "");
}

function adicionarProduto() {
    buscarProduto({
        titulo: "Adicionar produto ao endereço",
        detalhe: (p) => (produtos.some((x) => String(x.produto_id) === String(p.codigo)) ? "Já está neste endereço" : ""),
        aoSelecionar: (p) => {
            if (produtos.some((x) => String(x.produto_id) === String(p.codigo))) {
                toastr["info"](`O produto ${p.codigo} já está neste endereço.`);
                return;
            }
            produtos.push({ produto_id: Number(p.codigo), descricao: textoProduto(p), qtd_minima: "", qtd_maxima: "", principal: "N", gravado: null });
            produtosAlterados = true;
            renderizarProdutos();
            atualizarSaldos();
            setTimeout(() => $(`#lista_produtos [data-indice="${produtos.length - 1}"] .campo-min`).trigger("focus"), 300);
        },
    });
}

function preencherProdutos(lista) {
    produtos = lista.map((v) => ({
        produto_id: v.produto_id,
        descricao: v.produto ? textoProduto(v.produto) : `Produto ${v.produto_id}`,
        qtd_minima: formatarQtd(v.qtd_minima),
        qtd_maxima: formatarQtd(v.qtd_maxima),
        principal: v.principal === "S" ? "S" : "N",
        gravado: { min: Number(v.qtd_minima) || 0, max: Number(v.qtd_maxima) || 0, principal: v.principal === "S" ? "S" : "N" },
    }));
    produtosAlterados = false;
    renderizarProdutos();
}

async function carregarReposicoes() {
    if (!$("#lista_reposicao").length) return;
    try {
        const r = await reposicoesDoEndereco($("#id").val(), "todas", 50);
        reposicoes = r.data;
        const pendentes = reposicoes.filter((x) => x.situacao !== "F").length;
        $("#resumo_reposicao").text(pendentes ? `· ${pendentes} pendente${pendentes === 1 ? "" : "s"}` : "");
        $("#lista_reposicao").html(`${listaReposicao(reposicoes, { acoes: true })}
            ${r.total > reposicoes.length ? `<p class="ajuda mb-0 mt-1">Mostrando os ${reposicoes.length} pedidos mais recentes de ${r.total}.</p>` : ""}`);
    } catch (e) {
        $("#lista_reposicao").html(`<div class="alert alert-warning mb-0">${escapar(e.mensagem || "Não foi possível carregar as reposições agora.")}</div>`);
    }
}

function preencher(e) {
    $("#nome").val(e.nome || "");
    if (e.setor_codigo && !setores.has(String(e.setor_codigo))) {
        setores.set(String(e.setor_codigo), {
            codigo: e.setor_codigo, descricao: e.setor_descricao, area_descricao: e.area_descricao, setor_estoque_id: e.setor_estoque_id,
            setor_estoque_nome: e.setor_estoque_nome, empresa_nome: e.empresa_nome, area: { exige_qtd_min_max: e.exige_qtd_min_max },
        });
        $("#id_setor").append(new Option(`${e.area_descricao ? `${e.area_descricao} / ` : ""}${e.setor_descricao || `Setor ${e.setor_codigo}`}`, e.setor_codigo));
    }
    $("#id_setor").val(e.setor_codigo ? String(e.setor_codigo) : "");
    mostrarSetor();
    $("#seta").val(e.seta || "");
    $("#ativo").prop("checked", !!e.ativo);
    // Com produtos, o endereço só muda para áreas do mesmo setor de estoque e da mesma empresa (ex.: Pega → Excedente;
    // a API recusa as demais e, se a área nova exige mínimo e máximo, os produtos sem os dois)
    if (Number(e.qtd_produtos) > 0 && !$("#id_setor").prop("disabled")) {
        $("#id_setor option").each(function () {
            const s = setores.get(String(this.value));
            if (!this.value || !s || String(s.area_id) === String(e.area_codigo)) return;
            const empresa = s.area && s.area.filial_id ? s.area.filial_id : s.filial_id;
            const mesmoEstoque = s.setor_estoque_id && String(s.setor_estoque_id) === String(e.setor_estoque_id) && String(empresa) === String(e.filial_codigo);
            if (!mesmoEstoque) $(this).prop("disabled", true);
        });
        $("#ajuda_setor").text("O endereço tem produtos: só pode mudar para um setor de área do mesmo setor de estoque e da mesma empresa. Se a área exigir mínimo e máximo, preencha os dois em todos os produtos.");
    }
}

function coletar() {
    return {
        nome: $("#nome").val().trim(),
        id_setor: $("#id_setor").val(),
        seta: $("#seta").val(),
        ativo: $("#ativo").is(":checked") ? "S" : "N",
    };
}

function listaProdutos() {
    return produtos.map((p) => ({ produto_id: p.produto_id, qtd_minima: p.qtd_minima, qtd_maxima: p.qtd_maxima, principal: p.principal }));
}

function validar() {
    const pendentes = [];
    $(".is-invalid").removeClass("is-invalid");
    if (podeAlterar || modo === "create") {
        const d = coletar();
        if (!d.nome) pendentes.push({ campo: "#nome", texto: "Endereço (nome)" });
        if (!d.id_setor) pendentes.push({ campo: "#id_setor", texto: "Setor de endereçamento" });
    }
    const exige = exigeMinMax();
    produtos.forEach((p, i) => {
        const min = lerQuantidade(p.qtd_minima);
        const max = lerQuantidade(p.qtd_maxima);
        const seletor = (classe) => `#lista_produtos [data-indice="${i}"] .${classe}`;
        const nome = p.descricao;
        if (Number.isNaN(min) || min < 0) pendentes.push({ campo: seletor("campo-min"), texto: `${nome}: quantidade mínima inválida` });
        if (Number.isNaN(max) || max < 0) pendentes.push({ campo: seletor("campo-max"), texto: `${nome}: quantidade máxima inválida` });
        if (max > 0 && min > max) pendentes.push({ campo: seletor("campo-min"), texto: `${nome}: o mínimo é maior que o máximo` });
        const mudou = !p.gravado || p.gravado.min !== min || p.gravado.max !== max;
        if (exige && mudou && !(min > 0 && max > 0)) pendentes.push({ campo: seletor(min > 0 ? "campo-max" : "campo-min"), texto: `${nome}: a área exige mínimo e máximo` });
    });
    if (!pendentes.length) return true;
    pendentes.forEach((p) => $(p.campo).addClass("is-invalid"));
    Swal.fire({
        icon: "warning",
        title: "Revise os campos",
        html: `<ul class="text-left mb-0">${pendentes.map((p) => `<li>${escapar(p.texto)}</li>`).join("")}</ul>`,
    }).then(() => $(pendentes[0].campo).trigger("focus"));
    return false;
}

function botaoSalvar(ocupado) {
    $("#btn_salvar").prop("disabled", ocupado).html(ocupado ? '<span class="spinner-border spinner-border-sm mr-1"></span> Salvando...' : '<i class="fas fa-save mr-1"></i> Salvar');
}

/*
 * Grava a identificação (POST/PUT /enderecamento) e depois os produtos (POST /vinculo_prod_enderecamento/sync).
 * Se o endereço novo for criado e os produtos falharem, a tela passa para a edição do endereço criado, com os
 * produtos ainda na tela, para corrigir e salvar de novo.
 */
async function salvar() {
    if (!validar()) return;
    botaoSalvar(true);
    const avisos = [];

    if (modo === "create" || (podeAlterar && dadosAlterados)) {
        const resultado = modo === "edit"
            ? await api_requisicao("PUT", "/enderecamento/" + $("#id").val(), coletar())
            : await api_requisicao("POST", "/enderecamento", coletar());
        if (!resultado.ok) {
            botaoSalvar(false);
            avisarErroApi(resultado, "Não foi possível salvar o endereço");
            return;
        }
        dadosAlterados = false;
        if (modo === "create") {
            const novo = resultado.dados && resultado.dados.data;
            $("#id").val(novo.codigo);
            modo = "edit";
            history.replaceState(null, "", `${urlBase()}/purchase/addressing/edit/${novo.codigo}`);
            $(".tela-cabecalho h1").html(`Editar endereço <small class="text-muted">nº ${escapar(novo.codigo)}</small>`);
        }
    }

    if (podeVincular && produtosAlterados) {
        const resultado = await api_requisicao("POST", "/vinculo_prod_enderecamento/sync", { enderecamento_id: $("#id").val(), produtos: listaProdutos() });
        if (!resultado.ok) {
            botaoSalvar(false);
            avisarErroApi(resultado, "Os produtos do endereço não foram gravados");
            return;
        }
        produtosAlterados = false;
        avisos.push(...((resultado.dados && resultado.dados.avisos) || []));
    }

    const voltar = () => (location.href = urlBase() + "/purchase/addressing");
    if (avisos.length) {
        Swal.fire({ icon: "info", title: "Endereço salvo", html: avisos.map((a) => `<p class="mb-1">${escapar(a)}</p>`).join("") }).then(voltar);
        return;
    }
    toastr["success"]("Endereço salvo.", "Sucesso");
    setTimeout(voltar, 600);
}

async function carregar() {
    const r = await api_requisicao("GET", "/enderecamento/" + $("#id").val());
    if (!r.ok || !r.dados || !r.dados.codigo) {
        Swal.fire({ icon: "error", title: "Endereço não encontrado", text: r.mensagem || "" }).then(() => (location.href = urlBase() + "/purchase/addressing"));
        return false;
    }
    preencher(r.dados);
    try {
        preencherProdutos(await produtosDoEndereco(r.dados.codigo));
    } catch (e) {
        toastr["warning"](e.mensagem || "Não foi possível carregar os produtos do endereço.");
    }
    return r.dados;
}

export function iniciarFormulario(modoInicial) {
    $(async function () {
        modo = modoInicial;
        leitura = modo === "view";
        podeAlterar = $tela().data("pode-alterar") === 1;
        podeVincular = $tela().data("pode-vincular") === 1;
        renderizarProdutos();
        await carregarSetores();

        let endereco = null;
        if (modo !== "create") {
            endereco = await carregar();
            if (!endereco) return;
            iniciarHistorico({ tabela: "enderecamento", registroId: $("#id").val() });
            iniciarHistorico({ tabela: "vinculo_prod_enderecamento", registroId: $("#id").val(), secao: "#secao_historico_produtos" });
            atualizarSaldos();
            carregarReposicoes();
            ligarFinalizar($("#lista_reposicao"), () => reposicoes, carregarReposicoes);
            $("#btn_pedir_reposicao").on("click", () => {
                if (produtosAlterados) toastr["info"]("A reposição usa os produtos já gravados no endereço; salve antes para pedir dos produtos novos.");
                pedirReposicao({ endereco: { codigo: endereco.codigo, nome: endereco.nome, ativo: endereco.ativo }, aoConcluir: carregarReposicoes });
            });
            if (location.hash === "#produtos") setTimeout(() => document.getElementById("produtos").scrollIntoView({ behavior: "smooth" }), 200);
        }
        if (leitura) return;

        $("#id_setor").on("change", () => { mostrarSetor(); atualizarSaldos(); });
        $("#nome, #id_setor, #seta, #ativo").on("input change", () => (dadosAlterados = true));
        $("#btn_adicionar_produto").on("click", adicionarProduto);
        $("#lista_produtos")
            .on("input", ".campo-min, .campo-max", function () {
                const p = produtos[Number($(this).closest(".linha-produto").data("indice"))];
                p[$(this).hasClass("campo-min") ? "qtd_minima" : "qtd_maxima"] = $(this).val();
                $(this).removeClass("is-invalid");
                produtosAlterados = true;
            })
            .on("change", ".campo-principal", function () {
                produtos[Number($(this).closest(".linha-produto").data("indice"))].principal = $(this).is(":checked") ? "S" : "N";
                produtosAlterados = true;
            })
            .on("click", ".btn-remover-produto", function () {
                produtos.splice(Number($(this).closest(".linha-produto").data("indice")), 1);
                produtosAlterados = true;
                renderizarProdutos();
            });
        $("#btn_salvar").on("click", salvar);
        $("#form-endereco").on("keydown", "input", (e) => {
            if (e.key === "Enter") {
                e.preventDefault();
                salvar();
            }
        });
        $(window).on("beforeunload", (e) => {
            if (!dadosAlterados && !produtosAlterados) return undefined;
            e.preventDefault();
            return "";
        });
        if (modo === "create") $("#nome").trigger("focus");
    });
}

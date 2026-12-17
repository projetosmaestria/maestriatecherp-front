import { api_requisicao } from "../../helpers/api/requisicao.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { criarPainelDetalhe, ligarPreviaGrid } from "../../helpers/painel_detalhe.js";
import { criarGradeRemessas, carregarRemessa, desenharRemessa } from "./utils/remessas.js";
import { ligarAcoesRemessa, acaoRemessa } from "./utils/acoes.js";
import { criarGradeRetornos, ligarAcoesRetorno, abrirImportarRetorno, janelaOcorrencias } from "./utils/retornos.js";
import { abrirGerarRemessa } from "./utils/gerar.js";
import { escapar, plural, carregarTipos, opcoesTipos, avisoSemScript, guardar, ler, semVazios } from "./utils/comum.js";

/*
 * Financeiro > Recebimentos > Remessas de cobrança: remessas CNAB da cobrança registrada pelo Maestria ERP (Sicoob,
 * Caixa, Bradesco e Sicredi). Duas visões na mesma tela (seletor no topo) — Remessas (grid padrão com colunas, filtro avançado, prévia e
 * exportação) e Retornos importados — e os modais Gerar remessa e Importar retorno. Consultas na API /cobranca_remessas;
 * gerar, baixar, descartar e importar em /cobranca_bancaria (que conferem as permissões).
 */

const CHAVE_VISAO = "cobranca_remessa_visao";
const CHAVE_FILTROS = "cobranca_remessa_filtros";
const CHAVE_AVANCADO = "cobranca_remessa_filtro_avancado";
const CHAVE_RETORNOS = "cobranca_remessa_retornos_filtros";
const CAMPOS = ["texto", "tipo", "situacao", "gerada_de", "gerada_ate"];
const CAMPOS_RETORNOS = ["texto", "tipo", "com_rejeitados", "importado_de", "importado_ate"];

let tabela = null;
let ordenacao = {};
let tabelaRetornos = null;
let ordenacaoRetornos = {};
let filtroAvancado = null;
let colunasGrid = null;
let previa = null;
let visao = "remessas";

const dataBr = (d) => (d ? d.split("-").reverse().join("/") : "");

function avisarSemScript(resposta) {
    const aviso = (resposta && resposta.sem_script && resposta.aviso) || avisoSemScript();
    $("#aviso_sem_script").toggleClass("d-none", !aviso).html(aviso ? `<i class="fas fa-info-circle mr-1"></i>${escapar(aviso)}` : "");
}

// ---------- Remessas ----------

function lerFiltrosRapidos() {
    const f = {};
    CAMPOS.forEach((c) => (f[c] = String($("#filtro_" + c).val() ?? "").trim()));
    return f;
}

function lerFiltros() {
    const f = lerFiltrosRapidos();
    const avancado = filtroAvancado && filtroAvancado.definicao();
    if (avancado) f.avancado = JSON.stringify(avancado);
    return f;
}

function descreverRemessas(total, resposta) {
    avisarSemScript(resposta);
    const f = lerFiltros();
    const partes = [f.situacao ? $("#filtro_situacao option:selected").text().toLowerCase() : "sem as descartadas"];
    if (f.tipo) partes.push($("#filtro_tipo option:selected").text());
    if (f.gerada_de || f.gerada_ate) partes.push("geradas " + [dataBr(f.gerada_de), dataBr(f.gerada_ate)].filter(Boolean).join(" a "));
    if (f.texto) partes.push(`"${f.texto}"`);
    if (f.avancado) partes.push("filtro avançado");
    $("#resumo_remessas").text(`${plural(total, "remessa", "remessas")} · ${partes.join(" · ")}`);
}

function recarregarRemessas() {
    guardar(CHAVE_FILTROS, lerFiltrosRapidos());
    guardar(CHAVE_AVANCADO, filtroAvancado ? filtroAvancado.estado() : null);
    if (tabela) tabela.ajax.reload();
}

/** Depois de uma ação: recarrega a página atual das grids e a prévia aberta. */
function aposAlterar(id) {
    if (tabela) tabela.ajax.reload(null, false);
    if (tabelaRetornos && visao === "retornos") tabelaRetornos.ajax.reload(null, false);
    if (previa && previa.aberto() && (!id || String(previa.atual()) === String(id))) previa.abrir(previa.atual());
    preencherTipos();
}

// ---------- Retornos ----------

function lerFiltrosRetornos() {
    const f = {};
    CAMPOS_RETORNOS.forEach((c) => (f[c] = String($("#retornos_" + c).val() ?? "").trim()));
    return f;
}

function descreverRetornos(total, resposta) {
    avisarSemScript(resposta);
    const f = lerFiltrosRetornos();
    const partes = [];
    if (f.tipo) partes.push($("#retornos_tipo option:selected").text());
    if (f.com_rejeitados) partes.push("só com rejeitados");
    if (f.importado_de || f.importado_ate) partes.push("importados " + [dataBr(f.importado_de), dataBr(f.importado_ate)].filter(Boolean).join(" a "));
    if (f.texto) partes.push(`"${f.texto}"`);
    $("#resumo_retornos").text(`${plural(total, "retorno importado", "retornos importados")}${partes.length ? ` · ${partes.join(" · ")}` : ""}`);
}

function recarregarRetornos() {
    guardar(CHAVE_RETORNOS, lerFiltrosRetornos());
    if (tabelaRetornos) tabelaRetornos.ajax.reload();
}

function iniciarRetornos() {
    if (tabelaRetornos) return;
    const salvos = ler(CHAVE_RETORNOS) || {};
    CAMPOS_RETORNOS.forEach((c) => $("#retornos_" + c).val(salvos[c] ?? ""));
    ({ tabela: tabelaRetornos, ordenacao: ordenacaoRetornos } = criarGradeRetornos({ getParams: () => semVazios(lerFiltrosRetornos()), aoCarregar: descreverRetornos }));
    let temporizador = null;
    $("#retornos_texto").on("input", () => { clearTimeout(temporizador); temporizador = setTimeout(recarregarRetornos, 350); });
    $("#retornos_tipo, #retornos_com_rejeitados, #retornos_importado_de, #retornos_importado_ate").on("change", recarregarRetornos);
    $("#btnLimparRetornos").on("click", () => {
        CAMPOS_RETORNOS.forEach((c) => $("#retornos_" + c).val(""));
            recarregarRetornos();
        $("#retornos_texto").trigger("focus");
    });
    tabelaRetornos.ajax.reload();
}

// ---------- Visões ----------

function mostrarVisao(nova) {
    visao = nova === "retornos" ? "retornos" : "remessas";
    guardar(CHAVE_VISAO, visao);
    $("#visao").val(visao);
    $("#visao_remessas").toggleClass("d-none", visao !== "remessas");
    $("#visao_retornos").toggleClass("d-none", visao !== "retornos");
    $(".tn-exportar .dropdown-header").text(visao === "retornos" ? "Retornos com os filtros aplicados" : "Remessas com os filtros aplicados");
    if (visao === "retornos") {
        if (previa && previa.aberto()) previa.fechar();
        if (tabelaRetornos) { tabelaRetornos.ajax.reload(null, false); tabelaRetornos.columns.adjust().responsive.recalc(); } else iniciarRetornos();
    } else if (tabela) {
        tabela.columns.adjust().responsive.recalc();
    }
}

/** "Retornos deste tipo de recebimento" (Mais ações da remessa). */
function verRetornos(tipo) {
    if (!tabelaRetornos) guardar(CHAVE_RETORNOS, { ...(ler(CHAVE_RETORNOS) || {}), tipo: String(tipo || "") });
    else $("#retornos_tipo").val(String(tipo || ""));
    mostrarVisao("retornos");
    if (tabelaRetornos) recarregarRetornos();
}

/** "Remessas deste tipo de recebimento" (Mais ações do retorno). */
function verRemessas(tipo) {
    $("#filtro_tipo").val(String(tipo || ""));
    mostrarVisao("remessas");
    recarregarRemessas();
}

async function preencherTipos() {
    const lista = await carregarTipos(true);
    ["#filtro_tipo", "#retornos_tipo"].forEach((s) => {
        const atual = $(s).val();
        $(s).html(opcoesTipos(lista)).val(atual || "");
    });
    return lista;
}

// ---------- Exportação ----------

function exportar(formato) {
    const selecionados = (t) => (t ? t.column(0).checkboxes.selected().toArray().map(String).filter((x) => /^\d+$/.test(x)) : []);
    if (visao === "retornos") {
        const [coluna, direcao] = tabelaRetornos ? (tabelaRetornos.order()[0] || [1, "desc"]) : [1, "desc"];
        const filtros = semVazios(lerFiltrosRetornos());
        if (filtros.tipo) filtros.tipo_nome = $("#retornos_tipo option:selected").text();
        const ids = selecionados(tabelaRetornos);
        const p = new URLSearchParams({ visao: "retornos", ...filtros, ...(ids.length ? { ids: ids.join(",") } : {}), ordem: ordenacaoRetornos[coluna] || "importado_em", direcao });
        const url = `${window.base_url || ""}/financial/collection_remittance/exportar/${formato}?${p}`;
        return abrirExportacao(ids.length ? { url, formato, total: ids.length, titulo: "Retornos de cobrança" } : { url, formato, tabela: tabelaRetornos, titulo: "Retornos de cobrança" });
    }
    const [coluna, direcao] = tabela.order()[0] || [0, "desc"];
    const filtros = semVazios(lerFiltros());
    const extras = { colunas: colunasGrid.atuais.join(",") };
    if (filtros.avancado) extras.avancado_texto = filtroAvancado.descricao();
    if (filtros.tipo) extras.tipo_nome = $("#filtro_tipo option:selected").text();
    const ids = selecionados(tabela);
    if (ids.length) extras.ids = ids.join(",");
    const p = new URLSearchParams({ ...filtros, ...extras, ordem: ordenacao[coluna] || "gerada_em", direcao });
    const url = `${window.base_url || ""}/financial/collection_remittance/exportar/${formato}?${p}`;
    return abrirExportacao(ids.length ? { url, formato, total: ids.length, titulo: "Remessas de cobrança" } : { url, formato, tabela, titulo: "Remessas de cobrança" });
}

// ---------- Início ----------

$(async function () {
    const parametros = new URLSearchParams(location.search);
    const salvos = ler(CHAVE_FILTROS) || {};
    CAMPOS.filter((c) => c !== "tipo").forEach((c) => $("#filtro_" + c).val(salvos[c] ?? ""));

    filtroAvancado = criarFiltroAvancado({
        tela: "cobranca_remessa",
        catalogo: "/cobranca_remessas/filtros",
        nomeSingular: "remessa",
        nomePlural: "remessas",
        painel: "#painel_filtro_avancado",
        botao: "#btnFiltroAvancado",
        menuSalvos: "#menu_filtros_salvos",
        etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => {
            const p = { ...semVazios(lerFiltrosRapidos()), avancado: JSON.stringify(definicao), somente_total: 1 };
            return api_requisicao("GET", `/cobranca_remessas?${new URLSearchParams(p)}`).then((r) => (r.ok && r.dados && r.dados.total !== undefined ? Number(r.dados.total) : null));
        },
        aoAplicar: () => { if (tabela) recarregarRemessas(); },
    });
    [colunasGrid] = await Promise.all([carregarColunasGrid("cobranca_remessa"), filtroAvancado.restaurar(ler(CHAVE_AVANCADO)), preencherTipos()]);
    const tipoUrl = parseInt(parametros.get("tipo"), 10);
    $("#filtro_tipo").val(tipoUrl > 0 ? String(tipoUrl) : (salvos.tipo || ""));

    const montarGrade = () => {
        if (tabela) tabela.destroy();
        ({ tabela, ordenacao } = criarGradeRemessas({ getParams: () => semVazios(lerFiltros()), aoCarregar: descreverRemessas, colunas: colunasEscolhidas(colunasGrid) }));
    };
    montarGrade();
    tabela.ajax.reload();
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: "cobranca_remessa", estado: colunasGrid, aoAplicar: () => { montarGrade(); tabela.ajax.reload(); } }));

    let temporizador = null;
    $("#filtro_texto").on("input", () => { clearTimeout(temporizador); temporizador = setTimeout(recarregarRemessas, 350); });
    $("#filtro_tipo, #filtro_situacao, #filtro_gerada_de, #filtro_gerada_ate").on("change", recarregarRemessas);
    $("#btnLimparFiltros").on("click", () => {
        filtroAvancado.limpar();
        CAMPOS.forEach((c) => $("#filtro_" + c).val(""));
        recarregarRemessas();
        $("#filtro_texto").trigger("focus");
    });

    // Prévia: clique na linha (ou "Ver") abre o painel; duplo clique ou Enter abre a lista dos títulos
    ligarAcoesRemessa({ aoAlterar: aposAlterar, verRetornos });
    ligarAcoesRetorno({ verRemessas });
    previa = criarPainelDetalhe({ chave: "cobranca_remessa", carregar: carregarRemessa, desenhar: desenharRemessa });
    const previaGrid = ligarPreviaGrid({
        painel: previa, container: "#datatable-list-remessas", grid: "#datatable-remessas", tabela: () => tabela,
        abrir: (id) => acaoRemessa("titulos", id),
    });
    $("#datatable-list-remessas").on("click", ".btn-ver-remessa", function () { previaGrid.mostrar(String($(this).data("codigo"))); });

    // Visão (seletor no topo)
    $("#visao").on("change", function () { mostrarVisao($(this).val()); });

    // Cabeçalho
    $("#btnImportarRetorno").on("click", () => abrirImportarRetorno({ aoConcluir: () => aposAlterar() }));
    $("#btnGerarRemessa").on("click", () => abrirGerarRemessa({ aoGerar: () => aposAlterar(), tipoInicial: $("#filtro_tipo").val() }));

    // Exporta os selecionados na grid ou, sem seleção, todos com os filtros e a ordem atuais
    $(".tn-exportar").on("show.bs.dropdown", () => {
        const t = visao === "retornos" ? tabelaRetornos : tabela;
        const n = t ? t.column(0).checkboxes.selected().toArray().length : 0;
        const nome = visao === "retornos" ? ["retorno selecionado", "retornos selecionados", "Retornos"] : ["remessa selecionada", "remessas selecionadas", "Remessas"];
        $(".tn-exportar .dropdown-header").text(n ? plural(n, nome[0], nome[1]) : `${nome[2]} com os filtros aplicados`);
    });
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        exportar($(this).data("formato"));
    });

    // Links do Log de usuário, do quadro do tipo de recebimento e das notificações:
    // ?abrir=<remessa> | ?retorno=<retorno> | ?tipo=<tipo de recebimento> | ?visao=retornos | ?gerar=<tipo>
    const abrir = parseInt(parametros.get("abrir"), 10);
    const retorno = parseInt(parametros.get("retorno"), 10);
    const gerar = parseInt(parametros.get("gerar"), 10);
    mostrarVisao(retorno > 0 ? "retornos" : (parametros.get("visao") || (tipoUrl > 0 ? "remessas" : ler(CHAVE_VISAO)) || "remessas"));
    if (tipoUrl > 0) recarregarRemessas();
    if (abrir > 0) { mostrarVisao("remessas"); previaGrid.mostrar(String(abrir)); }
    if (retorno > 0) janelaOcorrencias(retorno);
    if (gerar > 0 && !$("#btnGerarRemessa").is("[data-sem-permissao]")) abrirGerarRemessa({ aoGerar: () => aposAlterar(), tipoInicial: String(gerar) });
    if ([...parametros.keys()].length) {
        try { history.replaceState(null, "", location.pathname); } catch (e) { /* navegador antigo */ }
    }

    $(visao === "retornos" ? "#retornos_texto" : "#filtro_texto").trigger("focus");
});

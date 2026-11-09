import { criarListagem, registros } from "./utils/listagem.js";
import { criarPrevia } from "./utils/detalhe.js";
import { ligarAcoes, cancelar, excluir } from "./utils/acoes.js";
import { BUSCAS, textoConta } from "./utils/campos.js";
import { api_get } from "../../helpers/api/get.js";
import { abrirBusca } from "../../helpers/modal_busca.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { ligarPreviaGrid } from "../../helpers/painel_detalhe.js";

/*
 * Financeiro > Cheques emitidos (TForm_ChequesEmitidos do desktop): situações (as caixas de marcar do desktop, com a
 * quantidade de cada uma), texto, conta, vencimento, emissão, valor, histórico e alínea, mais o filtro avançado, as
 * colunas, a prévia, o menu de ocorrências, o cancelamento e a exclusão em lote, a exportação e o relatório agrupado.
 */

const CHAVE_FILTROS = "cheques_emitidos_filtros";
const CHAVE_AVANCADO = "cheques_emitidos_filtro_avancado";
const moeda = (v) => (Number(v) || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
// Abre só nos abertos, como o desktop
const PADRAO = () => ({ situacoes: ["A"], texto: "", conta: "", conta_texto: "", vencimento_inicial: "", vencimento_final: "", emissao_inicial: "", emissao_final: "", valor_inicial: "", valor_final: "", historico: "", alinea: "" });
let filtroAvancado = null;

function valorDigitado(texto) {
    const limpo = String(texto ?? "").trim().replace(/[^\d,.]/g, "");
    if (!limpo) return "";
    const n = parseFloat(limpo.includes(",") ? limpo.replace(/\./g, "").replace(",", ".") : limpo);
    return n > 0 ? String(Math.round(n * 100) / 100) : "";
}
const valorTexto = (v) => (v === "" || v === undefined ? "" : (parseFloat(v) || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
const situacoesMarcadas = () => $(".chip-situacao[aria-pressed=true]").map((_, b) => $(b).data("situacao")).get();

function lerFiltrosRapidos() {
    const f = { situacoes: situacoesMarcadas().join(",") };
    ["texto", "historico"].forEach((c) => { f[c] = $(`#filtro_${c}`).val().trim(); });
    ["conta", "alinea", "vencimento_inicial", "vencimento_final", "emissao_inicial", "emissao_final"].forEach((c) => { f[c] = $(`#filtro_${c}`).val() || ""; });
    f.valor_inicial = valorDigitado($("#filtro_valor_inicial").val());
    f.valor_final = valorDigitado($("#filtro_valor_final").val());
    return f;
}

function lerFiltros() {
    const filtros = lerFiltrosRapidos();
    const avancado = filtroAvancado && filtroAvancado.definicao();
    if (avancado) filtros.avancado = JSON.stringify(avancado);
    return filtros;
}

function mostrarConta(codigo, texto) {
    $("#filtro_conta").val(codigo || "");
    $("#filtro_conta_texto").val(codigo ? texto : "");
    $("#btnLimparConta").toggleClass("d-none", !codigo);
}

function aplicarFiltros(f) {
    const marcadas = new Set(f.situacoes && f.situacoes.length ? f.situacoes : ["A"]);
    $(".chip-situacao").each((_, b) => $(b).attr("aria-pressed", marcadas.has($(b).data("situacao")) ? "true" : "false"));
    ["texto", "historico", "vencimento_inicial", "vencimento_final", "emissao_inicial", "emissao_final"].forEach((c) => $(`#filtro_${c}`).val(f[c] || ""));
    $("#filtro_alinea").val(f.alinea || "");
    if ($("#filtro_alinea").val() === null) $("#filtro_alinea").val("");
    mostrarConta(f.conta, f.conta_texto);
    $("#filtro_valor_inicial").val(valorTexto(f.valor_inicial));
    $("#filtro_valor_final").val(valorTexto(f.valor_final));
}

function guardarFiltros() {
    try {
        const f = lerFiltrosRapidos();
        sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify({ ...f, situacoes: situacoesMarcadas(), conta_texto: $("#filtro_conta_texto").val() }));
        sessionStorage.setItem(CHAVE_AVANCADO, JSON.stringify(filtroAvancado ? filtroAvancado.estado() : null));
    } catch (e) { /* armazenamento indisponível */ }
}
function lerSalvo(chave) {
    try { return JSON.parse(sessionStorage.getItem(chave) || "null"); } catch (e) { return null; }
}

/** Resumo do resultado e a quantidade de cada situação (com os outros filtros) nos botões. */
function mostrarResumo(total, resumo) {
    const r = resumo || {};
    const nome = total === 1 ? "cheque" : "cheques";
    $("#resumo_filtros").text(`${total.toLocaleString("pt-BR")} ${nome}${resumo ? ` · ${moeda(r.valor)}` : ""}`);
    Object.entries(r.situacoes || {}).forEach(([s, v]) => $(`.chip-situacao[data-situacao=${s}] .qtd`).text(Number(v.qtd).toLocaleString("pt-BR")));
}

$(async function () {
    const pendentes = [];
    // Alíneas do filtro (catálogo da API)
    pendentes.push(api_get("/cheque_emitido/filtros").then((r) => {
        (r && r.alineas ? r.alineas : []).forEach((a) => $("#filtro_alinea").append(`<option value="${a.codigo}">${String(a.codigo).padStart(2, "0")} - ${a.descricao}</option>`));
    }).catch(() => {}));
    await Promise.all(pendentes);
    aplicarFiltros(lerSalvo(CHAVE_FILTROS) || PADRAO());

    let tabela = null;
    let ordenacao = {};
    const recarregar = () => {
        guardarFiltros();
        if (tabela) tabela.ajax.reload(null, false);
    };

    filtroAvancado = criarFiltroAvancado({
        tela: "cheques_emitidos",
        catalogo: "/cheque_emitido/filtros",
        nomeSingular: "cheque",
        nomePlural: "cheques",
        painel: "#painel_filtro_avancado",
        botao: "#btnFiltroAvancado",
        menuSalvos: "#menu_filtros_salvos",
        etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => api_get("/cheque_emitido/", { ...lerFiltrosRapidos(), avancado: JSON.stringify(definicao), somente_total: 1 })
            .then((r) => (r && r.total !== undefined ? Number(r.total) : null)),
        aoAplicar: recarregar,
    });
    const [, colunasGrid] = await Promise.all([filtroAvancado.restaurar(lerSalvo(CHAVE_AVANCADO)), carregarColunasGrid("cheques_emitidos")]);

    const selecionados = () => (tabela ? tabela.column(0).checkboxes.selected().toArray() : []);
    const atualizarSelecionados = () => {
        const qtd = selecionados().length;
        $("#btnSelecionados").prop("disabled", qtd === 0).find("span").text(qtd ? `${qtd} selecionado(s)` : "Selecionados");
    };

    const montarGrid = () => {
        if (tabela) tabela.destroy();
        ({ tabela, ordenacao } = criarListagem({ getFiltros: lerFiltros, aoCarregar: mostrarResumo, colunas: colunasEscolhidas(colunasGrid) }));
        tabela.on("select deselect draw", atualizarSelecionados);
    };
    montarGrid();
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: "cheques_emitidos", estado: colunasGrid, aoAplicar: montarGrid }));
    $("#grid-lista").on("change", "#datatable-cheques-lista input[type=checkbox]", () => setTimeout(atualizarSelecionados));

    const previa = criarPrevia();
    const abrir = (codigo) => { location.href = `${window.base_url || ""}/financial/issued_checks/view/${codigo}`; };
    ligarPreviaGrid({ painel: previa, container: "#grid-lista", grid: "#datatable-cheques-lista", tabela: () => tabela, abrir });
    const aposAcao = () => { previa.fechar(); tabela.column(0).checkboxes.deselectAll(); tabela.ajax.reload(null, false); };
    ligarAcoes({ registro: (codigo) => registros.get(String(codigo)), aoConcluir: aposAcao });

    // Situações: ao menos uma marcada (como as caixas do desktop)
    $("#situacoes").on("click", ".chip-situacao", function () {
        const marcada = $(this).attr("aria-pressed") === "true";
        if (marcada && situacoesMarcadas().length === 1) return;
        $(this).attr("aria-pressed", marcada ? "false" : "true");
        recarregar();
    });

    $("#btnBuscarConta, #filtro_conta_texto").on("click", () => abrirBusca({
        ...BUSCAS.conta,
        titulo: "Filtrar pela conta",
        aoSelecionar: (c) => { mostrarConta(c.codigo, textoConta(c)); recarregar(); },
        aoLimpar: () => { mostrarConta("", ""); recarregar(); },
        temValor: () => !!$("#filtro_conta").val(),
    }));
    $("#btnLimparConta").on("click", () => { mostrarConta("", ""); recarregar(); });

    let temporizador = null;
    $("#filtro_texto, #filtro_historico").on("input", () => {
        clearTimeout(temporizador);
        temporizador = setTimeout(recarregar, 350);
    });
    $("#filtro_vencimento_inicial, #filtro_vencimento_final, #filtro_emissao_inicial, #filtro_emissao_final, #filtro_alinea").on("change", recarregar);
    $("#filtro_valor_inicial, #filtro_valor_final").on("change", function () {
        $(this).val(valorTexto(valorDigitado($(this).val())));
        recarregar();
    }).on("keydown", function (e) { if (e.key === "Enter") $(this).trigger("change"); });

    $("#btnLimparFiltros").on("click", () => {
        filtroAvancado.limpar();
        aplicarFiltros(PADRAO());
        recarregar();
        $("#filtro_texto").trigger("focus");
    });

    // Selecionados: cancelar ou excluir (tudo ou nada)
    const descricaoSelecionados = (ids) => (ids.length === 1 ? `o cheque nº ${(registros.get(String(ids[0])) || {}).numero || ids[0]}` : `os ${ids.length} cheques selecionados`);
    $("#btnCancelarSelecionados").on("click", async (e) => {
        e.preventDefault();
        if ($(e.currentTarget).is("[data-sem-permissao]")) return;
        const ids = selecionados();
        if (ids.length && (await cancelar(ids, descricaoSelecionados(ids)))) aposAcao();
    });
    $("#btnExcluirSelecionados").on("click", async (e) => {
        e.preventDefault();
        if ($(e.currentTarget).is("[data-sem-permissao]")) return;
        const ids = selecionados();
        if (ids.length && (await excluir(ids, descricaoSelecionados(ids)))) aposAcao();
    });

    const parametrosExportacao = () => {
        const filtros = lerFiltros();
        const extras = { conta_texto: $("#filtro_conta_texto").val() };
        if (filtros.avancado) extras.avancado_texto = filtroAvancado.descricao();
        return { ...filtros, ...extras };
    };
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const [coluna, direcao] = tabela.order()[0] || [1, "asc"];
        const params = new URLSearchParams({ ...parametrosExportacao(), colunas: colunasGrid.atuais.join(","), ordem: ordenacao[coluna] || "vencimento", direcao });
        abrirExportacao({ url: `${window.base_url || ""}/financial/issued_checks/exportar/${formato}?${params}`, formato, tabela, titulo: "Cheques emitidos" });
    });
    $("#btnRelatorio").on("click", (e) => { e.preventDefault(); $("#modalRelatorio").modal("show"); });
    $("#btnGerarRelatorio").on("click", () => {
        const params = new URLSearchParams({ ...parametrosExportacao(), agrupar: $("#rel_agrupar").val(), tipo: $("#rel_tipo").val() });
        $("#modalRelatorio").modal("hide");
        abrirExportacao({ url: `${window.base_url || ""}/financial/issued_checks/relatorio?${params}`, formato: "pdf", tabela, titulo: "Relatório de cheques emitidos" });
    });

    $("#filtro_texto").trigger("focus");
});

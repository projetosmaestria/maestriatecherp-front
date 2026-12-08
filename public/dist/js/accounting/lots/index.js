import { criarListagem, registros } from "./utils/listagem.js";
import { criarPrevia } from "./utils/detalhe.js";
import { ligarAcoes, abrirConferencia } from "./utils/acoes.js";
import { api_get } from "../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { ligarPreviaGrid } from "../../helpers/painel_detalhe.js";

/*
 * Contábil > Lote de lançamentos: listagem (u_consultaLoteContabil.pas do desktop). Busca por lote, título, histórico,
 * documento, competência (11/2026) ou data (30/11/2026); filtros de empresa (só as liberadas), situação, origem e
 * período do lançamento; filtro avançado (contas, histórico padrão, título...), colunas escolhidas, prévia com os
 * lançamentos, exportação, relatório de conferência, remoção dos selecionados (tudo ou nada) e o menu Mais ações com o
 * recálculo dos lotes da integração.
 */

const TELA = "lotes_contabeis";
const CHAVE_FILTROS = "lotes_contabeis_filtros";
const CHAVE_AVANCADO = "lotes_contabeis_filtro_avancado";
const SITUACOES = { A: "abertos", E: "encerrados" };
const ORIGENS = { M: "manuais", P: "do pagar", R: "do receber", I: "da imobiliária" };
let filtroAvancado = null;
let totalAtual = 0;

const dataBr = (iso) => iso.split("-").reverse().join("/");

// Filtros rápidos da barra (sem o avançado)
function lerFiltrosRapidos() {
    const filtros = { texto: $("#filtro_texto").val().trim() };
    if ($("#filtro_filial").val() !== "") filtros.filial = $("#filtro_filial").val();
    if (SITUACOES[$("#filtro_situacao").val()]) filtros.situacao = $("#filtro_situacao").val();
    if (ORIGENS[$("#filtro_origem").val()]) filtros.origem = $("#filtro_origem").val();
    if ($("#filtro_data_inicial").val()) filtros.data_inicial = $("#filtro_data_inicial").val();
    if ($("#filtro_data_final").val()) filtros.data_final = $("#filtro_data_final").val();
    return filtros;
}

function lerFiltros() {
    const filtros = lerFiltrosRapidos();
    const avancado = filtroAvancado && filtroAvancado.definicao();
    if (avancado) filtros.avancado = JSON.stringify(avancado);
    return filtros;
}

function guardarFiltros() {
    try {
        sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify(lerFiltrosRapidos()));
        sessionStorage.setItem(CHAVE_AVANCADO, JSON.stringify(filtroAvancado ? filtroAvancado.estado() : null));
    } catch (e) { /* armazenamento indisponível */ }
}

function lerAvancadoSalvo() {
    try { return JSON.parse(sessionStorage.getItem(CHAVE_AVANCADO) || "null"); } catch (e) { return null; }
}

function restaurarFiltros() {
    try {
        const salvos = JSON.parse(sessionStorage.getItem(CHAVE_FILTROS) || "null");
        if (!salvos) return;
        $("#filtro_texto").val(salvos.texto || "");
        if (salvos.filial !== undefined && $(`#filtro_filial option[value="${salvos.filial}"]`).length) $("#filtro_filial").val(salvos.filial);
        $("#filtro_situacao").val(SITUACOES[salvos.situacao] ? salvos.situacao : "");
        $("#filtro_origem").val(ORIGENS[salvos.origem] ? salvos.origem : "");
        $("#filtro_data_inicial").val(salvos.data_inicial || "");
        $("#filtro_data_final").val(salvos.data_final || "");
    } catch (e) { /* armazenamento indisponível */ }
}

function descreverFiltros(total) {
    totalAtual = total;
    const f = lerFiltros();
    const partes = [];
    if (f.texto) partes.push(`"${f.texto}"`);
    if (f.filial !== undefined) partes.push($("#filtro_filial option:selected").text());
    if (f.situacao) partes.push(SITUACOES[f.situacao]);
    if (f.origem) partes.push(ORIGENS[f.origem]);
    if (f.data_inicial || f.data_final) partes.push(`lançados ${f.data_inicial ? `de ${dataBr(f.data_inicial)} ` : ""}${f.data_final ? `até ${dataBr(f.data_final)}` : ""}`.trim());
    if (f.avancado) partes.push("filtro avançado");
    const qtd = total.toLocaleString("pt-BR");
    const nome = total === 1 ? "lote" : "lotes";
    $("#resumo_filtros").text(partes.length ? `${qtd} ${nome} · ${partes.join(" · ")}` : `${qtd} ${nome}`);
}

/** Empresas liberadas ao usuário no filtro (e "Sem empresa", para os lotes gravados sem empresa pelo desktop). */
async function carregarEmpresas() {
    const r = await api_get("/contabil_lote/opcoes").catch(() => null);
    const empresas = r && Array.isArray(r.empresas) ? r.empresas : [];
    $("#filtro_filial").append(empresas.map((e) => $("<option>").val(e.valor).text(e.texto)));
    $("#filtro_filial").append($("<option>").val("0").text("Sem empresa"));
}

$(async function () {
    let tabela = null;
    let ordenacao = {};

    // Filtro avançado: condições com qualquer campo do lote (inclusive fora da grid), salvas por usuário ou para todos
    filtroAvancado = criarFiltroAvancado({
        tela: TELA,
        catalogo: "/contabil_lote/filtros",
        nomeSingular: "lote",
        nomePlural: "lotes",
        painel: "#painel_filtro_avancado",
        botao: "#btnFiltroAvancado",
        menuSalvos: "#menu_filtros_salvos",
        etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => api_get("/contabil_lote/", { ...lerFiltrosRapidos(), avancado: JSON.stringify(definicao), somente_total: 1 })
            .then((r) => (r && r.total !== undefined ? Number(r.total) : null)),
        aoAplicar: () => {
            guardarFiltros();
            if (tabela) tabela.ajax.reload();
        },
    });
    const [, colunasGrid] = await Promise.all([filtroAvancado.restaurar(lerAvancadoSalvo()), carregarColunasGrid(TELA), carregarEmpresas()]);
    restaurarFiltros();

    const selecionados = () => (tabela ? tabela.column(0).checkboxes.selected().toArray() : []);
    const atualizarSelecionados = () => {
        const qtd = selecionados().length;
        $("#btnAbrirRemover").prop("disabled", qtd === 0).html(`<i class="fas fa-trash-alt mr-1"></i> Remover${qtd ? ` (${qtd})` : " selecionados"}`);
        $("#btnConferencia").html(`<i class="fas fa-clipboard-check text-primary mr-2"></i>Relatório de conferência (PDF)${qtd ? ` dos ${qtd} selecionados` : ""}`);
    };

    // Grid com as colunas escolhidas pelo usuário; recriada quando ele muda as colunas
    const montarGrid = () => {
        if (tabela) tabela.destroy();
        ({ tabela, ordenacao } = criarListagem({ getFiltros: lerFiltros, aoCarregar: descreverFiltros, colunas: colunasEscolhidas(colunasGrid) }));
        tabela.on("select deselect draw", atualizarSelecionados);
    };
    montarGrid();
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: TELA, estado: colunasGrid, aoAplicar: montarGrid }));
    $("#datatable-list-lots").on("change", "#datatable-lotes-lista input[type=checkbox]", () => setTimeout(atualizarSelecionados));

    // Prévia: clique na linha abre ao lado; duplo clique, Enter ou "Abrir lote" abre o registro
    const previa = criarPrevia();
    ligarPreviaGrid({
        painel: previa, container: "#datatable-list-lots", grid: "#datatable-lotes-lista", tabela: () => tabela,
        abrir: (c) => { location.href = `${window.base_url || ""}/accounting/lots/view/${c}`; },
    });
    const aposAcao = () => {
        const aberto = previa.aberto() ? previa.atual() : null;
        tabela.ajax.reload(null, false);
        if (aberto !== null) previa.abrir(aberto);
    };
    // Mais ações da grid e da prévia (o painel fica fora do container da grid)
    ligarAcoes("body", { registro: (c) => registros.get(String(c)), aoConcluir: aposAcao });

    const recarregar = () => {
        guardarFiltros();
        tabela.ajax.reload();
    };
    let temporizador = null;
    $("#filtro_texto").on("input", () => {
        clearTimeout(temporizador);
        temporizador = setTimeout(recarregar, 350);
    });
    $("#filtro_filial, #filtro_situacao, #filtro_origem, #filtro_data_inicial, #filtro_data_final").on("change", recarregar);

    $("#btnLimparFiltros").on("click", () => {
        filtroAvancado.limpar();
        $("#filtro_texto, #filtro_data_inicial, #filtro_data_final").val("");
        $("#filtro_filial, #filtro_origem").val("");
        $("#filtro_situacao").val("");
        recarregar();
        $("#filtro_texto").trigger("focus");
    });

    $("#btnRemover").on("click", async () => {
        const ids = selecionados().join(",");
        if (!ids) return;
        // Tudo ou nada: a API devolve o motivo (403 com o caminho da permissão, 409 com os encerrados)
        const resultado = await api_requisicao("DELETE", "/contabil_lote/" + ids);
        if (!resultado.ok) {
            avisarErroApi(resultado, "Não foi possível remover");
            return;
        }
        toastr["success"](resultado.dados.message, "Sucesso");
        previa.fechar();
        tabela.column(0).checkboxes.deselectAll();
        tabela.ajax.reload(null, false);
    });

    // Relatório de conferência: os selecionados ou, sem seleção, os dos filtros (até 200)
    $("#btnConferencia").on("click", (e) => {
        e.preventDefault();
        const filtros = lerFiltros();
        if (filtros.avancado) filtros.avancado_texto = filtroAvancado.descricao();
        if (filtros.filial !== undefined) filtros.filial_texto = $("#filtro_filial option:selected").text();
        abrirConferencia({ ids: selecionados(), filtros, total: totalAtual });
    });

    // Exporta todos os lotes com os filtros e a ordem atuais da grid
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const [coluna, direcao] = tabela.order()[0] || [1, "desc"];
        const filtros = lerFiltros();
        // Planilha e CSV saem com as colunas e a ordem da grid do usuário; o PDF mantém o layout do relatório
        const extras = { colunas: colunasGrid.atuais.join(",") };
        if (filtros.avancado) extras.avancado_texto = filtroAvancado.descricao();
        if (filtros.filial !== undefined) extras.filial_texto = $("#filtro_filial option:selected").text();
        const params = new URLSearchParams({ ...filtros, ...extras, ordem: ordenacao[coluna] || "codigo", direcao });
        const url = `${window.base_url || ""}/accounting/lots/exportar/${formato}?${params}`;
        abrirExportacao({ url, formato, tabela, titulo: $(".tela-cabecalho h1").first().text().trim() });
    });

    $("#filtro_texto").trigger("focus");
});

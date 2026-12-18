import { criarListagem } from "./listagem.js";
import { api_get } from "../../helpers/api/get.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { moeda, competenciaApi, opcoesDaTela } from "./comum.js";
import { abrirHolerite, executarAcao } from "./holerite.js";
import { abrirLote } from "./pagamento.js";

/*
 * Financeiro > Pagamentos > Holerites (TFRM_ConsultaHolerite do desktop): busca, competência, situação do pagamento,
 * filtro avançado e colunas da grid; totais do que atende aos filtros; cadastro e consulta num modal; gerar e
 * estornar o pagamento, pagamento em lote, excluir e estornar a importação da planilha.
 */

const TELA = "holerites";
const CHAVE_FILTROS = "holerites_filtros";
const CHAVE_AVANCADO = "holerites_filtro_avancado";
let filtroAvancado = null;

function lerFiltrosRapidos() {
    const filtros = { texto: $("#filtro_texto").val().trim(), situacao: $("#filtro_situacao").val() || "TODOS" };
    const competencia = competenciaApi($("#filtro_competencia").val());
    if (competencia) filtros.competencia = competencia;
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
        sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify({ ...lerFiltrosRapidos(), mes: $("#filtro_competencia").val() }));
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
        $("#filtro_competencia").val(salvos.mes || "");
        $("#filtro_situacao").val(salvos.situacao || "TODOS");
    } catch (e) { /* armazenamento indisponível */ }
}

const qtd = (n) => Number(n || 0).toLocaleString("pt-BR");

/** Cartões de totais e o resumo da barra de filtros. */
function mostrarTotais(total, resumo) {
    const f = lerFiltros();
    const partes = [];
    if (f.texto) partes.push(`"${f.texto}"`);
    if (f.competencia) partes.push(`competência ${f.competencia}`);
    if (f.avancado) partes.push("filtro avançado");
    const texto = `${qtd(total)} ${total === 1 ? "holerite" : "holerites"}`;
    $("#resumo_filtros").text(partes.length ? `${texto} · ${partes.join(" · ")}` : texto);
    if (!resumo) return $("#totais_holerites").html("");

    const cartao = (rotulo, valor, classe = "") => `<div class="col-6 col-md-4 col-xl"><div class="hl-total"><div class="rotulo">${rotulo}</div><div class="valor ${classe}">${valor}</div></div></div>`;
    $("#totais_holerites").html([
        cartao("Sem pagamento gerado", qtd(resumo.sem_pagamento)),
        cartao("Com pagamento gerado", qtd(resumo.com_pagamento)),
        cartao("Pagamento baixado", qtd(resumo.pagos), "text-success"),
        cartao("Vencimentos", moeda(resumo.vencimentos)),
        cartao("Descontos", moeda(resumo.descontos), "text-danger"),
        cartao("Valor líquido", moeda(resumo.liquido), "font-weight-bold"),
    ].join(""));
}

$(async function () {
    let grid = null;
    const recarregar = (manterPagina = false) => {
        guardarFiltros();
        if (grid) grid.tabela.ajax.reload(null, !manterPagina);
    };
    const atualizarLista = () => recarregar(true);

    filtroAvancado = criarFiltroAvancado({
        tela: TELA,
        catalogo: "/holerite/filtros",
        nomeSingular: "holerite",
        nomePlural: "holerites",
        painel: "#painel_filtro_avancado",
        botao: "#btnFiltroAvancado",
        menuSalvos: "#menu_filtros_salvos",
        etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => api_get("/holerite/", { ...lerFiltrosRapidos(), avancado: JSON.stringify(definicao), somente_total: 1 })
            .then((r) => (r && r.total !== undefined ? Number(r.total) : null)),
        aoAplicar: () => recarregar(),
    });
    const [, colunasGrid] = await Promise.all([filtroAvancado.restaurar(lerAvancadoSalvo()), carregarColunasGrid(TELA), opcoesDaTela()]);
    restaurarFiltros();

    // Grid com as colunas escolhidas pelo usuário; recriada quando ele muda as colunas
    const montarGrid = () => {
        if (grid) grid.tabela.destroy();
        grid = criarListagem({ getFiltros: lerFiltros, aoCarregar: mostrarTotais, colunas: colunasEscolhidas(colunasGrid) });
    };
    montarGrid();
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: TELA, estado: colunasGrid, aoAplicar: montarGrid }));

    let temporizador = null;
    $("#filtro_texto").on("input", () => {
        clearTimeout(temporizador);
        temporizador = setTimeout(() => recarregar(), 350);
    });
    $("#filtro_competencia, #filtro_situacao").on("change", () => recarregar());

    $("#btnLimparFiltros").on("click", () => {
        filtroAvancado.limpar();
        $("#filtro_texto, #filtro_competencia").val("");
        $("#filtro_situacao").val("TODOS");
        recarregar();
        $("#filtro_texto").trigger("focus");
    });

    const registro = (codigo) => grid.registros().find((h) => String(h.codigo) === String(codigo));

    // Botões da linha (Ver e Mais ações)
    $("#datatable-list-payslips").on("click", "[data-acao]", function (e) {
        e.preventDefault();
        const h = registro(this.dataset.id);
        if (!h) return;
        const acao = this.dataset.acao;
        if (acao === "ver" || acao === "editar") abrirHolerite(h.codigo, { aoMudar: atualizarLista });
        else executarAcao(acao, h, { aoMudar: atualizarLista });
    });
    // Clique na linha abre o holerite
    $("#datatable-list-payslips").on("click", "tbody tr", function (e) {
        if ($(e.target).closest("a, button, input, .dropdown-menu, .dtr-control").length) return;
        const indice = grid.tabela.row(this).index();
        const h = indice === undefined ? null : grid.registros()[indice];
        if (h) abrirHolerite(h.codigo, { aoMudar: atualizarLista });
    });

    $("#btnNovoHolerite").on("click", () => abrirHolerite(null, { aoMudar: atualizarLista }));
    $("#btnPagamentoLote").on("click", () => abrirLote({ competencia: $("#filtro_competencia").val(), aoGerar: atualizarLista }));

    // Exporta com os filtros e a ordem atuais; o PDF é o relatório do desktop (com os itens, se pedido)
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const [coluna, direcao] = grid.tabela.order()[0] || [0, "desc"];
        const filtros = lerFiltros();
        const extras = { colunas: colunasGrid.atuais.join(",") };
        if (filtros.avancado) extras.avancado_texto = filtroAvancado.descricao();
        if ($(this).data("itens")) extras.itens = "1";
        const params = new URLSearchParams({ ...filtros, ...extras, ordem: grid.ordenacao[coluna] || "codigo", direcao });
        const url = `${window.base_url || ""}/financial/payslips/exportar/${formato}?${params}`;
        abrirExportacao({ url, formato, tabela: grid.tabela, titulo: $(".tela-cabecalho h1").first().text().trim() });
    });

    $("#filtro_texto").trigger("focus");
});

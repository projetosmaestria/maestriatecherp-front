import { criarListagem, registros } from "./utils/listagem.js";
import { criarPrevia } from "./utils/detalhe.js";
import { ligarAcoes } from "./utils/acoes.js";
import { api_get } from "../../helpers/api/get.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { ligarPreviaGrid } from "../../helpers/painel_detalhe.js";

/*
 * Contábil e Escrita > Plano contábil Receita Federal: listagem (u_consultaPlanoContabilReceita.pas do desktop), só
 * consulta. Busca por código (3.01.01 ou só os números), descrição, orientações ou conta superior; filtros de
 * sintética/analítica, natureza e ligação com o plano financeiro; filtro avançado (nível, subcontas, orientações,
 * validade...), colunas escolhidas, prévia com o caminho, as orientações e o plano financeiro ligado, e exportação.
 * A conta da Receita de cada plano financeiro é escolhida no cadastro do plano financeiro (Dados contábeis).
 */

const TELA = "plano_contabil_receita";
const CHAVE_FILTROS = "plano_contabil_receita_filtros";
const CHAVE_AVANCADO = "plano_contabil_receita_filtro_avancado";
const TIPOS = { S: "sintéticas", A: "analíticas" };
const NATUREZAS = { 1: "ativo", 2: "passivo", 3: "patrimônio líquido", 4: "resultado" };
const LIGADAS = { S: "ligadas ao plano financeiro", N: "sem ligação com o plano financeiro" };
let filtroAvancado = null;

// Filtros rápidos da barra (sem o avançado)
function lerFiltrosRapidos() {
    const filtros = { texto: $("#filtro_texto").val().trim() };
    if (TIPOS[$("#filtro_tipo").val()]) filtros.tipo = $("#filtro_tipo").val();
    if (NATUREZAS[$("#filtro_natureza").val()]) filtros.natureza = $("#filtro_natureza").val();
    if (LIGADAS[$("#filtro_ligada").val()]) filtros.ligada = $("#filtro_ligada").val();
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
        $("#filtro_tipo").val(TIPOS[salvos.tipo] ? salvos.tipo : "");
        $("#filtro_natureza").val(NATUREZAS[salvos.natureza] ? salvos.natureza : "");
        $("#filtro_ligada").val(LIGADAS[salvos.ligada] ? salvos.ligada : "");
    } catch (e) { /* armazenamento indisponível */ }
}

function descreverFiltros(total) {
    const f = lerFiltros();
    const partes = [];
    if (f.texto) partes.push(`"${f.texto}"`);
    if (f.tipo) partes.push(TIPOS[f.tipo]);
    if (f.natureza) partes.push(NATUREZAS[f.natureza]);
    if (f.ligada) partes.push(LIGADAS[f.ligada]);
    if (f.avancado) partes.push("filtro avançado");
    const qtd = total.toLocaleString("pt-BR");
    const nome = total === 1 ? "conta" : "contas";
    $("#resumo_filtros").text(partes.length ? `${qtd} ${nome} · ${partes.join(" · ")}` : `${qtd} ${nome}`);
}

$(async function () {
    let tabela = null;
    let ordenacao = {};

    // Filtro avançado: condições com qualquer campo da conta (inclusive fora da grid), salvas por usuário ou para todos
    filtroAvancado = criarFiltroAvancado({
        tela: TELA,
        catalogo: "/plano_contabil_receita/filtros",
        nomeSingular: "conta",
        nomePlural: "contas",
        painel: "#painel_filtro_avancado",
        botao: "#btnFiltroAvancado",
        menuSalvos: "#menu_filtros_salvos",
        etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => api_get("/plano_contabil_receita/", { ...lerFiltrosRapidos(), avancado: JSON.stringify(definicao), somente_total: 1 })
            .then((r) => (r && r.total !== undefined ? Number(r.total) : null)),
        aoAplicar: () => {
            guardarFiltros();
            if (tabela) tabela.ajax.reload();
        },
    });
    const [, colunasGrid] = await Promise.all([filtroAvancado.restaurar(lerAvancadoSalvo()), carregarColunasGrid(TELA)]);
    restaurarFiltros();

    // Grid com as colunas escolhidas pelo usuário; recriada quando ele muda as colunas
    const montarGrid = () => {
        if (tabela) tabela.destroy();
        ({ tabela, ordenacao } = criarListagem({ getFiltros: lerFiltros, aoCarregar: descreverFiltros, colunas: colunasEscolhidas(colunasGrid) }));
    };
    montarGrid();
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: TELA, estado: colunasGrid, aoAplicar: montarGrid }));

    // Prévia: clique na linha (ou "Ver") abre ao lado; como a tela é só de consulta, duplo clique e Enter também abrem a prévia
    const previa = criarPrevia();
    ligarPreviaGrid({
        painel: previa, container: "#datatable-list-receita", grid: "#datatable-receita-lista", tabela: () => tabela,
        abrir: (id) => previa.abrir(id),
    });
    $("#datatable-list-receita").on("click", ".btn-ver-conta", function (e) {
        e.preventDefault();
        e.stopPropagation();
        previa.abrir($(this).data("id"));
    });
    // Mais ações da grid e da prévia (o painel fica fora do container da grid)
    ligarAcoes("body", { registro: (id) => registros.get(String(id)) });

    const recarregar = () => {
        guardarFiltros();
        tabela.ajax.reload();
    };
    let temporizador = null;
    $("#filtro_texto").on("input", () => {
        clearTimeout(temporizador);
        temporizador = setTimeout(recarregar, 350);
    });
    $("#filtro_tipo, #filtro_natureza, #filtro_ligada").on("change", recarregar);

    $("#btnLimparFiltros").on("click", () => {
        filtroAvancado.limpar();
        $("#filtro_texto").val("");
        $("#filtro_tipo, #filtro_natureza, #filtro_ligada").val("");
        recarregar();
        $("#filtro_texto").trigger("focus");
    });

    // Exporta todas as contas com os filtros e a ordem atuais da grid
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const [coluna, direcao] = tabela.order()[0] || [1, "asc"];
        const filtros = lerFiltros();
        // Planilha e CSV saem com as colunas e a ordem da grid do usuário; o PDF mantém o layout do relatório
        const extras = { colunas: colunasGrid.atuais.join(",") };
        if (filtros.avancado) extras.avancado_texto = filtroAvancado.descricao();
        const params = new URLSearchParams({ ...filtros, ...extras, ordem: ordenacao[coluna] || "codigo", direcao });
        const url = `${window.base_url || ""}/accounting/referential_plan/exportar/${formato}?${params}`;
        abrirExportacao({ url, formato, tabela, titulo: $(".tela-cabecalho h1").first().text().trim() });
    });

    $("#filtro_texto").trigger("focus");
});

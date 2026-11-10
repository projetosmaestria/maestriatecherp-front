import { criarListagem, registros } from "./utils/listagem.js";
import { criarPrevia } from "./utils/detalhe.js";
import { ligarAcoes, mudarSituacao } from "./utils/acoes.js";
import { abrirAjuste } from "./utils/ajuste.js";
import { api_get } from "../../helpers/api/get.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { ligarPreviaGrid } from "../../helpers/painel_detalhe.js";

/*
 * Venda e Faturamento > Produtos > Classificação de produtos (TfrmConsultaClassificacaoProdutos do desktop): a árvore
 * em ordem de código, só as ativas por padrão, busca, filtro avançado, colunas, prévia, inativação em lote,
 * ajuste de estrutura e exportação.
 */

const CHAVE_FILTROS = "classificacao_produto_filtros";
const CHAVE_AVANCADO = "classificacao_produto_filtro_avancado";
let filtroAvancado = null;

const lerFiltrosRapidos = () => ({ texto: $("#filtro_texto").val().trim(), mostrar_inativas: $("#mostrar_inativas").is(":checked") ? "1" : "" });
function lerFiltros() {
    const f = lerFiltrosRapidos();
    const avancado = filtroAvancado && filtroAvancado.definicao();
    if (avancado) f.avancado = JSON.stringify(avancado);
    return f;
}
const lerSalvo = (chave) => { try { return JSON.parse(sessionStorage.getItem(chave) || "null"); } catch (e) { return null; } };
function guardarFiltros() {
    try {
        sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify(lerFiltrosRapidos()));
        sessionStorage.setItem(CHAVE_AVANCADO, JSON.stringify(filtroAvancado ? filtroAvancado.estado() : null));
    } catch (e) { /* armazenamento indisponível */ }
}

const mostrarResumo = (total) => $("#resumo_filtros").text(`${total.toLocaleString("pt-BR")} classificaç${total === 1 ? "ão" : "ões"}`);

$(async function () {
    const salvo = lerSalvo(CHAVE_FILTROS) || {};
    $("#filtro_texto").val(salvo.texto || "");
    $("#mostrar_inativas").prop("checked", salvo.mostrar_inativas === "1");

    let tabela = null;
    let ordenacao = {};
    const recarregar = () => { guardarFiltros(); if (tabela) tabela.ajax.reload(null, false); };

    filtroAvancado = criarFiltroAvancado({
        tela: "classificacao_produto", catalogo: "/classificacao_produto/filtros", nomeSingular: "classificação", nomePlural: "classificações",
        painel: "#painel_filtro_avancado", botao: "#btnFiltroAvancado", menuSalvos: "#menu_filtros_salvos", etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => api_get("/classificacao_produto/", { ...lerFiltrosRapidos(), avancado: JSON.stringify(definicao), somente_total: 1 }).then((r) => (r && r.total !== undefined ? Number(r.total) : null)),
        aoAplicar: recarregar,
    });
    const [, colunasGrid] = await Promise.all([filtroAvancado.restaurar(lerSalvo(CHAVE_AVANCADO)), carregarColunasGrid("classificacao_produto")]);

    const selecionados = () => (tabela ? tabela.column(0).checkboxes.selected().toArray() : []);
    const atualizarSelecionados = () => {
        const n = selecionados().length;
        $("#btnInativarSelecionadas").prop("disabled", n === 0).find("span").text(n ? `Inativar (${n})` : "Inativar selecionadas");
    };
    const montarGrid = () => {
        if (tabela) tabela.destroy();
        ({ tabela, ordenacao } = criarListagem({ getFiltros: lerFiltros, aoCarregar: mostrarResumo, colunas: colunasEscolhidas(colunasGrid) }));
        tabela.on("select deselect draw", atualizarSelecionados);
    };
    montarGrid();
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: "classificacao_produto", estado: colunasGrid, aoAplicar: montarGrid }));
    $("#grid-lista").on("change", "#datatable-classificacoes-lista input[type=checkbox]", () => setTimeout(atualizarSelecionados));

    const previa = criarPrevia();
    ligarPreviaGrid({ painel: previa, container: "#grid-lista", grid: "#datatable-classificacoes-lista", tabela: () => tabela, abrir: (c) => { location.href = `${window.base_url || ""}/general/product_classifications/view/${c}`; } });
    const aposAcao = () => { previa.fechar(); tabela.column(0).checkboxes.deselectAll(); tabela.ajax.reload(null, false); };
    ligarAcoes({ registro: (c) => registros.get(String(c)), aoConcluir: aposAcao });

    let temporizador = null;
    $("#filtro_texto").on("input", () => { clearTimeout(temporizador); temporizador = setTimeout(recarregar, 350); });
    $("#mostrar_inativas").on("change", recarregar);
    $("#btnLimparFiltros").on("click", () => {
        filtroAvancado.limpar();
        $("#filtro_texto").val("");
        $("#mostrar_inativas").prop("checked", false);
        recarregar();
        $("#filtro_texto").trigger("focus");
    });
    $("#btnInativarSelecionadas").on("click", async () => {
        const ids = selecionados();
        if (!ids.length) return;
        const r = registros.get(String(ids[0])) || {};
        const desc = ids.length === 1 ? `a classificação ${r.classificacao || ids[0]} - ${r.nome || ""}` : `as ${ids.length} classificações selecionadas`;
        if (await mudarSituacao(ids, desc, "N")) aposAcao();
    });
    $("#btnAjustarEstrutura").on("click", () => abrirAjuste(aposAcao));
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const [coluna, direcao] = tabela.order()[0] || [1, "asc"];
        const f = lerFiltros();
        const extras = { colunas: colunasGrid.atuais.join(",") };
        if (f.avancado) extras.avancado_texto = filtroAvancado.descricao();
        const params = new URLSearchParams({ ...f, ...extras, ordem: ordenacao[coluna] || "classificacao", direcao });
        abrirExportacao({ url: `${window.base_url || ""}/general/product_classifications/exportar/${formato}?${params}`, formato, tabela, titulo: "Classificação de produtos" });
    });
    $("#filtro_texto").trigger("focus");
});

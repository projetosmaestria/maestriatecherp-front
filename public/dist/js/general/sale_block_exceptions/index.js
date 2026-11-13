import { criarListagem, registros } from "./utils/listagem.js";
import { criarPrevia } from "./utils/detalhe.js";
import { ligarAcoes, excluir } from "./utils/acoes.js";
import { api_get } from "../../helpers/api/get.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { ligarPreviaGrid } from "../../helpers/painel_detalhe.js";

/*
 * Venda e Faturamento > Cadastros > Exceções de bloqueio de vendas (TForm_RegrasLiberaVenda do desktop): lista por
 * descrição, situação (ativas, inativas, todas), busca por descrição ou código, filtro avançado (etapas, validade,
 * cliente, vendedor, produto, aplicação de cada lista), colunas, prévia, exclusão em lote e exportação.
 */

const CHAVE_FILTROS = "excecoes_bloqueio_filtros";
const CHAVE_AVANCADO = "excecoes_bloqueio_filtro_avancado";
let filtroAvancado = null;
let meta = { dimensoes: [], etapas: [], aplicacoes: {} };

const lerFiltrosRapidos = () => ({ texto: $("#filtro_texto").val().trim(), situacao: $("#filtro_situacao").val() });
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

const mostrarResumo = (total) => $("#resumo_filtros").text(`${total.toLocaleString("pt-BR")} exceç${total === 1 ? "ão" : "ões"}`);

$(async function () {
    const salvo = lerSalvo(CHAVE_FILTROS) || {};
    $("#filtro_texto").val(salvo.texto || "");
    $("#filtro_situacao").val(salvo.situacao === undefined ? "S" : salvo.situacao);

    let tabela = null;
    let ordenacao = {};
    const recarregar = () => { guardarFiltros(); if (tabela) tabela.ajax.reload(null, false); };

    filtroAvancado = criarFiltroAvancado({
        tela: "excecoes_bloqueio", catalogo: "/excecao_bloqueio/filtros", nomeSingular: "exceção", nomePlural: "exceções",
        painel: "#painel_filtro_avancado", botao: "#btnFiltroAvancado", menuSalvos: "#menu_filtros_salvos", etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => api_get("/excecao_bloqueio/", { ...lerFiltrosRapidos(), avancado: JSON.stringify(definicao), somente_total: 1 }).then((r) => (r && r.total !== undefined ? Number(r.total) : null)),
        aoAplicar: recarregar,
    });
    const [, colunasGrid, filtros] = await Promise.all([
        filtroAvancado.restaurar(lerSalvo(CHAVE_AVANCADO)), carregarColunasGrid("excecoes_bloqueio"), api_get("/excecao_bloqueio/filtros").catch(() => null),
    ]);
    if (filtros && filtros.dimensoes) meta = filtros;

    const selecionados = () => (tabela ? tabela.column(0).checkboxes.selected().toArray() : []);
    const atualizarSelecionados = () => {
        const n = selecionados().length;
        $("#btnExcluirSelecionados").prop("disabled", n === 0 || $("#btnExcluirSelecionados").is("[data-sem-permissao]")).find("span").text(n ? `Excluir (${n})` : "Excluir selecionadas");
    };
    const montarGrid = () => {
        if (tabela) tabela.destroy();
        ({ tabela, ordenacao } = criarListagem({ getFiltros: lerFiltros, aoCarregar: mostrarResumo, colunas: colunasEscolhidas(colunasGrid) }));
        tabela.on("select deselect draw", atualizarSelecionados);
    };
    montarGrid();
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: "excecoes_bloqueio", estado: colunasGrid, aoAplicar: montarGrid }));
    $("#grid-lista").on("change", "#datatable-excecoes-lista input[type=checkbox]", () => setTimeout(atualizarSelecionados));

    const previa = criarPrevia(() => meta);
    ligarPreviaGrid({ painel: previa, container: "#grid-lista", grid: "#datatable-excecoes-lista", tabela: () => tabela, abrir: (c) => { location.href = `${window.base_url || ""}/general/sale_block_exceptions/view/${c}`; } });
    const aposAcao = () => { previa.fechar(); tabela.column(0).checkboxes.deselectAll(); tabela.ajax.reload(null, false); };
    ligarAcoes({ registro: (c) => registros.get(String(c)), aoConcluir: aposAcao });

    let temporizador = null;
    $("#filtro_texto").on("input", () => { clearTimeout(temporizador); temporizador = setTimeout(recarregar, 350); });
    $("#filtro_situacao").on("change", recarregar);
    $("#btnLimparFiltros").on("click", () => {
        filtroAvancado.limpar();
        $("#filtro_texto").val("");
        $("#filtro_situacao").val("S");
        recarregar();
        $("#filtro_texto").trigger("focus");
    });
    $("#btnExcluirSelecionados").on("click", async () => {
        const ids = selecionados();
        if (!ids.length) return;
        const r = registros.get(String(ids[0])) || {};
        const desc = ids.length === 1 ? `a exceção ${ids[0]}${r.descricao ? ` - "${r.descricao}"` : ""}` : `as ${ids.length} exceções selecionadas`;
        if (await excluir(ids, desc)) aposAcao();
    });
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const [coluna, direcao] = tabela.order()[0] || [1, "asc"];
        const f = lerFiltros();
        const extras = { colunas: colunasGrid.atuais.join(",") };
        if (f.avancado) extras.avancado_texto = filtroAvancado.descricao();
        const params = new URLSearchParams({ ...f, ...extras, ordem: ordenacao[coluna] || "descricao", direcao });
        abrirExportacao({ url: `${window.base_url || ""}/general/sale_block_exceptions/exportar/${formato}?${params}`, formato, tabela, titulo: "Exceções de bloqueio de vendas" });
    });
    $("#filtro_texto").trigger("focus");
});

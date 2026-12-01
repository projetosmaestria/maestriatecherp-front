import { criarListagem, registros } from "./utils/listagem.js";
import { criarPrevia } from "./utils/detalhe.js";
import { ligarAcoes, excluir } from "./utils/acoes.js";
import { api_get } from "../../helpers/api/get.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { ligarPreviaGrid } from "../../helpers/painel_detalhe.js";

/*
 * Venda e Faturamento > Tributações > Itens da lista de serviços (LC 116/03) (TForm_ItemListaServico do desktop): lista
 * pela ordem do item, busca por descrição, item (em qualquer formato), código no município ou código de tributação,
 * filtro avançado, colunas, prévia, exclusão em lote e exportação.
 */

const CHAVE_FILTROS = "itens_lista_servico_filtros";
const CHAVE_AVANCADO = "itens_lista_servico_filtro_avancado";
let filtroAvancado = null;
let meta = { tela: null };

const lerFiltrosRapidos = () => ({ texto: $("#filtro_texto").val().trim() });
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

const mostrarResumo = (total) => $("#resumo_filtros").text(`${total.toLocaleString("pt-BR")} ite${total === 1 ? "m" : "ns"}`);

$(async function () {
    const salvo = lerSalvo(CHAVE_FILTROS) || {};
    $("#filtro_texto").val(salvo.texto || "");

    let tabela = null;
    let ordenacao = {};
    const recarregar = () => { guardarFiltros(); if (tabela) tabela.ajax.reload(null, false); };

    filtroAvancado = criarFiltroAvancado({
        tela: "itens_lista_servico", catalogo: "/item_lista_servico/filtros", nomeSingular: "item", nomePlural: "itens",
        painel: "#painel_filtro_avancado", botao: "#btnFiltroAvancado", menuSalvos: "#menu_filtros_salvos", etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => api_get("/item_lista_servico/", { ...lerFiltrosRapidos(), avancado: JSON.stringify(definicao), somente_total: 1 }).then((r) => (r && r.total !== undefined ? Number(r.total) : null)),
        aoAplicar: recarregar,
    });
    const [, colunasGrid, filtros] = await Promise.all([
        filtroAvancado.restaurar(lerSalvo(CHAVE_AVANCADO)), carregarColunasGrid("itens_lista_servico"), api_get("/item_lista_servico/filtros").catch(() => null),
    ]);
    if (filtros && filtros.tela) meta = filtros;

    const selecionados = () => (tabela ? tabela.column(0).checkboxes.selected().toArray() : []);
    const atualizarSelecionados = () => {
        const n = selecionados().length;
        $("#btnExcluirSelecionados").prop("disabled", n === 0 || $("#btnExcluirSelecionados").is("[data-sem-permissao]")).find("span").text(n ? `Excluir (${n})` : "Excluir selecionados");
    };
    const montarGrid = () => {
        if (tabela) tabela.destroy();
        ({ tabela, ordenacao } = criarListagem({ getFiltros: lerFiltros, aoCarregar: mostrarResumo, colunas: colunasEscolhidas(colunasGrid) }));
        tabela.on("select deselect draw", atualizarSelecionados);
    };
    montarGrid();
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: "itens_lista_servico", estado: colunasGrid, aoAplicar: montarGrid }));
    $("#grid-lista").on("change", "#datatable-regras-lista input[type=checkbox]", () => setTimeout(atualizarSelecionados));

    const previa = criarPrevia(() => meta);
    ligarPreviaGrid({ painel: previa, container: "#grid-lista", grid: "#datatable-regras-lista", tabela: () => tabela, abrir: (c) => { location.href = `${window.base_url || ""}/general/service_list_items/view/${c}`; } });
    const aposAcao = () => { previa.fechar(); tabela.column(0).checkboxes.deselectAll(); tabela.ajax.reload(null, false); };
    ligarAcoes({ registro: (c) => registros.get(String(c)), aoConcluir: aposAcao });

    let temporizador = null;
    $("#filtro_texto").on("input", () => { clearTimeout(temporizador); temporizador = setTimeout(recarregar, 350); });
    $("#btnLimparFiltros").on("click", () => {
        filtroAvancado.limpar();
        $("#filtro_texto").val("");
        recarregar();
        $("#filtro_texto").trigger("focus");
    });
    $("#btnExcluirSelecionados").on("click", async () => {
        const ids = selecionados();
        if (!ids.length) return;
        const r = registros.get(String(ids[0])) || {};
        const desc = ids.length === 1 ? `o item ${r.codigo_servico || ids[0]}${r.descricao ? ` - "${String(r.descricao).slice(0, 80)}"` : ""}` : `os ${ids.length} itens selecionados`;
        if (await excluir(ids, desc)) aposAcao();
    });
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const [coluna, direcao] = tabela.order()[0] || [1, "asc"];
        const f = lerFiltros();
        const extras = { colunas: colunasGrid.atuais.join(",") };
        if (f.avancado) extras.avancado_texto = filtroAvancado.descricao();
        const params = new URLSearchParams({ ...f, ...extras, ordem: ordenacao[coluna] || "codigo_servico", direcao });
        abrirExportacao({ url: `${window.base_url || ""}/general/service_list_items/exportar/${formato}?${params}`, formato, tabela, titulo: "Itens da lista de serviços" });
    });
    $("#filtro_texto").trigger("focus");
});

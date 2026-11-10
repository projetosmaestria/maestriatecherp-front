import { criarListagem, registros } from "./utils/listagem.js";
import { criarPrevia } from "./utils/detalhe.js";
import { ligarAcoes, excluir } from "./utils/acoes.js";
import { abrirConferencia } from "./utils/conferencia.js";
import { api_get } from "../../helpers/api/get.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { ligarPreviaGrid } from "../../helpers/painel_detalhe.js";

/*
 * Venda e Faturamento > Cadastros > Localidades (TForm_Localidades do desktop): filtro por estado (começa no da
 * empresa, como no desktop), busca, filtro avançado, colunas, prévia com o uso, exclusão em lote, exportação e a
 * conferência com o IBGE.
 */

const CHAVE_FILTROS = "localidades_filtros";
const CHAVE_AVANCADO = "localidades_filtro_avancado";
let filtroAvancado = null;

const lerFiltrosRapidos = () => ({ uf: $("#filtro_uf").val(), texto: $("#filtro_texto").val().trim() });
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

const mostrarResumo = (total) => $("#resumo_filtros").text(`${total.toLocaleString("pt-BR")} localidade${total === 1 ? "" : "s"}`);

$(async function () {
    const meta = await api_get("/localidade/filtros").catch(() => null);
    const salvo = lerSalvo(CHAVE_FILTROS);
    if (meta) $("#filtro_uf").append(meta.estados.map((e) => `<option value="${e.sigla}">${e.sigla} - ${e.nome}</option>`).join(""));
    $("#filtro_uf").val(salvo ? salvo.uf || "" : (meta && meta.uf_padrao) || "");
    $("#filtro_texto").val((salvo && salvo.texto) || "");

    let tabela = null;
    let ordenacao = {};
    const recarregar = () => { guardarFiltros(); if (tabela) tabela.ajax.reload(null, false); };

    filtroAvancado = criarFiltroAvancado({
        tela: "localidades", catalogo: "/localidade/filtros", nomeSingular: "localidade", nomePlural: "localidades",
        painel: "#painel_filtro_avancado", botao: "#btnFiltroAvancado", menuSalvos: "#menu_filtros_salvos", etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => api_get("/localidade/", { ...lerFiltrosRapidos(), avancado: JSON.stringify(definicao), somente_total: 1 }).then((r) => (r && r.total !== undefined ? Number(r.total) : null)),
        aoAplicar: recarregar,
    });
    const [, colunasGrid] = await Promise.all([filtroAvancado.restaurar(lerSalvo(CHAVE_AVANCADO)), carregarColunasGrid("localidades")]);
    // Bancos sem a coluna de distância: a coluna some da grid
    const colunas = () => colunasEscolhidas(colunasGrid).filter((c) => c.coluna !== "distancia_km" || !meta || meta.tem_distancia);

    const selecionados = () => (tabela ? tabela.column(0).checkboxes.selected().toArray() : []);
    const atualizarSelecionados = () => {
        const n = selecionados().length;
        $("#btnExcluirSelecionados").prop("disabled", n === 0 || $("#btnExcluirSelecionados").is("[data-sem-permissao]")).find("span").text(n ? `Excluir (${n})` : "Excluir selecionadas");
    };
    const montarGrid = () => {
        if (tabela) tabela.destroy();
        ({ tabela, ordenacao } = criarListagem({ getFiltros: lerFiltros, aoCarregar: mostrarResumo, colunas: colunas() }));
        tabela.on("select deselect draw", atualizarSelecionados);
    };
    montarGrid();
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: "localidades", estado: colunasGrid, aoAplicar: montarGrid }));
    $("#grid-lista").on("change", "#datatable-localidades-lista input[type=checkbox]", () => setTimeout(atualizarSelecionados));

    const previa = criarPrevia();
    ligarPreviaGrid({ painel: previa, container: "#grid-lista", grid: "#datatable-localidades-lista", tabela: () => tabela, abrir: (c) => { location.href = `${window.base_url || ""}/general/localities/view/${c}`; } });
    const aposAcao = () => { previa.fechar(); tabela.column(0).checkboxes.deselectAll(); tabela.ajax.reload(null, false); };
    ligarAcoes({ registro: (c) => registros.get(String(c)), aoConcluir: aposAcao });

    let temporizador = null;
    $("#filtro_texto").on("input", () => { clearTimeout(temporizador); temporizador = setTimeout(recarregar, 350); });
    $("#filtro_uf").on("change", recarregar);
    $("#btnNovo").on("click", function () { if ($("#filtro_uf").val() && !$(this).is("[data-sem-permissao]")) $(this).attr("href", `${$(this).attr("href").split("?")[0]}?uf=${$("#filtro_uf").val()}`); });
    $("#btnLimparFiltros").on("click", () => {
        filtroAvancado.limpar();
        $("#filtro_texto").val("");
        $("#filtro_uf").val((meta && meta.uf_padrao) || "");
        recarregar();
        $("#filtro_texto").trigger("focus");
    });
    $("#btnExcluirSelecionados").on("click", async () => {
        const ids = selecionados();
        if (!ids.length) return;
        const r = registros.get(String(ids[0])) || {};
        const desc = ids.length === 1 ? `a localidade ${r.nome ? `${r.nome}/${r.uf}` : ids[0]}` : `as ${ids.length} localidades selecionadas`;
        if (await excluir(ids, desc)) aposAcao();
    });
    $("#btnConferirIbge").on("click", function () {
        if ($(this).is("[data-sem-permissao]")) return; // o template mostra o aviso de permissão
        abrirConferencia(aposAcao);
    });
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const [coluna, direcao] = tabela.order()[0] || [1, "asc"];
        const f = lerFiltros();
        const extras = f.avancado ? { avancado_texto: filtroAvancado.descricao() } : {};
        const params = new URLSearchParams({ ...f, ...extras, ordem: ordenacao[coluna] || "nome", direcao });
        abrirExportacao({ url: `${window.base_url || ""}/general/localities/exportar/${formato}?${params}`, formato, tabela, titulo: "Localidades" });
    });
    $("#filtro_texto").trigger("focus");
});

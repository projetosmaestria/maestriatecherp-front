import { criarListagem, registros } from "./utils/listagem.js";
import { criarPrevia } from "./utils/detalhe.js";
import { ligarAcoes, excluir } from "./utils/acoes.js";
import { api_get } from "../../helpers/api/get.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { ligarPreviaGrid } from "../../helpers/painel_detalhe.js";
import { comTipo, ehServico, rota, telaGrid, tituloTela } from "./utils/tipo.js";

/*
 * Venda e Faturamento > Cadastros > Padronizados (TForm_Padronizados do desktop): busca por descrição, identificação ou
 * códigos, inativos opcionais (em laranja, como no desktop), filtro avançado, colunas, prévia, exclusão em lote e exportação.
 */

const CHAVE_FILTROS = `${telaGrid()}_filtros`;
const CHAVE_AVANCADO = `${telaGrid()}_filtro_avancado`;
let filtroAvancado = null;

const lerFiltrosRapidos = () => comTipo({ texto: $("#filtro_texto").val().trim(), mostrar_inativos: $("#mostrar_inativos").is(":checked") ? "1" : "" });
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

function mostrarResumo(total, resumo) {
    $("#resumo_filtros").text(`${total.toLocaleString("pt-BR")} padronizado${total === 1 ? "" : "s"}`);
    $("#qtd_inativos").text(resumo && resumo.inativos ? `(${resumo.inativos.toLocaleString("pt-BR")})` : "");
}

$(async function () {
    const salvo = lerSalvo(CHAVE_FILTROS) || {};
    $("#filtro_texto").val(salvo.texto || "");
    $("#mostrar_inativos").prop("checked", salvo.mostrar_inativos === "1");

    let tabela = null;
    let ordenacao = {};
    const recarregar = () => { guardarFiltros(); if (tabela) tabela.ajax.reload(null, false); };

    filtroAvancado = criarFiltroAvancado({
        tela: telaGrid(), catalogo: `/padronizado_cadastro/filtros${ehServico() ? "?tipo=S" : ""}`, nomeSingular: "padronizado", nomePlural: "padronizados",
        painel: "#painel_filtro_avancado", botao: "#btnFiltroAvancado", menuSalvos: "#menu_filtros_salvos", etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => api_get("/padronizado_cadastro/", { ...lerFiltrosRapidos(), avancado: JSON.stringify(definicao), somente_total: 1 }).then((r) => (r && r.total !== undefined ? Number(r.total) : null)),
        aoAplicar: recarregar,
    });
    const [, colunasGrid] = await Promise.all([filtroAvancado.restaurar(lerSalvo(CHAVE_AVANCADO)), carregarColunasGrid(telaGrid())]);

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
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: telaGrid(), estado: colunasGrid, aoAplicar: montarGrid }));
    $("#grid-lista").on("change", "#datatable-padronizados-lista input[type=checkbox]", () => setTimeout(atualizarSelecionados));

    const previa = criarPrevia();
    ligarPreviaGrid({ painel: previa, container: "#grid-lista", grid: "#datatable-padronizados-lista", tabela: () => tabela, abrir: (c) => { location.href = `${window.base_url || ""}/${rota()}/view/${c}`; } });
    const aposAcao = () => { previa.fechar(); tabela.column(0).checkboxes.deselectAll(); tabela.ajax.reload(null, false); };
    ligarAcoes({ registro: (c) => registros.get(String(c)), aoConcluir: aposAcao });

    let temporizador = null;
    $("#filtro_texto").on("input", () => { clearTimeout(temporizador); temporizador = setTimeout(recarregar, 350); });
    $("#mostrar_inativos").on("change", recarregar);
    $("#btnLimparFiltros").on("click", () => {
        filtroAvancado.limpar();
        $("#filtro_texto").val("");
        $("#mostrar_inativos").prop("checked", false);
        recarregar();
        $("#filtro_texto").trigger("focus");
    });
    $("#btnExcluirSelecionados").on("click", async () => {
        const ids = selecionados();
        if (!ids.length) return;
        const desc = ids.length === 1 ? `o padronizado "${(registros.get(String(ids[0])) || {}).descricao || ids[0]}"` : `os ${ids.length} padronizados selecionados`;
        if (await excluir(ids, desc)) aposAcao();
    });
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const [coluna, direcao] = tabela.order()[0] || [1, "asc"];
        const filtros = lerFiltros();
        const extras = { colunas: colunasGrid.atuais.join(",") };
        if (filtros.avancado) extras.avancado_texto = filtroAvancado.descricao();
        const params = new URLSearchParams({ ...filtros, ...extras, ordem: ordenacao[coluna] || "descricao", direcao });
        abrirExportacao({ url: `${window.base_url || ""}/${rota()}/exportar/${formato}?${params}`, formato, tabela, titulo: tituloTela() });
    });
    $("#filtro_texto").trigger("focus");
});

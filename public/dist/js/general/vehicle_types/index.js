import { criarListagem, registros } from "./utils/listagem.js";
import { criarPrevia } from "./utils/detalhe.js";
import { ligarAcoes, excluir } from "./utils/acoes.js";
import { api_get } from "../../helpers/api/get.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { ligarPreviaGrid } from "../../helpers/painel_detalhe.js";

/*
 * Venda e Faturamento > Cadastros > Tipos de veículo (TfrmTipoVeiculo do desktop): lista por descrição, busca por
 * descrição ou código, situação (ativos/inativos), filtro avançado (valor por km, ativo, uso), colunas, prévia, exclusão em
 * lote e exportação.
 */

const CHAVE_FILTROS = "tipos_veiculo_filtros";
const CHAVE_AVANCADO = "tipos_veiculo_filtro_avancado";
let filtroAvancado = null;

const lerFiltrosRapidos = () => ({ texto: $("#filtro_texto").val().trim(), ativo: $("#filtro_ativo").val() || "" });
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

const mostrarResumo = (total) => $("#resumo_filtros").text(`${total.toLocaleString("pt-BR")} tipo${total === 1 ? "" : "s"}`);

$(async function () {
    const salvo = lerSalvo(CHAVE_FILTROS) || {};
    $("#filtro_texto").val(salvo.texto || "");
    $("#filtro_ativo").val(salvo.ativo || "");

    let tabela = null;
    let ordenacao = {};
    const recarregar = () => { guardarFiltros(); if (tabela) tabela.ajax.reload(null, false); };

    filtroAvancado = criarFiltroAvancado({
        tela: "tipos_veiculo", catalogo: "/tipo_veiculos/filtros", nomeSingular: "tipo", nomePlural: "tipos",
        painel: "#painel_filtro_avancado", botao: "#btnFiltroAvancado", menuSalvos: "#menu_filtros_salvos", etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => api_get("/tipo_veiculos/", { ...lerFiltrosRapidos(), avancado: JSON.stringify(definicao), somente_total: 1 }).then((r) => (r && r.total !== undefined ? Number(r.total) : null)),
        aoAplicar: recarregar,
    });
    const [, colunasGrid, filtros] = await Promise.all([
        filtroAvancado.restaurar(lerSalvo(CHAVE_AVANCADO)), carregarColunasGrid("tipos_veiculo"), api_get("/tipo_veiculos/filtros").catch(() => null),
    ]);
    if (filtros && filtros.valor_km === false) $("#resumo_filtros").attr("title", "Este banco ainda não tem o valor por km (atualize o SAX desktop).");
    if (filtros && filtros.ativo === false) $("#grupo_filtro_ativo").hide();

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
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: "tipos_veiculo", estado: colunasGrid, aoAplicar: montarGrid }));
    $("#grid-lista").on("change", "#datatable-tipos-lista input[type=checkbox]", () => setTimeout(atualizarSelecionados));

    const previa = criarPrevia();
    ligarPreviaGrid({ painel: previa, container: "#grid-lista", grid: "#datatable-tipos-lista", tabela: () => tabela, abrir: (c) => { location.href = `${window.base_url || ""}/general/vehicle_types/view/${c}`; } });
    const aposAcao = () => { previa.fechar(); tabela.column(0).checkboxes.deselectAll(); tabela.ajax.reload(null, false); };
    ligarAcoes({ registro: (c) => registros.get(String(c)), aoConcluir: aposAcao });

    let temporizador = null;
    $("#filtro_texto").on("input", () => { clearTimeout(temporizador); temporizador = setTimeout(recarregar, 350); });
    $("#filtro_ativo").on("change", recarregar);
    $("#btnLimparFiltros").on("click", () => {
        filtroAvancado.limpar();
        $("#filtro_texto").val("");
        $("#filtro_ativo").val("");
        recarregar();
        $("#filtro_texto").trigger("focus");
    });
    $("#btnExcluirSelecionados").on("click", async () => {
        const ids = selecionados();
        if (!ids.length) return;
        const r = registros.get(String(ids[0])) || {};
        const desc = ids.length === 1 ? `o tipo ${ids[0]}${r.descricao ? ` - "${r.descricao}"` : ""}` : `os ${ids.length} tipos selecionados`;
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
        abrirExportacao({ url: `${window.base_url || ""}/general/vehicle_types/exportar/${formato}?${params}`, formato, tabela, titulo: "Tipos de veículo" });
    });
    $("#filtro_texto").trigger("focus");
});

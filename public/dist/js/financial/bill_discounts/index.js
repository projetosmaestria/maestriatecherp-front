import { criarListagem, registros } from "./utils/listagem.js";
import { criarPrevia } from "./utils/detalhe.js";
import { ligarAcoes, excluir } from "./utils/acoes.js";
import { api_get } from "../../helpers/api/get.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { ligarPreviaGrid } from "../../helpers/painel_detalhe.js";

/*
 * Financeiro > Descontos de duplicatas (DescDuplicatas.pas do desktop): situação com a quantidade de cada uma, busca,
 * período do desconto, filtro avançado, colunas, prévia, exclusão em lote e exportação.
 */

const CHAVE_FILTROS = "descontos_duplicatas_filtros";
const CHAVE_AVANCADO = "descontos_duplicatas_filtro_avancado";
const PADRAO = () => ({ situacao: "", texto: "", data_inicial: "", data_final: "" });
let filtroAvancado = null;

const situacaoMarcada = () => String($(".chip-situacao[aria-checked=true]").data("situacao") || "");
const lerFiltrosRapidos = () => ({ situacao: situacaoMarcada(), texto: $("#filtro_texto").val().trim(), data_inicial: $("#filtro_data_inicial").val() || "", data_final: $("#filtro_data_final").val() || "" });
function lerFiltros() {
    const f = lerFiltrosRapidos();
    const avancado = filtroAvancado && filtroAvancado.definicao();
    if (avancado) f.avancado = JSON.stringify(avancado);
    return f;
}
function aplicarFiltros(f) {
    $(".chip-situacao").each((_, b) => $(b).attr("aria-checked", String($(b).data("situacao") || "") === String(f.situacao || "") ? "true" : "false"));
    ["texto", "data_inicial", "data_final"].forEach((c) => $(`#filtro_${c}`).val(f[c] || ""));
}
function guardarFiltros() {
    try {
        sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify(lerFiltrosRapidos()));
        sessionStorage.setItem(CHAVE_AVANCADO, JSON.stringify(filtroAvancado ? filtroAvancado.estado() : null));
    } catch (e) { /* armazenamento indisponível */ }
}
const lerSalvo = (chave) => { try { return JSON.parse(sessionStorage.getItem(chave) || "null"); } catch (e) { return null; } };
function mostrarResumo(total, contagem) {
    $("#resumo_filtros").text(`${total.toLocaleString("pt-BR")} ${total === 1 ? "desconto" : "descontos"}`);
    if (contagem) $(".chip-situacao .qtd").each((_, el) => $(el).text(Number(contagem[$(el).data("qtd")] || 0).toLocaleString("pt-BR")));
}

$(async function () {
    aplicarFiltros(lerSalvo(CHAVE_FILTROS) || PADRAO());
    let tabela = null;
    let ordenacao = {};
    const recarregar = () => { guardarFiltros(); if (tabela) tabela.ajax.reload(null, false); };

    filtroAvancado = criarFiltroAvancado({
        tela: "descontos_duplicatas", catalogo: "/desconto_duplicata/filtros", nomeSingular: "desconto", nomePlural: "descontos",
        painel: "#painel_filtro_avancado", botao: "#btnFiltroAvancado", menuSalvos: "#menu_filtros_salvos", etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => api_get("/desconto_duplicata/", { ...lerFiltrosRapidos(), avancado: JSON.stringify(definicao), somente_total: 1 }).then((r) => (r && r.total !== undefined ? Number(r.total) : null)),
        aoAplicar: recarregar,
    });
    const [, colunasGrid] = await Promise.all([filtroAvancado.restaurar(lerSalvo(CHAVE_AVANCADO)), carregarColunasGrid("descontos_duplicatas")]);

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
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: "descontos_duplicatas", estado: colunasGrid, aoAplicar: montarGrid }));
    $("#grid-lista").on("change", "#datatable-descontos-lista input[type=checkbox]", () => setTimeout(atualizarSelecionados));

    const previa = criarPrevia();
    ligarPreviaGrid({ painel: previa, container: "#grid-lista", grid: "#datatable-descontos-lista", tabela: () => tabela, abrir: (id) => { location.href = `${window.base_url || ""}/financial/bill_discounts/view/${id}`; } });
    const aposAcao = () => {
        const atual = previa.aberto() ? previa.atual() : null;
        tabela.column(0).checkboxes.deselectAll();
        tabela.ajax.reload(null, false);
        if (atual) previa.abrir(atual);
    };
    ligarAcoes({ registro: (id) => registros.get(String(id)), aoConcluir: aposAcao });

    $("#situacoes").on("click", ".chip-situacao", function () {
        $(".chip-situacao").attr("aria-checked", "false");
        $(this).attr("aria-checked", "true");
        recarregar();
    });
    let temporizador = null;
    $("#filtro_texto").on("input", () => { clearTimeout(temporizador); temporizador = setTimeout(recarregar, 350); });
    $("#filtro_data_inicial, #filtro_data_final").on("change", recarregar);
    $("#btnLimparFiltros").on("click", () => { filtroAvancado.limpar(); aplicarFiltros(PADRAO()); recarregar(); $("#filtro_texto").trigger("focus"); });

    $("#btnExcluirSelecionados").on("click", async (e) => {
        e.preventDefault();
        if ($(e.currentTarget).is("[data-sem-permissao]")) return;
        const ids = selecionados();
        const efetuado = ids.some((i) => (registros.get(String(i)) || {}).situacao === "D");
        if (ids.length && (await excluir(ids, ids.length === 1 ? `o desconto ${ids[0]}` : `os ${ids.length} descontos selecionados`, efetuado))) { previa.fechar(); aposAcao(); }
    });

    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const [coluna, direcao] = tabela.order()[0] || [1, "desc"];
        const filtros = lerFiltros();
        const extras = filtros.avancado ? { avancado_texto: filtroAvancado.descricao() } : {};
        const params = new URLSearchParams({ ...filtros, ...extras, colunas: colunasGrid.atuais.join(","), ordem: ordenacao[coluna] || "codigo", direcao });
        abrirExportacao({ url: `${window.base_url || ""}/financial/bill_discounts/exportar/${formato}?${params}`, formato, tabela, titulo: "Descontos de duplicatas" });
    });
    $("#filtro_texto").trigger("focus");
});

import { criarListagem, registros } from "./utils/listagem.js";
import { criarPrevia } from "./utils/detalhe.js";
import { ligarAcoes, excluir, mudarSituacao } from "./utils/acoes.js";
import { api_get } from "../../helpers/api/get.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { ligarPreviaGrid } from "../../helpers/painel_detalhe.js";

/*
 * Venda e Faturamento > Serviços > Cadastro (TForm_Servicos do desktop): só os ativos por padrão, busca, grupo, filtro
 * avançado, colunas, prévia com o uso, inativação e exclusão em lote, consultas (fornecedores e clientes que compraram)
 * e exportação (o Relatório de serviços do desktop, com a opção de agrupar por grupo no PDF).
 */

const CHAVE_FILTROS = "servicos_filtros";
const CHAVE_AVANCADO = "servicos_filtro_avancado";
let filtroAvancado = null;

const lerFiltrosRapidos = () => ({ texto: $("#filtro_texto").val().trim(), grupo: $("#filtro_grupo").val() || "", ativo: $("#filtro_ativo").val() });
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
    const partes = [`${total.toLocaleString("pt-BR")} serviço${total === 1 ? "" : "s"}`];
    const ativo = $("#filtro_ativo").val();
    if (ativo === "S" && resumo && resumo.inativos) partes.push(`${resumo.inativos.toLocaleString("pt-BR")} inativo(s) fora da lista`);
    if ($("#filtro_grupo").val()) partes.push($("#filtro_grupo option:selected").text());
    $("#resumo_filtros").text(partes.join(" · "));
}

async function carregarGrupos() {
    const o = await api_get("/servico_cadastro/opcoes").catch(() => null);
    ((o && o.grupos) || []).forEach((g) => $("#filtro_grupo").append(new Option(g.texto, g.valor)));
    if ($.fn.select2) $("#filtro_grupo").select2({ theme: "bootstrap4", width: "100%", language: "pt-BR" });
}

$(async function () {
    await carregarGrupos();
    const salvo = lerSalvo(CHAVE_FILTROS) || {};
    $("#filtro_texto").val(salvo.texto || "");
    $("#filtro_grupo").val(salvo.grupo || "").trigger("change.select2");
    if ($("#filtro_grupo").val() === null) $("#filtro_grupo").val("").trigger("change.select2");
    $("#filtro_ativo").val(salvo.ativo ?? "S");
    if (window.iniciarSegmentos) window.iniciarSegmentos(document.querySelector("#filtros"));

    let tabela = null;
    let ordenacao = {};
    const recarregar = () => { guardarFiltros(); if (tabela) tabela.ajax.reload(null, false); };

    filtroAvancado = criarFiltroAvancado({
        tela: "servicos", catalogo: "/servico_cadastro/filtros", nomeSingular: "serviço", nomePlural: "serviços",
        painel: "#painel_filtro_avancado", botao: "#btnFiltroAvancado", menuSalvos: "#menu_filtros_salvos", etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => api_get("/servico_cadastro/", { ...lerFiltrosRapidos(), avancado: JSON.stringify(definicao), somente_total: 1 }).then((r) => (r && r.total !== undefined ? Number(r.total) : null)),
        aoAplicar: recarregar,
    });
    const [, colunasGrid] = await Promise.all([filtroAvancado.restaurar(lerSalvo(CHAVE_AVANCADO)), carregarColunasGrid("servicos")]);

    const selecionados = () => (tabela ? tabela.column(0).checkboxes.selected().toArray() : []);
    const atualizarSelecionados = () => {
        const n = selecionados().length;
        $("#btnExcluirSelecionados").prop("disabled", n === 0 || $("#btnExcluirSelecionados").is("[data-sem-permissao]")).find("span").text(n ? `Excluir (${n})` : "Excluir selecionados");
        $("#btnInativarSelecionados").prop("disabled", n === 0 || $("#btnInativarSelecionados").is("[data-sem-permissao]")).find("span").text(n ? `Inativar (${n})` : "Inativar selecionados");
    };
    const montarGrid = () => {
        if (tabela) tabela.destroy();
        ({ tabela, ordenacao } = criarListagem({ getFiltros: lerFiltros, aoCarregar: mostrarResumo, colunas: colunasEscolhidas(colunasGrid) }));
        tabela.on("select deselect draw", atualizarSelecionados);
    };
    montarGrid();
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: "servicos", estado: colunasGrid, aoAplicar: montarGrid }));
    $("#grid-lista").on("change", "#datatable-servicos-lista input[type=checkbox]", () => setTimeout(atualizarSelecionados));

    const previa = criarPrevia();
    ligarPreviaGrid({ painel: previa, container: "#grid-lista", grid: "#datatable-servicos-lista", tabela: () => tabela, abrir: (c) => { location.href = `${window.base_url || ""}/general/services/view/${c}`; } });
    const aposAcao = () => { previa.fechar(); tabela.column(0).checkboxes.deselectAll(); tabela.ajax.reload(null, false); };
    ligarAcoes({ registro: (c) => registros.get(String(c)), aoConcluir: aposAcao });

    let temporizador = null;
    $("#filtro_ativo, #filtro_grupo").on("change", recarregar);
    $("#filtro_texto").on("input", () => { clearTimeout(temporizador); temporizador = setTimeout(recarregar, 350); });
    $("#btnLimparFiltros").on("click", () => {
        filtroAvancado.limpar();
        $("#filtro_texto").val("");
        $("#filtro_grupo").val("").trigger("change.select2");
        $("#filtro_ativo").val("S").trigger("change");
        recarregar();
        $("#filtro_texto").trigger("focus");
    });
    const descricaoSelecao = (ids) => {
        const r = registros.get(String(ids[0])) || {};
        return ids.length === 1 ? `o serviço ${ids[0]}${r.descricao ? ` - "${r.descricao}"` : ""}` : `os ${ids.length} serviços selecionados`;
    };
    $("#btnInativarSelecionados").on("click", async () => {
        const ids = selecionados();
        if (ids.length && await mudarSituacao(ids, descricaoSelecao(ids), "N")) aposAcao();
    });
    $("#btnExcluirSelecionados").on("click", async () => {
        const ids = selecionados();
        if (ids.length && await excluir(ids, descricaoSelecao(ids))) aposAcao();
    });
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const [coluna, direcao] = tabela.order()[0] || [1, "asc"];
        const f = lerFiltros();
        const extras = {};
        if (f.avancado) extras.avancado_texto = filtroAvancado.descricao();
        if (f.grupo) extras.grupo_texto = $("#filtro_grupo option:selected").text();
        if ($(this).data("agrupar")) extras.agrupar = "1";
        const params = new URLSearchParams({ ...f, ...extras, ordem: ordenacao[coluna] || "descricao", direcao });
        abrirExportacao({ url: `${window.base_url || ""}/general/services/exportar/${formato}?${params}`, formato, tabela, titulo: "Serviços" });
    });
    $("#filtro_texto").trigger("focus");
});

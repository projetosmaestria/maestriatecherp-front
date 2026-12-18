import { criarListagem, registros } from "./utils/listagem.js";
import { criarPrevia } from "./utils/detalhe.js";
import { ligarAcoes, excluir, mudarSituacao } from "./utils/acoes.js";
import { abrirClassificacoes } from "./utils/classificacoes.js";
import { abrirImportacao } from "./utils/importar.js";
import { abrirFilaDespesas } from "./utils/despesas.js";
import { api_requisicao } from "../../helpers/api/requisicao.js";
import { api_get } from "../../helpers/api/get.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { ligarPreviaGrid } from "../../helpers/painel_detalhe.js";
import { escapar, base } from "../../helpers/acoes_registro.js";
import { iniciarFiltroProjeto, codigosProjeto, projetosEscolhidos, marcarProjetos, textoProjetos } from "./utils/projetos.js";

/*
 * PPCP > Retrabalhos: busca, situação (seletor segmentado e indicadores clicáveis), classificação, dealer, projeto e
 * período da ocorrência, mais o filtro avançado, as colunas, a prévia, o menu Mais ações, a mudança de situação e a exclusão dos
 * marcados, a exportação (dos filtrados ou dos marcados), o cadastro de classificações, a importação da planilha e a
 * fila "Despesas a aprovar" (aprovar gera o título a pagar).
 */

const CHAVE_FILTROS = "retrabalhos_filtros";
const CHAVE_AVANCADO = "retrabalhos_filtro_avancado";
const CAMPOS = ["situacao", "classificacao", "dealer", "data_inicio", "data_fim"];
const PADRAO = () => ({ busca: "", situacao: "", classificacao: "", dealer: "", projetos: [], data_inicio: "", data_fim: "" });
let filtroAvancado = null;

function lerFiltrosRapidos() {
    const f = { busca: $("#filtro_busca").val().trim() };
    CAMPOS.forEach((c) => { f[c] = $(`#filtro_${c}`).val() || ""; });
    f.projeto = codigosProjeto();
    return f;
}

function lerFiltros() {
    const filtros = lerFiltrosRapidos();
    const avancado = filtroAvancado && filtroAvancado.definicao();
    if (avancado) filtros.avancado = JSON.stringify(avancado);
    return filtros;
}

function aplicarFiltros(f) {
    $("#filtro_busca").val(f.busca || "");
    CAMPOS.forEach((c) => {
        $(`#filtro_${c}`).val(f[c] || "");
        if ($(`#filtro_${c}`).val() === null) $(`#filtro_${c}`).val("");
    });
    marcarProjetos(f.projetos);
}

function guardarFiltros() {
    try {
        const f = lerFiltrosRapidos();
        delete f.projeto;
        sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify({ ...f, projetos: projetosEscolhidos() }));
        sessionStorage.setItem(CHAVE_AVANCADO, JSON.stringify(filtroAvancado ? filtroAvancado.estado() : null));
    } catch (e) { /* armazenamento indisponível */ }
}
function lerSalvo(chave) {
    try { return JSON.parse(sessionStorage.getItem(chave) || "null"); } catch (e) { return null; }
}

async function carregarListas() {
    const r = await api_get("/retrabalho_classificacao").catch(() => null);
    $("#filtro_classificacao option:gt(1)").remove();
    ((r && r.data) || []).forEach((k) => $("#filtro_classificacao").append(`<option value="${k.codigo}">${escapar(k.nome)}${k.ativo === "N" ? " (inativa)" : ""}</option>`));
}

$(async function () {
    // Dealers (redes/grupos) e classificações para os filtros, do catálogo do filtro avançado
    const catalogo = await api_get("/retrabalho/filtros").catch(() => null);
    ((catalogo && catalogo.opcoes && catalogo.opcoes.dealer) || []).forEach((d) => $("#filtro_dealer").append(`<option value="${d.valor}">${escapar(d.texto)}</option>`));
    ((catalogo && catalogo.opcoes && catalogo.opcoes.classificacao) || []).forEach((k) => $("#filtro_classificacao").append(`<option value="${k.valor}">${escapar(k.texto)}</option>`));
    let recarregarProjeto = () => {};
    iniciarFiltroProjeto(() => recarregarProjeto());
    aplicarFiltros(lerSalvo(CHAVE_FILTROS) || PADRAO());

    let tabela = null;
    let campoOrdem = () => "codigo";
    const recarregar = () => {
        guardarFiltros();
        if (tabela) tabela.ajax.reload(null, false);
    };

    filtroAvancado = criarFiltroAvancado({
        tela: "retrabalhos",
        catalogo: "/retrabalho/filtros",
        nomeSingular: "retrabalho",
        nomePlural: "retrabalhos",
        painel: "#painel_filtro_avancado",
        botao: "#btnFiltroAvancado",
        menuSalvos: "#menu_filtros_salvos",
        etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => api_get("/retrabalho", { ...lerFiltrosRapidos(), avancado: JSON.stringify(definicao), somente_total: 1 })
            .then((r) => (r && r.total !== undefined ? Number(r.total) : null)),
        aoAplicar: recarregar,
    });
    const [, colunasGrid] = await Promise.all([filtroAvancado.restaurar(lerSalvo(CHAVE_AVANCADO)), carregarColunasGrid("retrabalhos")]);

    const selecionados = () => (tabela ? tabela.column(0).checkboxes.selected().toArray() : []);
    const atualizarSelecionados = () => {
        const qtd = selecionados().length;
        $("#btnExcluirSelecionados").toggleClass("d-none", qtd === 0).find("span").text(`Excluir (${qtd})`);
        $("#grupoSituacaoLote").toggleClass("d-none", qtd === 0).find("#btnSituacaoLote span").text(`Situação (${qtd})`);
        $(".qtd-selecionados").text(qtd ? `(${qtd})` : "");
    };

    // Indicadores por situação: os totais com os demais filtros (sem o de situação), para cada um mostrar o seu número
    let pedidoIndicadores = 0;
    const atualizarIndicadores = (total) => {
        const situacao = $("#filtro_situacao").val() || "";
        $("#indicadores .rt-indicador").each(function () { $(this).toggleClass("ativo", situacao === $(this).data("situacao")); });
        const meu = ++pedidoIndicadores;
        const filtros = lerFiltros();
        delete filtros.situacao;
        api_get("/retrabalho", { ...filtros, somente_total: 1 }).then((r) => {
            if (meu !== pedidoIndicadores || !r || !r.indicadores) return;
            Object.entries(r.indicadores).forEach(([s, q]) => $(`[data-qtd="${s}"]`).text(Number(q).toLocaleString("pt-BR")));
        }).catch(() => {});
        const partes = [`${total.toLocaleString("pt-BR")} ${total === 1 ? "retrabalho" : "retrabalhos"}`];
        $("#resumo_filtros").text(partes.join(" · "));
    };

    const montarGrid = () => {
        if (tabela) tabela.destroy();
        ({ tabela, campoOrdem } = criarListagem({ getFiltros: lerFiltros, aoCarregar: atualizarIndicadores, colunas: colunasEscolhidas(colunasGrid) }));
        tabela.on("select deselect draw", atualizarSelecionados);
    };
    montarGrid();
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: "retrabalhos", estado: colunasGrid, aoAplicar: montarGrid }));
    $("#grid-lista").on("change", "#datatable-retrabalhos-lista input[type=checkbox]", () => setTimeout(atualizarSelecionados));

    const previa = criarPrevia();
    const abrir = (codigo) => { location.href = `${base()}/ppcp/reworks/view/${codigo}`; };
    ligarPreviaGrid({ painel: previa, container: "#grid-lista", grid: "#datatable-retrabalhos-lista", tabela: () => tabela, abrir });
    const aposAcao = () => {
        const aberto = previa.atual();
        tabela.column(0).checkboxes.deselectAll();
        tabela.ajax.reload(() => { if (aberto && registros.has(String(aberto))) previa.abrir(aberto); else previa.fechar(); }, false);
    };
    ligarAcoes({
        aoConcluir: (r) => { if (r && r.excluido) previa.fechar(); if (r && r.despesa) contarDespesas(); aposAcao(); },
        registro: (codigo) => registros.get(String(codigo)),
        mesmoPedido: (r) => {
            filtroAvancado.limpar();
            aplicarFiltros({ ...PADRAO(), busca: r.pedido_numero || String(r.pedido) });
            recarregar();
        },
    });

    let temporizador = null;
    $("#filtro_busca").on("input", () => {
        clearTimeout(temporizador);
        temporizador = setTimeout(recarregar, 350);
    });
    $("#filtro_situacao, #filtro_classificacao, #filtro_dealer, #filtro_data_inicio, #filtro_data_fim").on("change", recarregar);
    recarregarProjeto = recarregar;
    $("#indicadores").on("click", ".rt-indicador", function () {
        const s = String($(this).data("situacao"));
        $("#filtro_situacao").val($("#filtro_situacao").val() === s ? "" : s).trigger("change");
    });

    $("#btnLimparFiltros").on("click", () => {
        filtroAvancado.limpar();
        aplicarFiltros(PADRAO());
        recarregar();
        $("#filtro_busca").trigger("focus");
    });

    $("#btnExcluirSelecionados").on("click", async (e) => {
        e.preventDefault();
        if ($(e.currentTarget).is("[data-sem-permissao]")) return;
        const ids = selecionados();
        const descricao = ids.length === 1 ? `o retrabalho ${ids[0]}` : `os ${ids.length} retrabalhos selecionados`;
        if (ids.length && (await excluir(ids, descricao))) { previa.fechar(); aposAcao(); }
    });
    $(document).on("click", "[data-situacao-lote]", async function (e) {
        e.preventDefault();
        const ids = selecionados();
        if (ids.length && (await mudarSituacao(ids, String($(this).data("situacao-lote"))))) aposAcao();
    });

    // Despesas aguardando aprovação: quantidade no botão e a fila com aprovar/recusar em lote
    const contarDespesas = async () => {
        const r = await api_requisicao("GET", "/retrabalho/despesas?situacao=P&limit=1");
        const total = r.ok && r.dados ? Number(r.dados.total) || 0 : 0;
        $("#qtd_despesas_aprovar").text(total.toLocaleString("pt-BR")).toggleClass("d-none", !total);
    };
    contarDespesas();
    $("#btnDespesasAprovar").on("click", () => abrirFilaDespesas({ aoMudar: () => { contarDespesas(); aposAcao(); } }));

    $("#btnClassificacoes").on("click", (e) => {
        e.preventDefault();
        abrirClassificacoes({ aoMudar: async () => { await carregarListas(); recarregar(); } });
    });
    $("#btnImportar").on("click", (e) => {
        e.preventDefault();
        if ($(e.currentTarget).is("[data-sem-permissao]")) return;
        abrirImportacao({ aoConcluir: recarregar });
    });

    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const ids = selecionados();
        const filtros = ids.length ? { ids: ids.join(",") } : lerFiltros();
        const extras = {
            classificacao_texto: filtros.classificacao ? $("#filtro_classificacao option:selected").text() : "",
            dealer_texto: filtros.dealer ? $("#filtro_dealer option:selected").text() : "",
            projeto_texto: filtros.projeto ? textoProjetos() : "",
        };
        if (filtros.avancado) extras.avancado_texto = filtroAvancado.descricao();
        const [coluna, direcao] = tabela.order()[0] || [1, "desc"];
        const params = new URLSearchParams({ ...filtros, ...extras, colunas: colunasGrid.atuais.join(","), ordem: campoOrdem(coluna), direcao });
        abrirExportacao({ url: `${base()}/ppcp/reworks/exportar/${formato}?${params}`, formato, tabela, total: ids.length || null, titulo: "Retrabalhos" });
    });

    $("#filtro_busca").trigger("focus");
});

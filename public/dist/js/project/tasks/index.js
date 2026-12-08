import { criarListagem } from "./utils/listagem.js";
import { carregarResumo, desenharResumo } from "./utils/detalhe.js";
import { ligarMenuTarefa } from "./utils/comum.js";
import { api_get } from "../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { abrirBusca } from "../../helpers/modal_busca.js";
import { criarPainelDetalhe, ligarPreviaGrid } from "../../helpers/painel_detalhe.js";
import { configBuscaProjeto, textoProjeto } from "../../helpers/buscas/financeiro.js";
import { configBuscaColaborador, textoColaborador } from "../../helpers/buscas/colaborador.js";

/*
 * Projetos > Tarefas dos projetos e Minhas tarefas (a mesma tela; data-minhas na .tela). Filtros na barra,
 * filtro avançado, colunas escolhidas, exportação, prévia lateral e "Mais ações" (situação, subtarefa, ordem e
 * atalhos do projeto). Clique na linha abre a prévia; duplo clique ou Enter abre a tarefa.
 */

const MINHAS = Number($(".tela").data("minhas")) === 1;
const TELA = MINHAS ? "minhas_tarefas" : "projeto_tarefas";
const CHAVE_FILTROS = `${TELA}_filtros`;
const CHAVE_AVANCADO = `${TELA}_filtro_avancado`;
const PADRAO = { texto: "", situacao: "abertas", prazo: "", prioridade: "", papel: "", projeto_id: "", projeto_texto: "", responsavel_id: "", responsavel_texto: "" };
const NOMES_SITUACAO = { abertas: "abertas", A: "a fazer", E: "em andamento", I: "impedidas", R: "em revisão", C: "concluídas", X: "canceladas" };
const NOMES_PRAZO = { vencidas: "vencidas", hoje: "vencem hoje", semana: "próximos 7 dias", sem_prazo: "sem prazo" };
const NOMES_PAPEL = { R: "sou o responsável", A: "sou auxiliar", I: "acompanho" };
const NOMES_PRIORIDADE = { 1: "prioridade baixa", 2: "prioridade normal", 3: "prioridade alta", 4: "urgentes" };
let filtroAvancado = null;

function lerFiltrosRapidos() {
    const f = {
        texto: $("#filtro_texto").val().trim(),
        situacao: $("#filtro_situacao").val() ?? "",
        prazo: $("#filtro_prazo").val() ?? "",
        prioridade: $("#filtro_prioridade").val() ?? "",
        projeto_id: $("#filtro_projeto").val() || "",
    };
    if (MINHAS) {
        f.minhas = "1";
        f.papel = $("#filtro_papel").val() ?? "";
    } else {
        f.responsavel_id = $("#filtro_responsavel").val() || "";
    }
    return f;
}

function lerFiltros() {
    const filtros = lerFiltrosRapidos();
    const avancado = filtroAvancado && filtroAvancado.definicao();
    if (avancado) filtros.avancado = JSON.stringify(avancado);
    return filtros;
}

function definirProjeto(codigo, texto) {
    $("#filtro_projeto").val(codigo || "");
    $("#filtro_projeto_texto").val(codigo ? texto : "");
    $("#btnLimparProjeto").toggleClass("d-none", !codigo);
    // "Nova tarefa" já começa no projeto filtrado
    const url = `${window.base_url || ""}/project/tasks/create`;
    $("#btnNovaTarefa[href]").attr("href", codigo ? `${url}?projeto=${codigo}` : url);
}

function definirResponsavel(codigo, texto) {
    $("#filtro_responsavel").val(codigo || "");
    $("#filtro_responsavel_texto").val(codigo ? texto : "");
    $("#btnLimparResponsavel").toggleClass("d-none", !codigo);
}

function aplicarFiltros(f) {
    $("#filtro_texto").val(f.texto || "");
    [["#filtro_situacao", f.situacao ?? "abertas"], ["#filtro_prazo", f.prazo], ["#filtro_prioridade", f.prioridade], ["#filtro_papel", f.papel]].forEach(([id, v]) => {
        $(id).val(v ?? "");
        if ($(id).val() === null) $(id).val($(id).find("option").first().val());
    });
    definirProjeto(f.projeto_id, f.projeto_texto);
    if (!MINHAS) definirResponsavel(f.responsavel_id, f.responsavel_texto);
}

function guardarFiltros() {
    try {
        sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify({
            ...lerFiltrosRapidos(), projeto_texto: $("#filtro_projeto_texto").val(), responsavel_texto: $("#filtro_responsavel_texto").val() || "",
        }));
        sessionStorage.setItem(CHAVE_AVANCADO, JSON.stringify(filtroAvancado ? filtroAvancado.estado() : null));
    } catch (e) { /* armazenamento indisponível */ }
}

const lerAvancadoSalvo = () => { try { return JSON.parse(sessionStorage.getItem(CHAVE_AVANCADO) || "null"); } catch (e) { return null; } };

/** Filtros guardados ao voltar; vindo de um atalho (?projeto=ID), só aquele projeto e todas as situações abertas. */
async function restaurarFiltros() {
    try {
        const salvos = JSON.parse(sessionStorage.getItem(CHAVE_FILTROS) || "null");
        if (salvos) aplicarFiltros({ ...PADRAO, ...salvos });
    } catch (e) { /* armazenamento indisponível */ }
    const pedido = Number(new URLSearchParams(location.search).get("projeto")) || 0;
    if (pedido > 0) {
        try { sessionStorage.removeItem(CHAVE_AVANCADO); } catch (e) { /* armazenamento indisponível */ }
        const p = await api_get("/projeto/" + pedido).catch(() => null);
        aplicarFiltros({ ...PADRAO, projeto_id: pedido, projeto_texto: p && p.id_projeto ? textoProjeto(p) : `Projeto ${pedido}` });
        history.replaceState(null, "", location.pathname);
    }
}

function descreverFiltros(total) {
    const f = lerFiltros();
    const partes = [];
    if (f.projeto_id) partes.push($("#filtro_projeto_texto").val());
    if (f.responsavel_id) partes.push(`responsável: ${$("#filtro_responsavel_texto").val()}`);
    if (MINHAS && f.papel) partes.push(NOMES_PAPEL[f.papel]);
    partes.push(f.situacao ? NOMES_SITUACAO[f.situacao] : "todas as situações");
    if (f.prazo) partes.push(NOMES_PRAZO[f.prazo]);
    if (f.prioridade) partes.push(NOMES_PRIORIDADE[f.prioridade]);
    if (f.texto) partes.push(`"${f.texto}"`);
    if (f.avancado) partes.push("filtro avançado");
    const qtd = total.toLocaleString("pt-BR");
    $("#resumo_filtros").text(`${qtd} ${total === 1 ? "tarefa" : "tarefas"} · ${partes.join(" · ")}`);
}

$(async function () {
    await restaurarFiltros();
    let tabela = null;
    let ordenacao = {};
    let linhas = new Map();
    const recarregar = () => {
        guardarFiltros();
        if (tabela) tabela.ajax.reload(null, false);
    };

    filtroAvancado = criarFiltroAvancado({
        tela: "projeto_tarefas",
        catalogo: "/projeto_tarefa/filtros",
        nomeSingular: "tarefa",
        nomePlural: "tarefas",
        painel: "#painel_filtro_avancado",
        botao: "#btnFiltroAvancado",
        menuSalvos: "#menu_filtros_salvos",
        etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => api_get("/projeto_tarefa/", { ...lerFiltrosRapidos(), avancado: JSON.stringify(definicao), somente_total: 1 })
            .then((r) => (r && r.total !== undefined ? Number(r.total) : null)),
        aoAplicar: recarregar,
    });
    const [, colunasGrid] = await Promise.all([filtroAvancado.restaurar(lerAvancadoSalvo()), carregarColunasGrid("projeto_tarefas")]);

    const atualizarBotaoRemover = () => {
        const qtd = tabela.column(0).checkboxes.selected().count();
        $("#btnAbrirRemover").prop("disabled", qtd === 0).html(`<i class="fas fa-trash-alt mr-1"></i> Remover${qtd ? ` (${qtd})` : " selecionadas"}`);
    };

    const montarGrid = () => {
        if (tabela) tabela.destroy();
        ({ tabela, ordenacao, linhas } = criarListagem({ getFiltros: lerFiltros, aoCarregar: descreverFiltros, colunas: colunasEscolhidas(colunasGrid) }));
        tabela.on("select deselect draw", atualizarBotaoRemover);
    };
    montarGrid();
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: "projeto_tarefas", estado: colunasGrid, aoAplicar: montarGrid }));

    let temporizador = null;
    $("#filtro_texto").on("input", () => {
        clearTimeout(temporizador);
        temporizador = setTimeout(recarregar, 350);
    });
    $("#filtro_situacao, #filtro_prazo, #filtro_prioridade, #filtro_papel").on("change", recarregar);

    $("#btnBuscarProjeto, #filtro_projeto_texto").on("click", () => abrirBusca({
        ...configBuscaProjeto({ titulo: "Projeto das tarefas" }),
        params: {},
        aoSelecionar: (r) => { definirProjeto(r.id_projeto, textoProjeto(r)); recarregar(); },
        aoLimpar: () => { definirProjeto("", ""); recarregar(); },
        temValor: () => !!$("#filtro_projeto").val(),
    }));
    $("#btnLimparProjeto").on("click", () => { definirProjeto("", ""); recarregar(); });

    $("#btnBuscarResponsavel, #filtro_responsavel_texto").on("click", () => abrirBusca({
        ...configBuscaColaborador({ titulo: "Responsável pelas tarefas", params: {} }),
        aoSelecionar: (r) => { definirResponsavel(r.codigo, textoColaborador(r)); recarregar(); },
        aoLimpar: () => { definirResponsavel("", ""); recarregar(); },
        temValor: () => !!$("#filtro_responsavel").val(),
    }));
    $("#btnLimparResponsavel").on("click", () => { definirResponsavel("", ""); recarregar(); });

    $("#btnLimparFiltros").on("click", () => {
        filtroAvancado.limpar();
        aplicarFiltros(PADRAO);
        recarregar();
        $("#filtro_texto").trigger("focus");
    });

    // Prévia: clique na linha abre o painel; duplo clique ou Enter abre a tarefa. A tarefa carregada fica guardada
    // para as ações rápidas da prévia (a versão vai junto na mudança de situação)
    let previaAtual = null;
    const painel = criarPainelDetalhe({
        chave: TELA,
        carregar: (codigo) => carregarResumo(codigo).then((dados) => { previaAtual = dados; return dados; }),
        desenhar: desenharResumo,
    });
    ligarPreviaGrid({
        painel, container: "#grid-lista", grid: "#datatable-tarefas", tabela: () => tabela,
        abrir: (codigo) => { location.href = `${window.base_url || ""}/project/tasks/view/${codigo}`; },
    });
    ligarMenuTarefa({
        buscar: (id) => linhas.get(String(id)) || (previaAtual && String(previaAtual.id) === String(id) ? previaAtual : null),
        aoMudar: () => {
            tabela.ajax.reload(null, false);
            if (painel.aberto()) painel.abrir(painel.atual());
        },
    });

    $("#grid-lista").on("change", "#datatable-tarefas input[type=checkbox]", () => setTimeout(atualizarBotaoRemover));

    $("#btnRemover").on("click", async () => {
        const ids = tabela.column(0).checkboxes.selected().toArray();
        if (!ids.length) return;
        const resultado = await api_requisicao("DELETE", "/projeto_tarefa/" + ids.join(","));
        if (!resultado.ok) {
            avisarErroApi(resultado, "Não foi possível remover");
            return;
        }
        toastr["success"](resultado.mensagem || "Tarefa(s) removida(s).", "Sucesso");
        tabela.column(0).checkboxes.deselectAll();
        if (painel.aberto() && ids.map(String).includes(String(painel.atual()))) painel.fechar();
        tabela.ajax.reload(null, false);
    });

    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const [coluna, direcao] = tabela.order()[0] || [1, "asc"];
        const filtros = lerFiltros();
        const extras = { colunas: colunasGrid.atuais.join(",") };
        if (filtros.avancado) extras.avancado_texto = filtroAvancado.descricao();
        if (filtros.projeto_id) extras.projeto_nome = $("#filtro_projeto_texto").val();
        if (filtros.responsavel_id) extras.responsavel_nome = $("#filtro_responsavel_texto").val();
        const params = new URLSearchParams({ ...filtros, ...extras, ordem: ordenacao[coluna] || "estrutura", direcao });
        const url = `${window.base_url || ""}/project/tasks/exportar/${formato}?${params}`;
        abrirExportacao({ url, formato, tabela, titulo: $(".tela-cabecalho h1").first().text().trim() });
    });

    $("#filtro_texto").trigger("focus");
});

import { criarListagem } from "./utils/listagem.js";
import { criarQuadro } from "./utils/quadro.js";
import { criarCalendario } from "./utils/calendario.js";
import { carregarResumo, desenharResumo } from "./utils/detalhe.js";
import { ligarMenuTarefa, DONOS } from "./utils/comum.js";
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
 * Visões Lista | Quadro | Calendário (etapa 5) com os mesmos filtros: utils/quadro.js e utils/calendario.js; a visão
 * e as opções dela (canceladas, só principais, raias) ficam no sessionStorage com os filtros e o "Limpar" volta
 * para a lista.
 * Minhas tarefas traz também as tarefas do CRM (oportunidades e leads) e as dos títulos (recebimentos e pagamentos), com o filtro "Origem"; Tarefas dos
 * projetos pede só as de projeto (origem=P).
 */

const MINHAS = Number($(".tela").data("minhas")) === 1;
const TELA = MINHAS ? "minhas_tarefas" : "projeto_tarefas";
const CHAVE_FILTROS = `${TELA}_filtros`;
const CHAVE_AVANCADO = `${TELA}_filtro_avancado`;
const PADRAO = {
    texto: "", situacao: "abertas", prazo: "", prioridade: "", papel: "", origem: "", projeto_id: "", projeto_texto: "", responsavel_id: "", responsavel_texto: "",
    visao: "lista", canceladas: false, principais: false, raias: "",
};
const VISOES = ["lista", "quadro", "calendario"];
const NOMES_SITUACAO = { abertas: "abertas", A: "a fazer", E: "em andamento", I: "impedidas", R: "em revisão", C: "concluídas", X: "canceladas" };
const NOMES_PRAZO = { vencidas: "vencidas", hoje: "vencem hoje", semana: "próximos 7 dias", sem_prazo: "sem prazo" };
const NOMES_PAPEL = { R: "sou o responsável", A: "sou auxiliar", I: "acompanho" };
const NOMES_ORIGEM = { P: "só projetos", ...Object.fromEntries(Object.entries(DONOS).map(([tipo, d]) => [tipo, d.so])) };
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
        f.origem = $("#filtro_origem").val() ?? "";
    } else {
        f.responsavel_id = $("#filtro_responsavel").val() || "";
        f.origem = "P";
    }
    return f;
}

const lerVisao = () => (VISOES.includes($("#filtro_visao").val()) ? $("#filtro_visao").val() : "lista");
const lerOpcoes = () => ({
    canceladas: $("#opcao_canceladas").is(":checked"),
    principais: $("#opcao_principais").is(":checked"),
    raias: $("#opcao_raias").val() || "",
});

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
    [["#filtro_situacao", f.situacao ?? "abertas"], ["#filtro_prazo", f.prazo], ["#filtro_prioridade", f.prioridade], ["#filtro_papel", f.papel], ["#filtro_origem", f.origem]].forEach(([id, v]) => {
        $(id).val(v ?? "");
        if ($(id).val() === null) $(id).val($(id).find("option").first().val());
    });
    definirProjeto(f.projeto_id, f.projeto_texto);
    if (!MINHAS) definirResponsavel(f.responsavel_id, f.responsavel_texto);
    $("#filtro_visao").val(VISOES.includes(f.visao) ? f.visao : "lista");
    $("#opcao_canceladas").prop("checked", !!f.canceladas);
    $("#opcao_principais").prop("checked", !!f.principais);
    $("#opcao_raias").val(["projeto", "responsavel"].includes(f.raias) ? f.raias : "");
}

function guardarFiltros() {
    try {
        sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify({
            ...lerFiltrosRapidos(), projeto_texto: $("#filtro_projeto_texto").val(), responsavel_texto: $("#filtro_responsavel_texto").val() || "",
            visao: lerVisao(), ...lerOpcoes(),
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

/** Resumo: contagem e filtros ativos. mostradas: no calendário, quando o período passa do limite carregado. */
function descreverFiltros(total, mostradas = null) {
    const f = lerFiltros();
    const visao = lerVisao();
    const opcoes = lerOpcoes();
    const partes = [];
    if (f.projeto_id) partes.push($("#filtro_projeto_texto").val());
    if (f.responsavel_id) partes.push(`responsável: ${$("#filtro_responsavel_texto").val()}`);
    if (MINHAS && f.papel) partes.push(NOMES_PAPEL[f.papel]);
    if (MINHAS && f.origem) partes.push(NOMES_ORIGEM[f.origem]);
    if (visao === "quadro") partes.push(opcoes.canceladas ? "todas as situações" : "sem as canceladas", "concluídas dos últimos 30 dias");
    else partes.push(f.situacao ? NOMES_SITUACAO[f.situacao] : "todas as situações");
    if (visao !== "lista" && opcoes.principais) partes.push("só tarefas principais");
    if (f.prazo) partes.push(NOMES_PRAZO[f.prazo]);
    if (f.prioridade) partes.push(NOMES_PRIORIDADE[f.prioridade]);
    if (f.texto) partes.push(`"${f.texto}"`);
    if (f.avancado) partes.push("filtro avançado");
    const qtd = total.toLocaleString("pt-BR");
    const contagem = visao === "calendario"
        ? (mostradas !== null && mostradas < total ? `${mostradas.toLocaleString("pt-BR")} de ${qtd} tarefas com prazo no período (refine os filtros)` : `${qtd} ${total === 1 ? "tarefa" : "tarefas"} com prazo no período`)
        : `${qtd} ${total === 1 ? "tarefa" : "tarefas"}`;
    $("#resumo_filtros").text(`${contagem} · ${partes.join(" · ")}`);
}

$(async function () {
    await restaurarFiltros();
    let tabela = null;
    let ordenacao = {};
    let linhas = new Map();
    let quadro = null;
    let calendario = null;
    const recarregarVisao = () => {
        const visao = lerVisao();
        if (visao === "quadro" && quadro) quadro.recarregar();
        else if (visao === "calendario" && calendario) calendario.recarregar();
        else if (visao === "lista" && tabela) tabela.ajax.reload(null, false);
    };
    const recarregar = () => {
        guardarFiltros();
        recarregarVisao();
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
        linhas = new Map();
        ({ tabela, ordenacao, linhas } = criarListagem({ getFiltros: lerFiltros, aoCarregar: descreverFiltros, colunas: colunasEscolhidas(colunasGrid) }));
        tabela.on("select deselect draw", atualizarBotaoRemover);
    };
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: "projeto_tarefas", estado: colunasGrid, aoAplicar: montarGrid }));

    let temporizador = null;
    $("#filtro_texto").on("input", () => {
        clearTimeout(temporizador);
        temporizador = setTimeout(recarregar, 350);
    });
    $("#filtro_situacao, #filtro_prazo, #filtro_prioridade, #filtro_papel, #filtro_origem").on("change", recarregar);
    $("#opcao_canceladas, #opcao_principais, #opcao_raias").on("change", recarregar);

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
        if (mostrarVisao()) guardarFiltros();
        else recarregar();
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
    // Link do dono na grid (oportunidade, lead ou título): abre o registro, sem abrir a prévia da linha
    $("#grid-lista").on("click", "#datatable-tarefas a[href*='/crm/'], #datatable-tarefas a[href*='/financial/']", (e) => e.stopPropagation());
    ligarMenuTarefa({
        // Primeiro a tarefa da visão aberta (recarregada a cada mudança), depois a da prévia e a da grid
        buscar: (id) => {
            const visao = lerVisao();
            const daVisao = visao === "quadro" ? quadro && quadro.buscar(id) : visao === "calendario" ? calendario && calendario.buscar(id) : linhas.get(String(id));
            return daVisao || (previaAtual && String(previaAtual.id) === String(id) ? previaAtual : null) || linhas.get(String(id)) || null;
        },
        aoMudar: () => {
            recarregarVisao();
            if (painel.aberto()) painel.abrir(painel.atual());
        },
    });

    // ---------------------------------------------------------------- visões Quadro e Calendário
    const abrirTarefa = (codigo) => { location.href = `${window.base_url || ""}/project/tasks/view/${codigo}`; };
    const abrirPrevia = (codigo) => {
        painel.abrir(codigo);
        painel.elemento[0].focus({ preventScroll: true });
    };
    const aoMudarNaVisao = (id) => { if (painel.aberto() && String(painel.atual()) === String(id)) painel.abrir(id); };
    painel.elemento.on("painel:fechado", () => { if (quadro) quadro.destacar(null); });

    /** Mostra a visão escolhida; devolve true quando ela acabou de ser criada (e já está carregando). */
    function mostrarVisao() {
        const visao = lerVisao();
        $("#grid-lista").toggleClass("d-none", visao !== "lista");
        $("#quadro-tarefas").toggleClass("d-none", visao !== "quadro");
        $("#calendario-tarefas").toggleClass("d-none", visao !== "calendario");
        $("#opcoes_visao").toggleClass("d-none", visao === "lista");
        $("#opcoes_visao [data-visoes]").each(function () { $(this).toggleClass("d-none", !String($(this).data("visoes")).split(" ").includes(visao)); });
        $("#btnColunasGrid").toggleClass("d-none", visao !== "lista");
        // No quadro as colunas são as situações: o filtro de situação da barra não vale ali
        $("#filtro_situacao").prop("disabled", visao === "quadro")
            .attr("title", visao === "quadro" ? "No quadro, cada coluna é uma situação (use \"Mostrar canceladas\" para ver as canceladas)" : null);
        if (visao === "lista") {
            if (!tabela) { montarGrid(); return true; }
            tabela.columns.adjust();
            if (tabela.responsive) tabela.responsive.recalc();
            return false;
        }
        if (visao === "quadro") {
            if (painel.aberto() && quadro) quadro.destacar(painel.atual());
            if (quadro) return false;
            quadro = criarQuadro({
                container: "#quadro-tarefas", getFiltros: lerFiltros, getOpcoes: lerOpcoes, aoCarregar: (total) => descreverFiltros(total),
                abrirPrevia, abrirTarefa, aoMudar: aoMudarNaVisao,
            });
            if (painel.aberto()) quadro.destacar(painel.atual());
            quadro.recarregar();
            return true;
        }
        if (calendario) { calendario.ajustar(); return false; }
        calendario = criarCalendario({
            container: "#calendario-tarefas", getFiltros: lerFiltros, getOpcoes: lerOpcoes,
            aoCarregar: (total, mostradas) => descreverFiltros(total, mostradas), abrirPrevia, aoMudar: aoMudarNaVisao,
        });
        calendario.ajustar();
        return true;
    }
    $("#filtro_visao").on("change", () => {
        if (mostrarVisao()) guardarFiltros();
        else recarregar();
    });

    // ↑/↓ da prévia percorrem a grid; no quadro, os cartões; no calendário, nada (capturado antes do atalho da grid)
    document.addEventListener("keydown", (e) => {
        if (lerVisao() === "lista" || !painel.aberto() || (e.key !== "ArrowDown" && e.key !== "ArrowUp")) return;
        if ($(e.target).closest("input, textarea, select, .modal, .swal2-container, .dropdown-menu").length) return;
        e.stopImmediatePropagation();
        if (lerVisao() !== "quadro" || !quadro) return;
        e.preventDefault();
        const ids = quadro.ids();
        const i = ids.indexOf(String(painel.atual()));
        const proximo = ids[e.key === "ArrowDown" ? i + 1 : i - 1];
        if (!proximo) return;
        quadro.destacar(proximo);
        painel.abrir(proximo);
        const el = document.querySelector(`#quadro-tarefas .pq-cartao[data-id="${CSS.escape(proximo)}"]`);
        if (el) el.scrollIntoView({ block: "nearest", inline: "nearest" });
    }, true);

    mostrarVisao();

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
        recarregarVisao();
    });

    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const [coluna, direcao] = (tabela && tabela.order()[0]) || [1, "asc"];
        const filtros = lerFiltros();
        const extras = { colunas: colunasGrid.atuais.join(",") };
        if (filtros.avancado) extras.avancado_texto = filtroAvancado.descricao();
        if (filtros.projeto_id) extras.projeto_nome = $("#filtro_projeto_texto").val();
        if (filtros.responsavel_id) extras.responsavel_nome = $("#filtro_responsavel_texto").val();
        const params = new URLSearchParams({ ...filtros, ...extras, ordem: ordenacao[coluna] || "estrutura", direcao });
        const url = `${window.base_url || ""}/project/tasks/exportar/${formato}?${params}`;
        const titulo = $(".tela-cabecalho h1").first().text().trim();
        if (tabela && lerVisao() === "lista") return abrirExportacao({ url, formato, tabela, titulo });
        // Fora da lista (grid não carregada ou escondida): o total vem da contagem com os mesmos filtros
        api_get("/projeto_tarefa/", { ...filtros, somente_total: 1 })
            .then((r) => abrirExportacao({ url, formato, total: Number(r && r.total) || 0, titulo }))
            .catch(() => abrirExportacao({ url, formato, total: 0, titulo }));
    });

    $("#filtro_texto").trigger("focus");
});

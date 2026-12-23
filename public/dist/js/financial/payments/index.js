import { criarGrade, criarCards, paramsFiltros } from "./utils/listagem.js";
import { criarTotaisGrade } from "../../helpers/totais_grade.js";
import { api_get } from "../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { criarPainelDetalhe, ligarPreviaGrid } from "../../helpers/painel_detalhe.js";
import { carregarResumo, desenharResumo } from "./utils/detalhe.js";
import { ligarAcoesPagar } from "./utils/acoes.js";
import { abrirRateiosDivergentes } from "./utils/rateio_recalculo.js";
import { recursosProntos } from "../baixa/recursos.js";
import { avisarSeNoBanco } from "./utils/banco.js";
import { abrirBaixa } from "../baixa/baixa_titulos.js";
import { ligarAlteracao } from "../../helpers/alteracao_dinamica.js";
import { ligarSituacoesLote, atualizarBotaoSituacoes } from "../titulos_situacoes.js";
import { ligarTarefasLote, atualizarBotaoTarefas, confirmarTarefas, pedeTarefas } from "../titulos_tarefas.js";

const CHAVE_FILTROS = "pagamentos_filtros";
const CHAVE_VISAO = "pagamentos_visao";
const CHAVE_AVANCADO = "pagamentos_filtro_avancado";
const CAMPOS = ["texto", "situacao", "aprovado", "filial", "data_inicial", "data_final", "agrupamento"];
const PADRAO = { situacao: "pendentes", agrupamento: "gerado" };

let visao = "grade";
let tabela = null;
let cards = null;
let ordenacao = {};
let filtroAvancado = null;
let colunasGrid = null;
let totalFiltrado = null;
let alteracao = null;

// Filtros rápidos da barra (sem o avançado)
function lerFiltrosRapidos() {
    const f = {};
    CAMPOS.forEach((c) => (f[c] = String($("#filtro_" + c).val() ?? "").trim()));
    return f;
}

function lerFiltros() {
    const f = lerFiltrosRapidos();
    const avancado = filtroAvancado && filtroAvancado.definicao();
    if (avancado) f.avancado = JSON.stringify(avancado);
    return f;
}

function guardar(chave, valor) {
    try { sessionStorage.setItem(chave, typeof valor === "string" ? valor : JSON.stringify(valor)); } catch (e) { /* armazenamento indisponível */ }
}

function ler(chave) {
    try { return sessionStorage.getItem(chave); } catch (e) { return null; }
}

const dataBr = (d) => (d ? d.split("-").reverse().join("/") : "");

function descreverFiltros(total, lista) {
    totalFiltrado = total;
    const f = lerFiltros();
    const partes = [{ pendentes: "a pagar", pagos: "pagos", perdidos: "perdidos", todos: "a pagar, pagos e perdidos" }[f.situacao] || "a pagar"];
    if (f.aprovado) partes.push(f.aprovado === "S" ? "aprovados" : "aguardando aprovação");
    if (f.filial) partes.push($("#filtro_filial option:selected").text());
    if (f.data_inicial || f.data_final) partes.push("vencimento " + [dataBr(f.data_inicial), dataBr(f.data_final)].filter(Boolean).join(" a "));
    if (f.agrupamento === "originadores") partes.push("só os agrupados");
    else if (f.agrupamento === "todos") partes.push("com os agrupados");
    if (f.texto) partes.push(`"${f.texto}"`);
    if (f.avancado) partes.push("filtro avançado");
    const qtd = total.toLocaleString("pt-BR");
    $("#resumo_filtros").text(`${qtd} ${total === 1 ? "título" : "títulos"} · ${partes.join(" · ")}`);
}

async function carregarEmpresas(selecionada) {
    const resposta = await api_get("/empresa/", { situacao: "A", limit: 100, offset: 0 }).catch(() => null);
    const lista = resposta && Array.isArray(resposta.data) ? resposta.data : [];
    $("#filtro_filial").html('<option value="">Todas</option>' + lista
        .map((e) => `<option value="${e.codigo}">${$("<span>").text(`${e.codigo} - ${e.nome_fantasia || e.razao_social}`).html()}</option>`).join(""));
    $("#filtro_filial").val(selecionada || "");
}

function recarregar() {
    guardar(CHAVE_FILTROS, lerFiltrosRapidos());
    guardar(CHAVE_AVANCADO, filtroAvancado ? filtroAvancado.estado() : null);
    if (visao === "cards") cards.carregar(true);
    else tabela.ajax.reload();
}

function mostrarVisao(nova) {
    visao = nova === "cards" ? "cards" : "grade";
    guardar(CHAVE_VISAO, visao);
    $(".alternar-visao .btn").each(function () {
        const ativo = $(this).data("visao") === visao;
        $(this).toggleClass("active", ativo).attr("aria-pressed", ativo ? "true" : "false");
    });
    $("#visao_grade").toggleClass("d-none", visao !== "grade");
    $("#visao_cards").toggleClass("d-none", visao !== "cards");
    if (visao === "grade") {
        tabela.ajax.reload();
        tabela.columns.adjust().responsive.recalc();
    } else {
        cards.carregar(true);
    }
    atualizarBotaoRemover();
}

// Totais como a barra de status do desktop: registros, total filtrado e quantidade/total/total com acréscimos dos selecionados
const totais = criarTotaisGrade("#totais_grade");

function atualizarBotaoRemover() {
    const ids = visao === "grade" && tabela ? tabela.column(0).checkboxes.selected().toArray() : [];
    const qtd = ids.length;
    totais.desenhar(ids, { selecao: visao === "grade" });
    $("#btnAbrirRemover").prop("disabled", qtd === 0).html(`<i class="fas fa-trash-alt mr-1"></i> Remover${qtd ? ` (${qtd})` : " selecionados"}`);
    $("#btnBaixarSelecionados").prop("disabled", qtd === 0).html(`<i class="fas fa-hand-holding-usd mr-1"></i> Baixar${qtd ? ` (${qtd})` : " selecionados"}`);
    atualizarBotaoSituacoes(qtd);
    atualizarBotaoTarefas(qtd);
    $("#btnAlterarSelecionados").html(`<i class="fas fa-random mr-1"></i> Alterar${qtd ? ` (${qtd})` : ""}`);
    if (alteracao && alteracao.aberto()) alteracao.atualizarAlcance();
}

/** Depois de baixar ou estornar: recarrega a lista (mantém a página) e a prévia aberta. */
function aposBaixa() {
    if (visao === "cards") cards.carregar(true);
    else { tabela.column(0).checkboxes.deselectAll(); tabela.ajax.reload(null, false); }
    if (window._previaPagar && window._previaPagar.aberto()) window._previaPagar.abrir(window._previaPagar.atual());
}

/** Depois de uma ação da alçada: recarrega a página da lista (mantém a seleção e a página) e a prévia aberta. */
function aposAlcada(codigo) {
    if (visao === "cards") cards.carregar(true);
    else tabela.ajax.reload(null, false);
    if (window._previaPagar && window._previaPagar.aberto() && String(window._previaPagar.atual()) === String(codigo)) window._previaPagar.abrir(codigo);
}

// Links das notificações da alçada: ?alcada=aguardando (A e P) | pendentes (P) aplica o filtro; ?codigo=<id> abre a prévia
const FILTROS_ALCADA = {
    aguardando: { nome: "Aguardando a cadeia de alçada", valor: ["A", "P"] },
    pendentes: { nome: "Pendentes na alçada (dúvida)", valor: ["P"] },
};
const ROTULOS_ALCADA = { A: "A aprovar", P: "Pendente (dúvida)" };
const parametrosUrl = new URLSearchParams(location.search);

function filtroAlcadaDoLink() {
    const f = FILTROS_ALCADA[parametrosUrl.get("alcada")];
    if (!f) return null;
    const rotulos = Object.fromEntries(f.valor.map((v) => [v, ROTULOS_ALCADA[v]]));
    return { aplicado: { op: "E", itens: [{ campo: "alcada", operador: "em", valor: f.valor, rotulos }] }, carregado: { nome: f.nome } };
}

async function alterarAprovacao(codigo, aprovar) {
    if (!aprovar) {
        const confirmacao = await Swal.fire({
            icon: "question", title: "Retirar a aprovação?", text: "O título volta a aguardar aprovação para ser pago.",
            showCancelButton: true, confirmButtonText: "Retirar aprovação", cancelButtonText: "Cancelar",
        });
        if (!confirmacao.isConfirmed) return;
    }
    const resultado = await api_requisicao("PUT", `/contas_pagar/${codigo}/aprovacao`, { aprovado: aprovar });
    if (!resultado.ok) {
        avisarErroApi(resultado, "Não foi possível alterar a aprovação");
        return;
    }
    toastr["success"](aprovar ? `Pagamento do título ${codigo} aprovado.` : `Aprovação do título ${codigo} retirada.`);
    // A prévia aberta no mesmo título mostra a aprovação nova
    if (window._previaPagar && String(window._previaPagar.atual()) === String(codigo)) window._previaPagar.abrir(codigo);
    // Com o filtro de aprovação o título sai da lista; sem ele, só o card é atualizado
    if (visao === "cards" && !lerFiltros().aprovado && resultado.dados && resultado.dados.codigo) cards.atualizarCard(resultado.dados);
    else if (visao === "cards") cards.carregar(true);
    else tabela.ajax.reload(null, false);
}

async function copiarPix(texto, $botao) {
    let copiado = false;
    try {
        await navigator.clipboard.writeText(texto);
        copiado = true;
    } catch (e) {
        // Sem HTTPS a API de área de transferência não existe: copia por seleção
        const campo = $("<textarea readonly>").val(texto).css({ position: "fixed", top: 0, left: 0, opacity: 0 }).appendTo("body");
        campo[0].select();
        try { copiado = document.execCommand("copy"); } catch (erro) { copiado = false; }
        campo.remove();
    }
    if (copiado) {
        toastr["success"]("Chave PIX copiada.");
        $botao.html('<i class="fas fa-check mr-1"></i>Copiado').removeClass("btn-outline-primary").addClass("btn-success");
        setTimeout(() => $botao.html('<i class="far fa-copy mr-1"></i>Copiar').removeClass("btn-success").addClass("btn-outline-primary"), 2000);
    } else {
        Swal.fire({ icon: "info", title: "Copie a chave PIX", html: `<code style="font-size:1rem;user-select:all">${$("<span>").text(texto).html()}</code>` });
    }
}

$(async function () {
    let salvos = {};
    try { salvos = JSON.parse(ler(CHAVE_FILTROS) || "null") || {}; } catch (e) { salvos = {}; }
    const filtroLink = filtroAlcadaDoLink();
    // O link da notificação começa dos filtros padrão (a pagar, todas as empresas), só com o filtro da alçada
    if (filtroLink) salvos = {};
    CAMPOS.filter((c) => c !== "filial").forEach((c) => $("#filtro_" + c).val(salvos[c] ?? PADRAO[c] ?? ""));
    // Filtro avançado: condições com qualquer campo do título (inclusive fora da grade), salvas por usuário ou para todos
    filtroAvancado = criarFiltroAvancado({
        tela: "contas_pagar",
        catalogo: "/contas_pagar/filtros",
        nomeSingular: "título",
        nomePlural: "títulos",
        painel: "#painel_filtro_avancado",
        botao: "#btnFiltroAvancado",
        menuSalvos: "#menu_filtros_salvos",
        etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => {
            const f = lerFiltrosRapidos();
            const p = { avancado: JSON.stringify(definicao), somente_total: 1 };
            Object.entries(f).forEach(([k, v]) => { if (v !== "") p[k] = v; });
            if (f.data_inicial || f.data_final) p.tipo_data = "vencimento";
            return api_get("/contas_pagar/", p).then((r) => (r && r.total !== undefined ? Number(r.total) : null));
        },
        aoAplicar: () => { if (tabela) recarregar(); },
    });
    let avancadoSalvo = null;
    try { avancadoSalvo = JSON.parse(ler(CHAVE_AVANCADO) || "null"); } catch (e) { avancadoSalvo = null; }
    if (filtroLink) avancadoSalvo = filtroLink;
    [, , colunasGrid] = await Promise.all([carregarEmpresas(salvos.filial), filtroAvancado.restaurar(avancadoSalvo), carregarColunasGrid("contas_pagar"), recursosProntos()]);

    // Grade com as colunas escolhidas pelo usuário; recriada quando ele muda as colunas
    const montarGrade = () => {
        if (tabela) tabela.destroy();
        ({ tabela, ordenacao } = criarGrade({ getFiltros: lerFiltros, aoCarregar: descreverFiltros, aoResponder: totais.lembrar, colunas: colunasEscolhidas(colunasGrid) }));
        tabela.on("select deselect draw", atualizarBotaoRemover);
    };
    montarGrade();
    cards = criarCards({ getFiltros: lerFiltros, aoCarregar: (total, lista) => { descreverFiltros(total, lista); atualizarBotaoRemover(); }, aoResponder: totais.lembrar });
    mostrarVisao(ler(CHAVE_VISAO) || "grade");
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({
        tela: "contas_pagar", estado: colunasGrid,
        aoAplicar: () => { montarGrade(); if (visao === "grade") tabela.ajax.reload(); },
    }));

    $(".alternar-visao").on("click", ".btn", function () { mostrarVisao($(this).data("visao")); });

    let temporizador = null;
    $("#filtro_texto").on("input", () => {
        clearTimeout(temporizador);
        temporizador = setTimeout(recarregar, 350);
    });
    $("#filtro_situacao, #filtro_aprovado, #filtro_filial, #filtro_data_inicial, #filtro_data_final, #filtro_agrupamento").on("change", recarregar);
    $("#btnLimparFiltros").on("click", () => {
        filtroAvancado.limpar();
        CAMPOS.forEach((c) => $("#filtro_" + c).val(PADRAO[c] ?? ""));
        recarregar();
        $("#filtro_texto").trigger("focus");
    });
    $("#cards_mais").on("click", () => cards.carregar(false));

    // Prévia do título: o clique na linha abre o painel lateral; duplo clique ou Enter abre o título
    ligarAcoesPagar({ aoAlterar: aposBaixa, aoAlterarAlcada: aposAlcada });
    window._previaPagar = criarPainelDetalhe({ chave: "pagamentos", carregar: carregarResumo, desenhar: desenharResumo });
    const previaGrid = ligarPreviaGrid({
        painel: window._previaPagar, container: "#datatable-list-pagamentos", grid: "#datatable-pagamentos-lista", tabela: () => tabela,
        abrir: (codigo) => { location.href = (window.base_url || "") + "/financial/payments/view/" + codigo; },
    });

    const codigoLink = parseInt(parametrosUrl.get("codigo"), 10);
    if (codigoLink > 0) previaGrid.mostrar(String(codigoLink));
    if (filtroLink || codigoLink > 0) {
        // Grava o filtro do link (voltar à tela mantém) e tira os parâmetros da barra de endereço
        guardar(CHAVE_FILTROS, lerFiltrosRapidos());
        guardar(CHAVE_AVANCADO, filtroAvancado.estado());
        try { history.replaceState(null, "", location.pathname); } catch (e) { /* navegador antigo */ }
    }

    $(document).on("click", ".btn-aprovacao[data-codigo]", function () {
        alterarAprovacao($(this).data("codigo"), String($(this).data("aprovar")) === "1");
    });
    $("#lista_cards").on("click", ".btn-copiar-pix", function () { copiarPix(String($(this).data("pix")), $(this)); });

    $("#datatable-list-pagamentos").on("change", "#datatable-pagamentos-lista input[type=checkbox]", () => setTimeout(atualizarBotaoRemover));

    $("#btnRecalcularRateios").on("click", () => abrirRateiosDivergentes({ aoConcluir: aposBaixa }));

    // Baixa dos selecionados (dinheiro; no caixa aberto ou na conta), sem parcial
    $("#btnBaixarSelecionados").on("click", async () => {
        const ids = tabela.column(0).checkboxes.selected().toArray().map(String);
        if (await avisarSeNoBanco(ids)) return;
        abrirBaixa({ tipo: "P", codigos: ids, aoConcluir: aposBaixa });
    });

    // Aceite e perdido dos marcados, tudo ou nada
    ligarSituacoesLote({ tipo: "P", marcados: () => tabela.column(0).checkboxes.selected().toArray().map(String), aoConcluir: aposBaixa });

    // Uma tarefa para cada título marcado
    ligarTarefasLote({ tipo: "G", marcados: () => tabela.column(0).checkboxes.selected().toArray().map(String), aoConcluir: aposBaixa });

    // Exclusão em lote, tudo ou nada: 409 lista os títulos baixados, com lançamento ou gerados por faturamento
    $("#btnAbrirRemover").on("click", async () => {
        const ids = tabela.column(0).checkboxes.selected().toArray();
        if (!ids.length) return;
        if (await avisarSeNoBanco(ids, "excluir")) return;
        const confirmacao = await Swal.fire({
            icon: "warning",
            title: `Remover ${ids.length === 1 ? "o título" : ids.length + " títulos"}?`,
            html: "A remoção é definitiva.<br><small class=\"text-muted\">Títulos pagos, com lançamento em conta ou gerados por faturamento não podem ser removidos; se algum estiver nessa situação, nenhum é removido.</small>",
            showCancelButton: true, confirmButtonText: "Remover", cancelButtonText: "Cancelar", confirmButtonColor: "#d33",
        });
        if (!confirmacao.isConfirmed) return;

        const url = "/contas_pagar/" + ids.join(",");
        let resultado = await api_requisicao("DELETE", url);
        // Títulos com tarefas: elas saem junto, depois de confirmado
        if (pedeTarefas(resultado)) {
            if (!(await confirmarTarefas(resultado))) return;
            resultado = await api_requisicao("DELETE", `${url}?tarefas=1`);
        }
        if (!resultado.ok) {
            if (resultado.status === 409) {
                Swal.fire({ icon: "warning", title: "Nenhum título foi removido", html: resultado.mensagem });
            } else {
                avisarErroApi(resultado, "Não foi possível remover");
            }
            return;
        }
        toastr["success"](ids.length === 1 ? "Título removido." : `${ids.length} títulos removidos.`, "Sucesso");
        tabela.column(0).checkboxes.deselectAll();
        tabela.ajax.reload(null, false);
    });

    // Alteração dinâmica (152.01): marcados na grade ou todos os filtrados; a API confere permissões, alçada, remessa e situação de novo
    alteracao = ligarAlteracao({
        tipo: "P",
        marcados: () => (visao === "grade" && tabela ? tabela.column(0).checkboxes.selected().toArray().map(String) : []),
        filtros: () => paramsFiltros(lerFiltros, {}),
        totalFiltrado: () => totalFiltrado,
        aoGravar: aposBaixa,
    });
    $("#btnAlterarSelecionados").on("click", () => alteracao.abrir());
    if ($(".tela").data("abrir-alteracao") === 1) alteracao.abrir();

    // Exporta todos os títulos com os filtros e a ordem atuais da grade
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const planilha = $(this).data("planilha") || "";
        const [coluna, direcao] = visao === "grade" ? tabela.order()[0] || [0, "asc"] : [0, "asc"];
        const filtros = lerFiltros();
        // Planilha e CSV saem com as colunas e a ordem da grade do usuário; o PDF mantém o layout do relatório
        const extras = { colunas: colunasGrid.atuais.join(",") };
        if (filtros.avancado) extras.avancado_texto = filtroAvancado.descricao();
        // Com rateios ou de cheques: colunas próprias, uma linha por parte ou por cheque
        if (planilha) extras.planilha = planilha;
        const params = new URLSearchParams({ ...filtros, ...extras, ordem: ordenacao[coluna] || "vencimento", direcao });
        const url = `${window.base_url || ""}/financial/payments/exportar/${formato}?${params}`;

        abrirExportacao({ url, formato, tabela, titulo: $(".tela-cabecalho h1").first().text().trim() + ({ rateios: " com rateios", cheques: " com cheques" }[planilha] || "") });
    });

    $("#filtro_texto").trigger("focus");
});

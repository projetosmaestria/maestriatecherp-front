import { criarGrade, criarCards, paramsFiltros } from "./utils/listagem.js";
import { criarTotaisGrade } from "../../helpers/totais_grade.js";
import { api_get } from "../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { criarPainelDetalhe, ligarPreviaGrid } from "../../helpers/painel_detalhe.js";
import { carregarResumo, desenharResumo } from "./utils/detalhe.js";
import { ligarAcoesReceber, lembrado } from "./utils/acoes.js";
import { recursosProntos } from "../baixa/recursos.js";
import { ligarCobrancaLote, atualizarBotaoCobranca } from "./utils/cobranca.js";
import { verMarcados, exportarRgbsys } from "./utils/marcados.js";
import { abrirBaixa } from "../baixa/baixa_titulos.js";
import { ligarAlteracao } from "../../helpers/alteracao_dinamica.js";
import { ligarSituacoesLote, atualizarBotaoSituacoes } from "../titulos_situacoes.js";
import { ligarTarefasLote, atualizarBotaoTarefas, confirmarTarefas, pedeTarefas } from "../titulos_tarefas.js";

/*
 * Financeiro > Contas a receber: listagem no padrão novo (situação em destaque, filtros na tela, filtro avançado,
 * colunas, grade ou cards, prévia, "Mais ações", baixa dos selecionados, remoção tudo ou nada e exportação).
 * Os filtros ficam no sessionStorage (chave "recebimentos_*"; outras telas abrem esta já filtrada com
 * abrirTelaFiltrada({ chave: "recebimentos", rota: "financial/receipts", ... })).
 */

const CHAVE_FILTROS = "recebimentos_filtros";
const CHAVE_VISAO = "recebimentos_visao";
const CHAVE_AVANCADO = "recebimentos_filtro_avancado";
const CAMPOS = ["situacao", "texto", "filial", "tipo_data", "data_inicial", "data_final", "agrupamento"];
const PADRAO = { situacao: "pendentes", tipo_data: "vencimento", agrupamento: "gerado" };

let visao = "grade";
let tabela = null;
// Totais como a barra de status do desktop: registros, total filtrado e quantidade/total/total com acréscimos dos selecionados
const totais = criarTotaisGrade("#totais_grade");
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

function descreverFiltros(total) {
    totalFiltrado = total;
    const f = lerFiltros();
    const partes = [{ pendentes: "a receber", recebidos: "recebidos", todos: "a receber e recebidos" }[f.situacao] || "a receber"];
    if (f.agrupamento === "originadores") partes.push("só os agrupados");
    else if (f.agrupamento === "todos") partes.push("com os agrupados");
    if (f.filial) partes.push($("#filtro_filial option:selected").text());
    if (f.data_inicial || f.data_final) partes.push(`${$("#filtro_tipo_data option:selected").text().toLowerCase()} ${[dataBr(f.data_inicial), dataBr(f.data_final)].filter(Boolean).join(" a ")}`);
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
    atualizarSelecao();
}

/** Botões que agem sobre os selecionados mostram a quantidade; barra de totais dos filtrados e dos selecionados. */
function atualizarSelecao() {
    const ids = visao === "grade" && tabela ? tabela.column(0).checkboxes.selected().toArray().map(String) : [];
    const qtd = ids.length;
    $("#btnAbrirRemover").prop("disabled", qtd === 0).html(`<i class="fas fa-trash-alt mr-1"></i> Remover${qtd ? ` (${qtd})` : " selecionados"}`);
    $("#btnBaixarSelecionados").prop("disabled", qtd === 0).html(`<i class="fas fa-hand-holding-usd mr-1"></i> Baixar${qtd ? ` (${qtd})` : " selecionados"}`);
    $("#btnVerMarcados").prop("disabled", qtd === 0).html(`<i class="fas fa-tasks mr-1"></i> Ver marcados${qtd ? ` (${qtd})` : ""}`);
    atualizarBotaoSituacoes(qtd);
    atualizarBotaoTarefas(qtd);
    atualizarBotaoCobranca(qtd);
    $("#btnAlterarSelecionados").html(`<i class="fas fa-random mr-1"></i> Alterar${qtd ? ` (${qtd})` : ""}`);
    if (alteracao && alteracao.aberto()) alteracao.atualizarAlcance();
    totais.desenhar(ids, { selecao: visao === "grade" });
}

/** Desmarca um título, mesmo que ele esteja em outra página (o plugin guarda os marcados por código). */
function desmarcar(codigo) {
    const linha = tabela.rows((i, d) => String(d.codigo) === String(codigo));
    if (linha.any()) tabela.cells(linha.indexes(), 0).checkboxes.deselect();
    else delete tabela.settings()[0].checkboxes.s.data[0][codigo];
    atualizarSelecao();
}

/** Depois de baixar, estornar ou mudar o título: recarrega a lista (mantém a página) e a prévia aberta. */
function aposAlterar() {
    if (visao === "cards") cards.carregar(true);
    else { tabela.column(0).checkboxes.deselectAll(); tabela.ajax.reload(null, false); }
    if (window._previaReceber && window._previaReceber.aberto()) window._previaReceber.abrir(window._previaReceber.atual());
}

$(async function () {
    let salvos = {};
    try { salvos = JSON.parse(ler(CHAVE_FILTROS) || "null") || {}; } catch (e) { salvos = {}; }
    CAMPOS.filter((c) => c !== "filial").forEach((c) => $("#filtro_" + c).val(salvos[c] ?? PADRAO[c] ?? ""));
    // Filtro avançado: condições com qualquer campo do título (inclusive fora da grade), salvas por usuário ou para todos
    filtroAvancado = criarFiltroAvancado({
        tela: "contas_receber",
        catalogo: "/contas_receber/filtros",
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
            if (p.agrupamento === "todos") delete p.agrupamento;
            return api_get("/contas_receber/", p).then((r) => (r && r.total !== undefined ? Number(r.total) : null));
        },
        aoAplicar: () => { if (tabela) recarregar(); },
    });
    let avancadoSalvo = null;
    try { avancadoSalvo = JSON.parse(ler(CHAVE_AVANCADO) || "null"); } catch (e) { avancadoSalvo = null; }
    [, , colunasGrid] = await Promise.all([carregarEmpresas(salvos.filial), filtroAvancado.restaurar(avancadoSalvo), carregarColunasGrid("contas_receber"), recursosProntos()]);

    // Grade com as colunas escolhidas pelo usuário; recriada quando ele muda as colunas
    const montarGrade = () => {
        if (tabela) tabela.destroy();
        ({ tabela, ordenacao } = criarGrade({ getFiltros: lerFiltros, aoCarregar: (total) => { descreverFiltros(total); atualizarSelecao(); }, aoResponder: totais.lembrar, colunas: colunasEscolhidas(colunasGrid) }));
        tabela.on("select deselect", atualizarSelecao);
    };
    montarGrade();
    cards = criarCards({ getFiltros: lerFiltros, aoCarregar: (total, lista) => { descreverFiltros(total, lista); atualizarSelecao(); }, aoResponder: totais.lembrar });
    mostrarVisao(ler(CHAVE_VISAO) || (window.innerWidth < 576 ? "cards" : "grade"));
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({
        tela: "contas_receber", estado: colunasGrid,
        aoAplicar: () => { montarGrade(); if (visao === "grade") tabela.ajax.reload(); },
    }));

    $(".alternar-visao").on("click", ".btn", function () { mostrarVisao($(this).data("visao")); });

    let temporizador = null;
    $("#filtro_texto").on("input", () => {
        clearTimeout(temporizador);
        temporizador = setTimeout(recarregar, 350);
    });
    $("#filtro_situacao, #filtro_filial, #filtro_tipo_data, #filtro_data_inicial, #filtro_data_final, #filtro_agrupamento").on("change", recarregar);
    $("#btnLimparFiltros").on("click", () => {
        filtroAvancado.limpar();
        CAMPOS.forEach((c) => $("#filtro_" + c).val(PADRAO[c] ?? ""));
        recarregar();
        $("#filtro_texto").trigger("focus");
    });
    $("#cards_mais").on("click", () => cards.carregar(false));

    // Prévia do título: o clique na linha abre o painel lateral; duplo clique ou Enter abre o título
    ligarAcoesReceber({ aoAlterar: aposAlterar });
    window._previaReceber = criarPainelDetalhe({ chave: "recebimentos", carregar: carregarResumo, desenhar: desenharResumo });
    ligarPreviaGrid({
        painel: window._previaReceber, container: "#datatable-list-recebimentos", grid: "#datatable-recebimentos-lista", tabela: () => tabela,
        abrir: (codigo) => { location.href = (window.base_url || "") + "/financial/receipts/view/" + codigo; },
    });

    $("#datatable-list-recebimentos").on("change", "#datatable-recebimentos-lista input[type=checkbox]", () => setTimeout(atualizarSelecao));

    // Baixa dos selecionados (todas as espécies; no caixa aberto ou na conta; parcial só com um título)
    $("#btnBaixarSelecionados").on("click", () => {
        const ids = tabela.column(0).checkboxes.selected().toArray().map(String);
        if (!ids.length) return toastr["info"]("Marque na primeira coluna os títulos a baixar.");
        abrirBaixa({ tipo: "R", codigos: ids, aoConcluir: aposAlterar });
    });

    // Conferência dos marcados (inclusive os de outras páginas) e layout RGBsys
    const marcados = () => tabela.column(0).checkboxes.selected().toArray().map(String);
    $("#btnVerMarcados").on("click", () => verMarcados({
        codigos: marcados(), desmarcar,
        semRelatorio: $(".tela").attr("data-aviso-relatorio") || "", semBaixa: $(".tela").attr("data-aviso-baixar") || "",
        aoBaixar: (ids) => abrirBaixa({ tipo: "R", codigos: ids, aoConcluir: aposAlterar }),
    }));
    $("#btnRgbsys").on("click", (e) => { e.preventDefault(); exportarRgbsys(marcados()); });

    // Cartório, protesto, caução e perdido dos marcados, tudo ou nada
    ligarSituacoesLote({ tipo: "R", marcados: () => tabela.column(0).checkboxes.selected().toArray().map(String), aoConcluir: aposAlterar });

    // Uma tarefa para cada título marcado
    ligarTarefasLote({ tipo: "R", marcados: () => tabela.column(0).checkboxes.selected().toArray().map(String), aoConcluir: aposAlterar });

    // Boleto, envio e duplicata dos marcados
    ligarCobrancaLote({ marcados: () => tabela.column(0).checkboxes.selected().toArray().map(String), titulo: lembrado, aoAlterar: aposAlterar });

    // Exclusão em lote, tudo ou nada: 409 lista os títulos recebidos, agrupados, de faturamento ou com vínculo
    $("#btnAbrirRemover").on("click", async () => {
        const ids = tabela.column(0).checkboxes.selected().toArray();
        if (!ids.length) return;
        const confirmacao = await Swal.fire({
            icon: "warning",
            title: `Remover ${ids.length === 1 ? "o título" : ids.length + " títulos"}?`,
            html: "A remoção é definitiva.<br><small class=\"text-muted\">Títulos recebidos, agrupados, gerados por faturamento ou com outro vínculo não podem ser removidos; se algum estiver nessa situação, nenhum é removido. Para um título recebido, estorne a baixa antes.</small>",
            showCancelButton: true, confirmButtonText: "Remover", cancelButtonText: "Cancelar", confirmButtonColor: "#d33",
        });
        if (!confirmacao.isConfirmed) return;

        const url = "/contas_receber/" + ids.join(",");
        let tarefas = "";
        let resultado = await api_requisicao("DELETE", url);
        // Títulos com tarefas: elas saem junto, depois de confirmado
        if (pedeTarefas(resultado)) {
            if (!(await confirmarTarefas(resultado))) return;
            tarefas = "tarefas=1";
            resultado = await api_requisicao("DELETE", `${url}?${tarefas}`);
        }
        // Boleto registrado no banco: como o desktop, a remoção pede a baixa do boleto ao banco (102.34) depois de confirmada
        if (!resultado.ok && resultado.status === 409 && resultado.dados && resultado.dados.confirmar_boleto) {
            const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
            const boletos = Array.isArray(resultado.dados.boletos) ? resultado.dados.boletos : [];
            const baixar = await Swal.fire({
                icon: "question",
                title: "Baixar os boletos no banco?",
                html: esc(resultado.mensagem)
                    + (boletos.length ? "<ul style=\"text-align:left;margin:.5rem 0 0\">" + boletos.slice(0, 10).map((x) => "<li>" + esc(x.documento || x.codigo) + "</li>").join("") + (boletos.length > 10 ? `<li>e mais ${boletos.length - 10}</li>` : "") + "</ul>" : "")
                    + "<small class=\"text-muted d-block mt-2\">Se o banco não baixar algum boleto, nenhum título é removido.</small>",
                showCancelButton: true, confirmButtonText: "Baixar no banco e remover", cancelButtonText: "Cancelar", confirmButtonColor: "#d33",
            });
            if (!baixar.isConfirmed) return;
            resultado = await api_requisicao("DELETE", `${url}?baixar_boleto=S${tarefas ? `&${tarefas}` : ""}`);
        }
        if (!resultado.ok) {
            if (resultado.status === 409) Swal.fire({ icon: "warning", title: "Nenhum título foi removido", html: String(resultado.mensagem || "").replace(/^Nenhum título foi excluído\.\s*/, "") + '<div class="small text-muted mt-2">Desmarque esses títulos e remova os demais. Para um título recebido, estorne a baixa antes.</div>' });
            else avisarErroApi(resultado, "Não foi possível remover");
            return;
        }
        toastr["success"](ids.length === 1 ? "Título removido." : `${ids.length} títulos removidos.`, "Sucesso");
        tabela.column(0).checkboxes.deselectAll();
        tabela.ajax.reload(null, false);
    });

    // Alteração dinâmica (153.01): marcados na grade ou todos os filtrados; a API confere permissões e situação de novo
    alteracao = ligarAlteracao({
        tipo: "R",
        marcados: () => (visao === "grade" && tabela ? tabela.column(0).checkboxes.selected().toArray().map(String) : []),
        filtros: () => paramsFiltros(lerFiltros, {}),
        totalFiltrado: () => totalFiltrado,
        aoGravar: aposAlterar,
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
        const url = `${window.base_url || ""}/financial/receipts/exportar/${formato}?${params}`;
        abrirExportacao({ url, formato, tabela, titulo: $(".tela-cabecalho h1").first().text().trim() + (planilha ? " com rateios" : "") });
    });

    if (window.innerWidth >= 768) $("#filtro_texto").trigger("focus");
});

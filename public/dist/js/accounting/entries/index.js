import { criarListagem, registros } from "./utils/listagem.js";
import { criarPrevia } from "./utils/detalhe.js";
import { ligarAcoes, conferenciaDosLancamentos } from "./utils/acoes.js";
import { api_get } from "../../helpers/api/get.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { ligarPreviaGrid } from "../../helpers/painel_detalhe.js";
import { abrirBusca } from "../../helpers/modal_busca.js";
import { configBuscaPlanoFinanceiro } from "../../helpers/buscas/financeiro.js";
import { escapar, moeda } from "../../helpers/acoes_registro.js";

/*
 * Contábil > Lançamentos contábeis: a consulta por lançamento (u_consultaMvtoContabil.pas do desktop). Busca por
 * histórico, conta, documento, lote, valor (1.234,56), competência (11/2026) ou data (30/11/2026); filtros de empresa
 * (só as liberadas), situação, origem do lote, período, conta, lote, valor e título a pagar/receber; filtro avançado,
 * colunas escolhidas, prévia com o lote e o título, exportação e relatório de conferência dos lotes dos lançamentos.
 * Os lançamentos são incluídos e excluídos pelo Lote de lançamentos; aqui cada um pode ser alterado (164.03).
 */

const TELA = "lancamentos_contabeis";
const CHAVE_FILTROS = "lancamentos_contabeis_filtros";
const CHAVE_AVANCADO = "lancamentos_contabeis_filtro_avancado";
const SITUACOES = { A: "abertos", E: "encerrados" };
const ORIGENS = { M: "de lotes manuais", P: "do pagar", R: "do receber", I: "da imobiliária" };
let filtroAvancado = null;
let contaEscolhida = null; // { codigo, texto }

const dataBr = (iso) => iso.split("-").reverse().join("/");
const numero = (seletor) => (/^\d{1,10}$/.test($(seletor).val().trim()) ? $(seletor).val().trim() : "");
/** Valor digitado ("1.234,56", "1234,5" ou "1234.56") em texto para a API; "" se não for valor. */
function valor(seletor) {
    const t = $(seletor).val().trim().replace(/^R\$\s*/, "");
    if (!t) return "";
    const n = Number(t.includes(",") ? t.replace(/\./g, "").replace(",", ".") : t);
    return Number.isFinite(n) && n > 0 ? String(Math.round(n * 100) / 100) : "";
}

// Filtros rápidos da barra (sem o avançado)
function lerFiltrosRapidos() {
    const filtros = { texto: $("#filtro_texto").val().trim() };
    if ($("#filtro_filial").val() !== "") filtros.filial = $("#filtro_filial").val();
    if (SITUACOES[$("#filtro_situacao").val()]) filtros.situacao = $("#filtro_situacao").val();
    if (ORIGENS[$("#filtro_origem").val()]) filtros.origem = $("#filtro_origem").val();
    if ($("#filtro_data_inicial").val()) filtros.data_inicial = $("#filtro_data_inicial").val();
    if ($("#filtro_data_final").val()) filtros.data_final = $("#filtro_data_final").val();
    if (contaEscolhida) filtros.conta = String(contaEscolhida.codigo);
    if (numero("#filtro_lote")) filtros.lote = numero("#filtro_lote");
    if (valor("#filtro_valor_inicial")) filtros.valor_inicial = valor("#filtro_valor_inicial");
    if (valor("#filtro_valor_final")) filtros.valor_final = valor("#filtro_valor_final");
    if (numero("#filtro_titulo_pagar")) filtros.titulo_pagar = numero("#filtro_titulo_pagar");
    if (numero("#filtro_titulo_receber")) filtros.titulo_receber = numero("#filtro_titulo_receber");
    return filtros;
}

function lerFiltros() {
    const filtros = lerFiltrosRapidos();
    const avancado = filtroAvancado && filtroAvancado.definicao();
    if (avancado) filtros.avancado = JSON.stringify(avancado);
    return filtros;
}

function guardarFiltros() {
    try {
        const campos = {
            ...lerFiltrosRapidos(),
            conta: contaEscolhida,
            valor_inicial: $("#filtro_valor_inicial").val(),
            valor_final: $("#filtro_valor_final").val(),
        };
        sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify(campos));
        sessionStorage.setItem(CHAVE_AVANCADO, JSON.stringify(filtroAvancado ? filtroAvancado.estado() : null));
    } catch (e) { /* armazenamento indisponível */ }
}

function lerAvancadoSalvo() {
    try { return JSON.parse(sessionStorage.getItem(CHAVE_AVANCADO) || "null"); } catch (e) { return null; }
}

function mostrarConta() {
    $("#filtro_conta").val(contaEscolhida ? contaEscolhida.codigo : "");
    $("#filtro_conta_texto").html(contaEscolhida ? escapar(contaEscolhida.texto) : '<span class="text-muted">Todas</span>')
        .attr("title", contaEscolhida ? contaEscolhida.texto : "Escolher a conta");
}

function restaurarFiltros() {
    try {
        const salvos = JSON.parse(sessionStorage.getItem(CHAVE_FILTROS) || "null");
        if (!salvos) return;
        $("#filtro_texto").val(salvos.texto || "");
        if (salvos.filial !== undefined && $(`#filtro_filial option[value="${salvos.filial}"]`).length) $("#filtro_filial").val(salvos.filial);
        $("#filtro_situacao").val(SITUACOES[salvos.situacao] ? salvos.situacao : "");
        $("#filtro_origem").val(ORIGENS[salvos.origem] ? salvos.origem : "");
        $("#filtro_data_inicial").val(salvos.data_inicial || "");
        $("#filtro_data_final").val(salvos.data_final || "");
        $("#filtro_lote").val(salvos.lote || "");
        $("#filtro_valor_inicial").val(salvos.valor_inicial || "");
        $("#filtro_valor_final").val(salvos.valor_final || "");
        $("#filtro_titulo_pagar").val(salvos.titulo_pagar || "");
        $("#filtro_titulo_receber").val(salvos.titulo_receber || "");
        contaEscolhida = salvos.conta && salvos.conta.codigo ? salvos.conta : null;
    } catch (e) { /* armazenamento indisponível */ }
    mostrarConta();
}

function descreverFiltros(total, soma) {
    const f = lerFiltros();
    const partes = [];
    if (f.texto) partes.push(`"${f.texto}"`);
    if (f.filial !== undefined) partes.push($("#filtro_filial option:selected").text());
    if (f.situacao) partes.push(SITUACOES[f.situacao]);
    if (f.origem) partes.push(ORIGENS[f.origem]);
    if (f.data_inicial || f.data_final) partes.push(`lançados ${f.data_inicial ? `de ${dataBr(f.data_inicial)} ` : ""}${f.data_final ? `até ${dataBr(f.data_final)}` : ""}`.trim());
    if (f.conta) partes.push(`conta ${contaEscolhida.texto}`);
    if (f.lote) partes.push(`lote ${f.lote}`);
    if (f.valor_inicial || f.valor_final) partes.push(`valor ${f.valor_inicial ? `de ${moeda(f.valor_inicial)} ` : ""}${f.valor_final ? `até ${moeda(f.valor_final)}` : ""}`.trim());
    if (f.titulo_pagar) partes.push(`título a pagar ${f.titulo_pagar}`);
    if (f.titulo_receber) partes.push(`título a receber ${f.titulo_receber}`);
    if (f.avancado) partes.push("filtro avançado");
    const qtd = total.toLocaleString("pt-BR");
    const nome = total === 1 ? "lançamento" : "lançamentos";
    const resumo = `${qtd} ${nome}${total ? ` · soma ${moeda(soma)}` : ""}`;
    $("#resumo_filtros").text(partes.length ? `${resumo} · ${partes.join(" · ")}` : resumo);
}

/** Empresas liberadas ao usuário no filtro (e "Sem empresa", para os lotes gravados sem empresa pelo desktop). */
async function carregarEmpresas() {
    const r = await api_get("/contabil_lote/opcoes").catch(() => null);
    const empresas = r && Array.isArray(r.empresas) ? r.empresas : [];
    $("#filtro_filial").append(empresas.map((e) => $("<option>").val(e.valor).text(e.texto)));
    $("#filtro_filial").append($("<option>").val("0").text("Sem empresa"));
}

$(async function () {
    let tabela = null;
    let ordenacao = {};

    // Filtro avançado: condições com qualquer campo do lançamento (inclusive fora da grid), salvas por usuário ou para todos
    filtroAvancado = criarFiltroAvancado({
        tela: TELA,
        catalogo: "/contabil_lancamento/filtros",
        nomeSingular: "lançamento",
        nomePlural: "lançamentos",
        painel: "#painel_filtro_avancado",
        botao: "#btnFiltroAvancado",
        menuSalvos: "#menu_filtros_salvos",
        etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => api_get("/contabil_lancamento/", { ...lerFiltrosRapidos(), avancado: JSON.stringify(definicao), somente_total: 1 })
            .then((r) => (r && r.total !== undefined ? Number(r.total) : null)),
        aoAplicar: () => {
            guardarFiltros();
            if (tabela) tabela.ajax.reload();
        },
    });
    const [, colunasGrid] = await Promise.all([filtroAvancado.restaurar(lerAvancadoSalvo()), carregarColunasGrid(TELA), carregarEmpresas()]);
    restaurarFiltros();

    const selecionados = () => (tabela ? tabela.column(0).checkboxes.selected().toArray() : []);
    const atualizarSelecionados = () => {
        const qtd = selecionados().length;
        $("#btnConferencia").html(`<i class="fas fa-clipboard-check text-primary mr-2"></i>Relatório de conferência (PDF)${qtd ? ` dos lotes dos ${qtd} selecionados` : ""}`);
    };

    // Grid com as colunas escolhidas pelo usuário; recriada quando ele muda as colunas
    const montarGrid = () => {
        if (tabela) tabela.destroy();
        ({ tabela, ordenacao } = criarListagem({ getFiltros: lerFiltros, aoCarregar: descreverFiltros, colunas: colunasEscolhidas(colunasGrid) }));
        tabela.on("select deselect draw", atualizarSelecionados);
    };
    montarGrid();
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: TELA, estado: colunasGrid, aoAplicar: montarGrid }));
    $("#datatable-list-entries").on("change", "#datatable-lancamentos-lista input[type=checkbox]", () => setTimeout(atualizarSelecionados));

    // Prévia: clique na linha abre ao lado; duplo clique, Enter ou "Abrir lançamento" abre o registro
    const previa = criarPrevia();
    ligarPreviaGrid({
        painel: previa, container: "#datatable-list-entries", grid: "#datatable-lancamentos-lista", tabela: () => tabela,
        abrir: (c) => { location.href = `${window.base_url || ""}/accounting/entries/view/${c}`; },
    });

    const recarregar = () => {
        guardarFiltros();
        tabela.ajax.reload();
    };
    // Mais ações da grid e da prévia (o painel fica fora do container da grid)
    ligarAcoes("body", {
        registro: (c) => registros.get(String(c)),
        filtrarLote: (lote) => {
            previa.fechar();
            $("#filtro_lote").val(String(lote));
            recarregar();
        },
    });

    let temporizador = null;
    $("#filtro_texto, #filtro_lote, #filtro_valor_inicial, #filtro_valor_final, #filtro_titulo_pagar, #filtro_titulo_receber").on("input", () => {
        clearTimeout(temporizador);
        temporizador = setTimeout(recarregar, 350);
    });
    $("#filtro_filial, #filtro_situacao, #filtro_origem, #filtro_data_inicial, #filtro_data_final").on("change", recarregar);

    // Conta: a busca do plano financeiro (código contábil e nome), com "Remover seleção"
    $("#filtro_conta_texto, #filtro_conta_buscar").on("click", () => abrirBusca({
        ...configBuscaPlanoFinanceiro({ titulo: "Conta (débito ou crédito)", params: { tipo: "O" } }),
        aoSelecionar: (r) => {
            contaEscolhida = { codigo: Number(r.codigo), texto: [r.cod_contabil, r.nome].filter(Boolean).join(" ") || `Conta ${r.codigo}` };
            mostrarConta();
            recarregar();
        },
        aoLimpar: () => {
            contaEscolhida = null;
            mostrarConta();
            recarregar();
        },
        temValor: () => !!contaEscolhida,
    }));

    $("#btnLimparFiltros").on("click", () => {
        filtroAvancado.limpar();
        $("#filtro_texto, #filtro_data_inicial, #filtro_data_final, #filtro_lote, #filtro_valor_inicial, #filtro_valor_final, #filtro_titulo_pagar, #filtro_titulo_receber").val("");
        $("#filtro_filial, #filtro_origem").val("");
        $("#filtro_situacao").val("");
        contaEscolhida = null;
        mostrarConta();
        recarregar();
        $("#filtro_texto").trigger("focus");
    });

    // Relatório de conferência: os lotes dos lançamentos selecionados ou, sem seleção, os dos filtros (até 200 lotes)
    $("#btnConferencia").on("click", (e) => {
        e.preventDefault();
        conferenciaDosLancamentos({ ids: selecionados(), filtros: lerFiltros() });
    });

    // Exporta todos os lançamentos com os filtros e a ordem atuais da grid
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const [coluna, direcao] = tabela.order()[0] || [1, "desc"];
        const filtros = lerFiltros();
        // Planilha e CSV saem com as colunas e a ordem da grid do usuário; o PDF mantém o layout do relatório
        const extras = { colunas: colunasGrid.atuais.join(",") };
        if (filtros.avancado) extras.avancado_texto = filtroAvancado.descricao();
        if (filtros.filial !== undefined) extras.filial_texto = $("#filtro_filial option:selected").text();
        if (filtros.conta) extras.conta_texto = contaEscolhida.texto;
        const params = new URLSearchParams({ ...filtros, ...extras, ...(ordenacao[coluna] ? { ordem: ordenacao[coluna], direcao } : {}) });
        const url = `${window.base_url || ""}/accounting/entries/exportar/${formato}?${params}`;
        abrirExportacao({ url, formato, tabela, titulo: $(".tela-cabecalho h1").first().text().trim() });
    });

    $("#filtro_texto").trigger("focus");
});

import { criarListagem } from "./utils/listagem.js";
import { ligarAcoes } from "./utils/acoes.js";
import { api_get } from "../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";

/*
 * Contábil > Histórico contábil: listagem (u_consultaHistoricoContabil.pas do desktop). Busca por código, descrição ou
 * código relacional, filtros de uso e de "imprimir a descrição", filtro avançado, colunas escolhidas, exportação,
 * remoção dos selecionados (tudo ou nada: 409 com os que estão em uso) e o menu Mais ações.
 */

const TELA = "historicos_contabeis";
const CHAVE_FILTROS = "historicos_contabeis_filtros";
const CHAVE_AVANCADO = "historicos_contabeis_filtro_avancado";
const SIM_NAO = { S: true, N: true };
let filtroAvancado = null;

// Filtros rápidos da barra (sem o avançado)
function lerFiltrosRapidos() {
    const filtros = { texto: $("#filtro_texto").val().trim() };
    if (SIM_NAO[$("#filtro_em_uso").val()]) filtros.em_uso = $("#filtro_em_uso").val();
    if (SIM_NAO[$("#filtro_imprimir").val()]) filtros.imprimir_descricao = $("#filtro_imprimir").val();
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
        sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify(lerFiltrosRapidos()));
        sessionStorage.setItem(CHAVE_AVANCADO, JSON.stringify(filtroAvancado ? filtroAvancado.estado() : null));
    } catch (e) { /* armazenamento indisponível */ }
}

function lerAvancadoSalvo() {
    try { return JSON.parse(sessionStorage.getItem(CHAVE_AVANCADO) || "null"); } catch (e) { return null; }
}

function restaurarFiltros() {
    try {
        const salvos = JSON.parse(sessionStorage.getItem(CHAVE_FILTROS) || "null");
        if (!salvos) return;
        $("#filtro_texto").val(salvos.texto || "");
        $("#filtro_em_uso").val(SIM_NAO[salvos.em_uso] ? salvos.em_uso : "");
        $("#filtro_imprimir").val(SIM_NAO[salvos.imprimir_descricao] ? salvos.imprimir_descricao : "");
    } catch (e) { /* armazenamento indisponível */ }
}

function descreverFiltros(total) {
    const f = lerFiltros();
    const partes = [];
    if (f.texto) partes.push(`"${f.texto}"`);
    if (f.em_uso) partes.push(f.em_uso === "S" ? "em uso" : "sem uso");
    if (f.imprimir_descricao) partes.push(f.imprimir_descricao === "S" ? "imprimem a descrição" : "não imprimem a descrição");
    if (f.avancado) partes.push("filtro avançado");
    const qtd = total.toLocaleString("pt-BR");
    const nome = total === 1 ? "histórico" : "históricos";
    $("#resumo_filtros").text(partes.length ? `${qtd} ${nome} · ${partes.join(" · ")}` : `${qtd} ${nome}`);
}

$(async function () {
    let tabela = null;
    let ordenacao = {};
    let registros = new Map();

    // Filtro avançado: condições com qualquer campo do histórico (inclusive fora da grid), salvas por usuário ou para todos
    filtroAvancado = criarFiltroAvancado({
        tela: TELA,
        catalogo: "/contabil_historico/filtros",
        nomeSingular: "histórico",
        nomePlural: "históricos",
        painel: "#painel_filtro_avancado",
        botao: "#btnFiltroAvancado",
        menuSalvos: "#menu_filtros_salvos",
        etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => api_get("/contabil_historico/", { ...lerFiltrosRapidos(), avancado: JSON.stringify(definicao), somente_total: 1 })
            .then((r) => (r && r.total !== undefined ? Number(r.total) : null)),
        aoAplicar: () => {
            guardarFiltros();
            if (tabela) tabela.ajax.reload();
        },
    });
    const [, colunasGrid] = await Promise.all([filtroAvancado.restaurar(lerAvancadoSalvo()), carregarColunasGrid(TELA)]);
    restaurarFiltros();

    const atualizarBotaoRemover = () => {
        const qtd = tabela.column(0).checkboxes.selected().count();
        $("#btnAbrirRemover").prop("disabled", qtd === 0).html(
            `<i class="fas fa-trash-alt mr-1"></i> Remover${qtd ? ` (${qtd})` : " selecionados"}`
        );
    };

    // Grid com as colunas escolhidas pelo usuário; recriada quando ele muda as colunas
    const montarGrid = () => {
        if (tabela) tabela.destroy();
        ({ tabela, ordenacao, registros } = criarListagem({ getFiltros: lerFiltros, aoCarregar: descreverFiltros, colunas: colunasEscolhidas(colunasGrid) }));
        tabela.on("select deselect draw", atualizarBotaoRemover);
    };
    montarGrid();
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: TELA, estado: colunasGrid, aoAplicar: montarGrid }));

    let temporizador = null;
    $("#filtro_texto").on("input", () => {
        clearTimeout(temporizador);
        temporizador = setTimeout(() => {
            guardarFiltros();
            tabela.ajax.reload();
        }, 350);
    });
    $("#filtro_em_uso, #filtro_imprimir").on("change", () => {
        guardarFiltros();
        tabela.ajax.reload();
    });

    $("#btnLimparFiltros").on("click", () => {
        filtroAvancado.limpar();
        $("#filtro_texto").val("");
        $("#filtro_em_uso, #filtro_imprimir").val("");
        guardarFiltros();
        tabela.ajax.reload();
        $("#filtro_texto").trigger("focus");
    });

    // Clique na linha abre o histórico; caixa de seleção e botões mantêm o próprio comportamento
    $("#datatable-list-histories").on("click", "#datatable-historicos-lista tbody tr", function (e) {
        if ($(e.target).closest("td.dt-checkboxes-cell, a, button, input, .dtr-control, .dropdown-menu").length) return;
        const dados = tabela.row(this).data();
        if (dados) location.href = (window.base_url || "") + "/accounting/histories/view/" + dados[0];
    });

    $("#datatable-list-histories").on("change", "#datatable-historicos-lista input[type=checkbox]", () => setTimeout(atualizarBotaoRemover));

    // Mais ações (lançamentos com o histórico, copiar o código relacional)
    ligarAcoes("#datatable-list-histories", { registro: (numero) => registros.get(numero) });

    $("#btnRemover").on("click", async () => {
        const ids = tabela.column(0).checkboxes.selected().toArray().join(",");
        if (!ids) return;

        // Tudo ou nada: a API devolve o motivo (403 com o caminho da permissão, 409 com os que estão em uso)
        const resultado = await api_requisicao("DELETE", "/contabil_historico/" + ids);
        if (!resultado.ok) {
            avisarErroApi(resultado, "Não foi possível remover");
            return;
        }
        toastr["success"](resultado.dados.message, "Sucesso");
        tabela.column(0).checkboxes.deselectAll();
        tabela.ajax.reload(null, false);
    });

    // Exporta todos os históricos com os filtros e a ordem atuais da grid
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const [coluna, direcao] = tabela.order()[0] || [1, "asc"];
        const filtros = lerFiltros();
        // Planilha e CSV saem com as colunas e a ordem da grid do usuário; o PDF mantém o layout do relatório
        const extras = { colunas: colunasGrid.atuais.join(",") };
        if (filtros.avancado) extras.avancado_texto = filtroAvancado.descricao();
        const params = new URLSearchParams({ ...filtros, ...extras, ordem: ordenacao[coluna] || "descricao", direcao });
        const url = `${window.base_url || ""}/accounting/histories/exportar/${formato}?${params}`;

        abrirExportacao({ url, formato, tabela, titulo: $(".tela-cabecalho h1").first().text().trim() });
    });

    $("#filtro_texto").trigger("focus");
});

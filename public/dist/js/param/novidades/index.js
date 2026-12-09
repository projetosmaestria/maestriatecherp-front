import { criarListagem } from "./utils/listagem.js";
import { api_get } from "../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";

/*
 * Parâmetros e Configurações > Novidades: listagem (busca, situação do período, origem, módulo, filtro avançado,
 * colunas, exportação e remoção em lote tudo ou nada — as novidades da MaestriaTech não podem ser removidas).
 */

const TELA = "novidades";
const CHAVE_FILTROS = `${TELA}_filtros`;
const CHAVE_AVANCADO = `${TELA}_filtro_avancado`;
// Filtros rápidos de lista: id do campo -> valor padrão
const FILTROS = { situacao: "", origem: "", modulo: "" };
let filtroAvancado = null;

function lerFiltrosRapidos() {
    const filtros = { texto: $("#filtro_texto").val().trim() };
    Object.keys(FILTROS).forEach((campo) => (filtros[campo] = $("#filtro_" + campo).val() ?? ""));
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
        Object.entries(FILTROS).forEach(([campo, padrao]) => {
            $("#filtro_" + campo).val(salvos[campo] ?? padrao);
            if ($("#filtro_" + campo).val() === null) $("#filtro_" + campo).val(padrao);
        });
    } catch (e) { /* armazenamento indisponível */ }
}

function descreverFiltros(total) {
    const f = lerFiltros();
    const partes = [];
    const textoSelect = (campo) => $(`#filtro_${campo} option:selected`).text().toLowerCase();
    if (f.situacao) partes.push(textoSelect("situacao"));
    if (f.origem) partes.push(textoSelect("origem"));
    if (f.modulo !== "") partes.push($("#filtro_modulo option:selected").text());
    if (f.texto) partes.push(`"${f.texto}"`);
    if (f.avancado) partes.push("filtro avançado");
    const qtd = total.toLocaleString("pt-BR");
    const nome = total === 1 ? "novidade" : "novidades";
    $("#resumo_filtros").text(partes.length ? `${qtd} ${nome} · ${partes.join(" · ")}` : `${qtd} ${nome}`);
}

$(async function () {
    let tabela = null;
    let ordenacao = {};
    let registros = new Map();
    let modulos = {};
    try { modulos = JSON.parse($(".tela").attr("data-modulos") || "{}"); } catch (e) { modulos = {}; }
    const recarregar = () => {
        guardarFiltros();
        if (tabela) tabela.ajax.reload();
    };

    filtroAvancado = criarFiltroAvancado({
        tela: TELA,
        catalogo: "/novidade/filtros",
        nomeSingular: "novidade",
        nomePlural: "novidades",
        painel: "#painel_filtro_avancado",
        botao: "#btnFiltroAvancado",
        menuSalvos: "#menu_filtros_salvos",
        etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => api_get("/novidade/", { ...lerFiltrosRapidos(), avancado: JSON.stringify(definicao), somente_total: 1 })
            .then((r) => (r && r.total !== undefined ? Number(r.total) : null)),
        // Filtro pronto que olha a situação ou a origem: o filtro rápido correspondente volta a "Todas"
        aoAplicar: (definicao) => {
            const texto = JSON.stringify(definicao || {});
            let mudou = false;
            [["situacao", '"campo":"situacao"'], ["origem", '"campo":"origem"']].forEach(([campo, marca]) => {
                if (texto.includes(marca) && $("#filtro_" + campo).val() !== "") {
                    $("#filtro_" + campo).val("");
                    mudou = true;
                }
            });
            if (mudou) $("#filtro_situacao").trigger("change");
            else recarregar();
        },
    });
    const [, colunasGrid] = await Promise.all([filtroAvancado.restaurar(lerAvancadoSalvo()), carregarColunasGrid(TELA)]);
    restaurarFiltros();

    const atualizarBotaoRemover = () => {
        const qtd = tabela.column(0).checkboxes.selected().count();
        $("#btnAbrirRemover").prop("disabled", qtd === 0).html(
            `<i class="fas fa-trash-alt mr-1"></i> Remover${qtd ? ` (${qtd})` : " selecionadas"}`
        );
    };

    const montarGrid = () => {
        if (tabela) tabela.destroy();
        ({ tabela, ordenacao, registros } = criarListagem({ getFiltros: lerFiltros, aoCarregar: descreverFiltros, colunas: colunasEscolhidas(colunasGrid), modulos }));
        tabela.on("select deselect draw", atualizarBotaoRemover);
    };
    montarGrid();
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: TELA, estado: colunasGrid, aoAplicar: montarGrid }));

    let temporizador = null;
    $("#filtro_texto").on("input", () => {
        clearTimeout(temporizador);
        temporizador = setTimeout(recarregar, 350);
    });
    Object.keys(FILTROS).forEach((campo) => $("#filtro_" + campo).on("change", recarregar));

    $("#btnLimparFiltros").on("click", () => {
        filtroAvancado.limpar();
        $("#filtro_texto").val("");
        Object.entries(FILTROS).forEach(([campo, padrao]) => $("#filtro_" + campo).val(padrao));
        recarregar();
        $("#filtro_texto").trigger("focus");
    });

    // Clique na linha abre o registro; caixa de seleção e botões mantêm o próprio comportamento
    $("#grid-lista").on("click", "#datatable-novidades-lista tbody tr", function (e) {
        if ($(e.target).closest("td.dt-checkboxes-cell, a, button, input, .dtr-control, .dropdown-menu").length) return;
        const dados = tabela.row(this).data();
        if (dados) location.href = (window.base_url || "") + "/param/novidades/view/" + dados[0];
    });
    $("#grid-lista").on("change", "#datatable-novidades-lista input[type=checkbox]", () => setTimeout(atualizarBotaoRemover));

    $("#btnRemover").on("click", async () => {
        const ids = tabela.column(0).checkboxes.selected().toArray();
        if (!ids.length) return;
        // Tudo ou nada: a API recusa (409) se houver novidade da MaestriaTech entre as selecionadas
        const resultado = await api_requisicao("DELETE", "/novidade/" + ids.join(","));
        if (!resultado.ok) {
            avisarErroApi(resultado, "Não foi possível remover");
            return;
        }
        toastr["success"](resultado.dados.message, "Sucesso");
        tabela.column(0).checkboxes.deselectAll();
        tabela.ajax.reload(null, false);
    });

    // Exporta todos os registros com os filtros e a ordem atuais da grid
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const [coluna, direcao] = tabela.order()[0] || [1, "desc"];
        const filtros = lerFiltros();
        const extras = { colunas: colunasGrid.atuais.join(",") };
        if (filtros.avancado) extras.avancado_texto = filtroAvancado.descricao();
        const params = new URLSearchParams({ ...filtros, ...extras, ordem: ordenacao[coluna] || "data_inicio", direcao });
        const url = `${window.base_url || ""}/param/novidades/exportar/${formato}?${params}`;
        abrirExportacao({ url, formato, tabela, titulo: document.querySelector(".tela-cabecalho h1").textContent.trim() });
    });

    $("#filtro_texto").trigger("focus");
});

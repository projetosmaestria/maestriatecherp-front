import { criarListagem } from "./utils/listagem.js";
import { criarPreviaModelo } from "./utils/detalhe.js";
import { ligarAcoesModelo, excluirModelos } from "./utils/acoes.js";
import { exportarConfiguracao, importarConfiguracao, MAX_MODELOS } from "./utils/transferencia.js";
import { api_get } from "../../helpers/api/get.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { ligarPreviaGrid } from "../../helpers/painel_detalhe.js";

/*
 * Parâmetros > Configurações de etiquetas: listagem dos modelos (padrão de Cadastros > Fornecedores) com filtros na
 * tela, filtro avançado, colunas escolhidas, exportação, prévia lateral com a miniatura e "Mais ações". A configuração
 * dos modelos (selecionados ou filtrados) é exportada em .json e importada em outra base (utils/transferencia.js).
 */

const TELA = "modelos_etiqueta";
const CHAVE_FILTROS = "modelos_etiqueta_filtros";
const CHAVE_AVANCADO = "modelos_etiqueta_filtro_avancado";
const PADRAO = { texto: "", origem: "", unidade: "", ativo: "S", sistema: "" };
let filtroAvancado = null;

function lerFiltrosRapidos() {
    return {
        texto: $("#filtro_texto").val().trim(),
        origem: $("#filtro_origem").val(),
        unidade: $("#filtro_unidade").val(),
        ativo: $("#filtro_ativo").val(),
        sistema: $("#filtro_sistema").val(),
    };
}

function lerFiltros() {
    const f = lerFiltrosRapidos();
    const avancado = filtroAvancado && filtroAvancado.definicao();
    if (avancado) f.avancado = JSON.stringify(avancado);
    return f;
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

function aplicarFiltros(f) {
    $("#filtro_texto").val(f.texto || "");
    ["origem", "unidade", "ativo", "sistema"].forEach((c) => $(`#filtro_${c}`).val(f[c] ?? PADRAO[c]));
}

function restaurarFiltros() {
    try {
        const salvos = JSON.parse(sessionStorage.getItem(CHAVE_FILTROS) || "null");
        if (salvos) aplicarFiltros({ ...PADRAO, ...salvos });
    } catch (e) { /* armazenamento indisponível */ }
}

function descreverFiltros(total) {
    const f = lerFiltros();
    const partes = [];
    if (f.texto) partes.push(`"${f.texto}"`);
    if (f.origem) partes.push($("#filtro_origem option:selected").text());
    if (f.unidade) partes.push($("#filtro_unidade option:selected").text().toLowerCase());
    if (f.ativo !== "S") partes.push(f.ativo === "N" ? "inativos" : "ativos e inativos");
    if (f.sistema) partes.push(f.sistema === "S" ? "prontos do sistema" : "criados pela empresa");
    if (f.avancado) partes.push("filtro avançado");
    const qtd = total.toLocaleString("pt-BR");
    $("#resumo_filtros").text(`${qtd} ${total === 1 ? "modelo" : "modelos"}${partes.length ? ` · ${partes.join(" · ")}` : ""}`);
}

$(async function () {
    let tabela = null;
    let ordenacao = {};
    const recarregar = () => {
        guardarFiltros();
        if (tabela) tabela.ajax.reload(null, false);
    };

    filtroAvancado = criarFiltroAvancado({
        tela: TELA,
        catalogo: "/etiquetas/modelos/filtros",
        nomeSingular: "modelo",
        nomePlural: "modelos",
        painel: "#painel_filtro_avancado",
        botao: "#btnFiltroAvancado",
        menuSalvos: "#menu_filtros_salvos",
        etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => api_get("/etiquetas/modelos", { ...lerFiltrosRapidos(), avancado: JSON.stringify(definicao), somente_total: 1 })
            .then((r) => (r && r.total !== undefined ? Number(r.total) : null)),
        aoAplicar: recarregar,
    });
    const [, colunasGrid] = await Promise.all([filtroAvancado.restaurar(lerAvancadoSalvo()), carregarColunasGrid(TELA)]);
    restaurarFiltros();

    const selecionados = () => (tabela ? tabela.column(0).checkboxes.selected().toArray() : []);
    const atualizarBotaoRemover = () => {
        const qtd = selecionados().length;
        $("#btnAbrirRemover").prop("disabled", qtd === 0).html(`<i class="fas fa-trash-alt mr-1"></i> Remover${qtd ? ` (${qtd})` : " selecionados"}`);
        $("#btnExportarConfiguracao span").text(qtd ? `Configuração ${qtd === 1 ? "do modelo selecionado" : `dos ${qtd} selecionados`} (.json)` : "Configuração dos modelos filtrados (.json)");
    };

    const montarGrid = () => {
        if (tabela) tabela.destroy();
        ({ tabela, ordenacao } = criarListagem({ getFiltros: lerFiltros, aoCarregar: descreverFiltros, colunas: colunasEscolhidas(colunasGrid) }));
        tabela.on("select deselect draw", atualizarBotaoRemover);
    };
    montarGrid();
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: TELA, estado: colunasGrid, aoAplicar: montarGrid }));

    // Prévia: clique na linha abre a miniatura; duplo clique, Enter ou "Abrir modelo" abre o modelo
    const painel = criarPreviaModelo();
    const abrir = (id) => (location.href = `${window.base_url || ""}/param/label_models/view/${id}`);
    ligarPreviaGrid({ painel, container: "#datatable-list-label_models", grid: "#datatable-modelos-lista", tabela: () => tabela, abrir });
    ligarAcoesModelo({ aoConcluir: () => { recarregar(); if (painel.aberto()) painel.abrir(painel.atual()); } });

    let temporizador = null;
    $("#filtro_texto").on("input", () => { clearTimeout(temporizador); temporizador = setTimeout(recarregar, 350); });
    $("#filtro_origem, #filtro_unidade, #filtro_ativo, #filtro_sistema").on("change", recarregar);

    $("#btnLimparFiltros").on("click", () => {
        filtroAvancado.limpar();
        aplicarFiltros(PADRAO);
        recarregar();
        $("#filtro_texto").trigger("focus");
    });

    $("#datatable-list-label_models").on("change", "input[type=checkbox]", () => setTimeout(atualizarBotaoRemover));

    // Remover selecionados: tudo ou nada (a API responde 409 com os modelos em uso e não exclui nenhum)
    $("#btnAbrirRemover").on("click", async () => {
        const ids = selecionados();
        if (!ids.length) return;
        if (await excluirModelos(ids, ids.length === 1 ? "o modelo selecionado" : `os ${ids.length} modelos selecionados`)) {
            tabela.column(0).checkboxes.deselectAll();
            recarregar();
        }
    });

    // Configuração para outra base: os selecionados ou, sem seleção, os filtrados (até 50 por arquivo)
    $("#btnExportarConfiguracao").on("click", (e) => {
        e.preventDefault();
        const ids = selecionados();
        if (ids.length) return exportarConfiguracao({ ids });
        const total = tabela.page.info().recordsDisplay;
        if (total > MAX_MODELOS) {
            return Swal.fire({ icon: "info", title: "Muitos modelos", text: `Os filtros trazem ${total} modelos e o arquivo leva até ${MAX_MODELOS}. Marque na grid os modelos a exportar ou refine os filtros.`, confirmButtonColor: "#1e1d3f" });
        }
        exportarConfiguracao({ filtros: lerFiltros() });
    });
    $("#btnImportarConfiguracao").on("click", () => importarConfiguracao({ aoConcluir: recarregar }));

    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        if ($(this).is("[data-sem-permissao]")) return;
        const formato = $(this).data("formato");
        const [coluna, direcao] = tabela.order()[0] || [1, "asc"];
        const filtros = lerFiltros();
        const extras = { colunas: colunasGrid.atuais.join(",") };
        if (filtros.avancado) extras.avancado_texto = filtroAvancado.descricao();
        const params = new URLSearchParams({ ...filtros, ...extras, ordem: ordenacao[coluna] || "nome", direcao });
        abrirExportacao({ url: `${window.base_url || ""}/param/label_models/exportar/${formato}?${params}`, formato, tabela, titulo: "Modelos de etiqueta" });
    });

    $("#filtro_texto").trigger("focus");
});

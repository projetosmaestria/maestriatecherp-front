import { criarListagem } from "./utils/listagem.js";
import { criarPrevia } from "./utils/detalhe.js";
import { ligarAcoes, excluir } from "./utils/acoes.js";
import { api_get } from "../../helpers/api/get.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { ligarPreviaGrid } from "../../helpers/painel_detalhe.js";
import { escapar } from "../../helpers/acoes_registro.js";

/*
 * Financeiro > Cenários (TFRM_ConsultaCenario do desktop): busca, ano, empresa, centro de custo e teto de gastos, mais
 * o filtro avançado, as colunas, a prévia, o menu Mais ações (duplicar, atualizar contas, exportar a previsão,
 * excluir), a exclusão em lote e a exportação.
 */

const CHAVE_FILTROS = "cenarios_filtros";
const CHAVE_AVANCADO = "cenarios_filtro_avancado";
const CAMPOS = ["ano", "filial", "centro", "teto"];
const PADRAO = () => ({ texto: "", ano: "", filial: "", centro: "", teto: "" });
let filtroAvancado = null;

function lerFiltrosRapidos() {
    const f = { texto: $("#filtro_texto").val().trim() };
    CAMPOS.forEach((c) => { f[c] = $(`#filtro_${c}`).val() || ""; });
    if (!/^\d{4}$/.test(f.ano)) f.ano = "";
    return f;
}

function lerFiltros() {
    const filtros = lerFiltrosRapidos();
    const avancado = filtroAvancado && filtroAvancado.definicao();
    if (avancado) filtros.avancado = JSON.stringify(avancado);
    return filtros;
}

function aplicarFiltros(f) {
    $("#filtro_texto").val(f.texto || "");
    CAMPOS.forEach((c) => {
        $(`#filtro_${c}`).val(f[c] || "");
        if ($(`#filtro_${c}`).val() === null) $(`#filtro_${c}`).val("");
    });
}

function guardarFiltros() {
    try {
        sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify(lerFiltrosRapidos()));
        sessionStorage.setItem(CHAVE_AVANCADO, JSON.stringify(filtroAvancado ? filtroAvancado.estado() : null));
    } catch (e) { /* armazenamento indisponível */ }
}
function lerSalvo(chave) {
    try { return JSON.parse(sessionStorage.getItem(chave) || "null"); } catch (e) { return null; }
}

function mostrarResumo(total, resumo) {
    const partes = [`${total.toLocaleString("pt-BR")} ${total === 1 ? "cenário" : "cenários"}`];
    if (resumo && resumo.teto) partes.push(`${Number(resumo.teto).toLocaleString("pt-BR")} de teto de gastos`);
    $("#resumo_filtros").text(partes.join(" · "));
}

$(async function () {
    // Empresas liberadas e centros de custo para os filtros
    await api_get("/cenario/novo").then((r) => {
        ((r && r.empresas) || []).forEach((e) => $("#filtro_filial").append(`<option value="${e.filial}">${String(e.filial).padStart(3, "0")} - ${escapar(e.nome)}</option>`));
        ((r && r.centros) || []).forEach((c) => $("#filtro_centro").append(`<option value="${c.codigo}">${c.codigo} - ${escapar(c.nome)}</option>`));
    }).catch(() => {});
    aplicarFiltros(lerSalvo(CHAVE_FILTROS) || PADRAO());

    let tabela = null;
    let campoOrdem = () => "ano";
    const recarregar = () => {
        guardarFiltros();
        if (tabela) tabela.ajax.reload(null, false);
    };

    filtroAvancado = criarFiltroAvancado({
        tela: "cenarios",
        catalogo: "/cenario/filtros",
        nomeSingular: "cenário",
        nomePlural: "cenários",
        painel: "#painel_filtro_avancado",
        botao: "#btnFiltroAvancado",
        menuSalvos: "#menu_filtros_salvos",
        etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => api_get("/cenario/", { ...lerFiltrosRapidos(), avancado: JSON.stringify(definicao), somente_total: 1 })
            .then((r) => (r && r.total !== undefined ? Number(r.total) : null)),
        aoAplicar: recarregar,
    });
    const [, colunasGrid] = await Promise.all([filtroAvancado.restaurar(lerSalvo(CHAVE_AVANCADO)), carregarColunasGrid("cenarios")]);

    const selecionados = () => (tabela ? tabela.column(0).checkboxes.selected().toArray() : []);
    const atualizarSelecionados = () => {
        const qtd = selecionados().length;
        $("#btnExcluirSelecionados").toggleClass("d-none", qtd === 0).find("span").text(`Excluir (${qtd})`);
    };

    const montarGrid = () => {
        if (tabela) tabela.destroy();
        ({ tabela, campoOrdem } = criarListagem({ getFiltros: lerFiltros, aoCarregar: mostrarResumo, colunas: colunasEscolhidas(colunasGrid) }));
        tabela.on("select deselect draw", atualizarSelecionados);
    };
    montarGrid();
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: "cenarios", estado: colunasGrid, aoAplicar: montarGrid }));
    $("#grid-lista").on("change", "#datatable-cenarios-lista input[type=checkbox]", () => setTimeout(atualizarSelecionados));

    const previa = criarPrevia();
    const abrir = (codigo) => { location.href = `${window.base_url || ""}/financial/scenarios/view/${codigo}`; };
    ligarPreviaGrid({ painel: previa, container: "#grid-lista", grid: "#datatable-cenarios-lista", tabela: () => tabela, abrir });
    const aposAcao = () => { previa.fechar(); tabela.column(0).checkboxes.deselectAll(); tabela.ajax.reload(null, false); };
    ligarAcoes({ aoConcluir: aposAcao });

    let temporizador = null;
    $("#filtro_texto, #filtro_ano").on("input", () => {
        clearTimeout(temporizador);
        temporizador = setTimeout(recarregar, 350);
    });
    $("#filtro_filial, #filtro_centro, #filtro_teto").on("change", recarregar);

    $("#btnLimparFiltros").on("click", () => {
        filtroAvancado.limpar();
        aplicarFiltros(PADRAO());
        recarregar();
        $("#filtro_texto").trigger("focus");
    });

    // Exclusão dos selecionados (tudo ou nada)
    $("#btnExcluirSelecionados").on("click", async (e) => {
        e.preventDefault();
        if ($(e.currentTarget).is("[data-sem-permissao]")) return;
        const ids = selecionados();
        const descricao = ids.length === 1 ? `o cenário ${ids[0]}` : `os ${ids.length} cenários selecionados`;
        if (ids.length && (await excluir(ids, descricao))) aposAcao();
    });

    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const filtros = lerFiltros();
        const extras = {
            empresa_texto: filtros.filial !== "" ? $("#filtro_filial option:selected").text() : "",
            centro_texto: filtros.centro ? $("#filtro_centro option:selected").text() : "",
        };
        if (filtros.avancado) extras.avancado_texto = filtroAvancado.descricao();
        const [coluna, direcao] = tabela.order()[0] || [1, "desc"];
        const params = new URLSearchParams({ ...filtros, ...extras, colunas: colunasGrid.atuais.join(","), ordem: campoOrdem(coluna), direcao });
        abrirExportacao({ url: `${window.base_url || ""}/financial/scenarios/exportar/${formato}?${params}`, formato, tabela, titulo: "Cenários" });
    });

    $("#filtro_texto").trigger("focus");
});

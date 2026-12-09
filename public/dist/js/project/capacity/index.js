import { criarListagem } from "./utils/listagem.js";
import { api_get } from "../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";

/*
 * Projetos > Horas > Capacidade da equipe: filtros (busca, colaboradores ativos, ausentes hoje), filtro avançado,
 * colunas, remoção dos selecionados (voltam à jornada padrão) e exportação. Clique na linha abre o registro;
 * "+ ausência" abre a edição já na seção de ausências.
 */

const TELA = "colaborador_jornada";
const CHAVE_FILTROS = `${TELA}_filtros`;
const CHAVE_AVANCADO = `${TELA}_filtro_avancado`;
const PADRAO = { texto: "", ativos: "1", ausentes: "" };
let filtroAvancado = null;

const lerFiltrosRapidos = () => ({ texto: $("#filtro_texto").val().trim(), ativos: $("#filtro_ativos").val() ?? "", ausentes: $("#filtro_ausentes").val() ?? "" });
function lerFiltros() {
    const f = lerFiltrosRapidos();
    const avancado = filtroAvancado && filtroAvancado.definicao();
    if (avancado) f.avancado = JSON.stringify(avancado);
    return f;
}
function aplicarFiltros(f) {
    $("#filtro_texto").val(f.texto || "");
    $("#filtro_ativos").val(f.ativos ?? "1");
    $("#filtro_ausentes").val(f.ausentes ?? "");
}
function guardarFiltros() {
    try {
        sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify(lerFiltrosRapidos()));
        sessionStorage.setItem(CHAVE_AVANCADO, JSON.stringify(filtroAvancado ? filtroAvancado.estado() : null));
    } catch (e) { /* armazenamento indisponível */ }
}

$(async function () {
    try { aplicarFiltros({ ...PADRAO, ...(JSON.parse(sessionStorage.getItem(CHAVE_FILTROS) || "null") || {}) }); } catch (e) { aplicarFiltros(PADRAO); }
    let tabela = null;
    let ordenacao = {};
    const recarregar = () => { guardarFiltros(); if (tabela) tabela.ajax.reload(null, false); };
    filtroAvancado = criarFiltroAvancado({
        tela: TELA, catalogo: "/colaborador_jornada/filtros", nomeSingular: "jornada", nomePlural: "jornadas",
        painel: "#painel_filtro_avancado", botao: "#btnFiltroAvancado", menuSalvos: "#menu_filtros_salvos", etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => api_get("/colaborador_jornada/", { ...lerFiltrosRapidos(), avancado: JSON.stringify(definicao), somente_total: 1 }).then((r) => (r && r.total !== undefined ? Number(r.total) : null)),
        aoAplicar: recarregar,
    });
    let salvo = null;
    try { salvo = JSON.parse(sessionStorage.getItem(CHAVE_AVANCADO) || "null"); } catch (e) { salvo = null; }
    const [, colunasGrid] = await Promise.all([filtroAvancado.restaurar(salvo), carregarColunasGrid(TELA)]);

    const atualizarRemover = () => {
        const qtd = tabela.column(0).checkboxes.selected().count();
        $("#btnAbrirRemover").prop("disabled", qtd === 0).html(`<i class="fas fa-trash-alt mr-1"></i> Remover${qtd ? ` (${qtd})` : " selecionados"}`);
    };
    const descrever = (total, padrao) => {
        const f = lerFiltros();
        const partes = [f.ativos ? "colaboradores ativos" : "todos os colaboradores"];
        if (f.ausentes) partes.push("só os ausentes hoje");
        if (f.texto) partes.push(`"${f.texto}"`);
        if (f.avancado) partes.push("filtro avançado");
        $("#resumo_filtros").text(`${total.toLocaleString("pt-BR")} ${total === 1 ? "jornada" : "jornadas"} · ${partes.join(" · ")}`);
        if (padrao && padrao.resumo) {
            $("#aviso_jornada_padrao").removeClass("d-none")
                .text(`Quem não tem jornada cadastrada usa a jornada padrão: ${padrao.resumo} (Parâmetros do sistema > Projetos).`);
        }
    };
    const montarGrid = () => {
        if (tabela) tabela.destroy();
        ({ tabela, ordenacao } = criarListagem({ getFiltros: lerFiltros, aoCarregar: descrever, colunas: colunasEscolhidas(colunasGrid) }));
        tabela.on("select deselect draw", () => setTimeout(atualizarRemover));
    };
    montarGrid();
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: TELA, estado: colunasGrid, aoAplicar: montarGrid }));
    $("#grid-lista").on("change", "input[type=checkbox]", () => setTimeout(atualizarRemover));
    $("#grid-lista").on("click", "#datatable-capacidade tbody tr", function (e) {
        if ($(e.target).closest("td:first-child, a, button, .dtr-control").length) return;
        const codigo = $(this).attr("data-codigo");
        if (codigo) location.href = `${window.base_url || ""}/project/capacity/view/${codigo}`;
    });

    let temporizador = null;
    $("#filtro_texto").on("input", () => { clearTimeout(temporizador); temporizador = setTimeout(recarregar, 350); });
    $("#filtro_ativos, #filtro_ausentes").on("change", recarregar);
    $("#btnLimparFiltros").on("click", () => { filtroAvancado.limpar(); aplicarFiltros(PADRAO); recarregar(); $("#filtro_texto").trigger("focus"); });

    $("#btnRemover").on("click", async () => {
        const ids = tabela.column(0).checkboxes.selected().toArray();
        if (!ids.length) return;
        const r = await api_requisicao("DELETE", `/colaborador_jornada/${ids.join(",")}`);
        if (!r.ok) return avisarErroApi(r, "Não foi possível remover");
        toastr["success"](r.mensagem || "Removido: passa a valer a jornada padrão.");
        tabela.column(0).checkboxes.deselectAll();
        tabela.ajax.reload(null, false);
    });

    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const [coluna, direcao] = tabela.order()[0] || [1, "asc"];
        const filtros = lerFiltros();
        const extras = { colunas: colunasGrid.atuais.join(",") };
        if (filtros.avancado) extras.avancado_texto = filtroAvancado.descricao();
        const params = new URLSearchParams({ ...filtros, ...extras, ordem: ordenacao[coluna] || "nome_colaborador", direcao });
        abrirExportacao({ url: `${window.base_url || ""}/project/capacity/exportar/${formato}?${params}`, formato, tabela, titulo: "Capacidade da equipe" });
    });
    $("#filtro_texto").trigger("focus");
});

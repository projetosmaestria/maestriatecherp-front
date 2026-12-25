import { criarListagem, mesBr } from "./utils/listagem.js";
import { alterarLote, opcoesSubregiao } from "./utils/lote.js";
import { api_get } from "../../helpers/api/get.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";

/*
 * Tagliari > Planilhas de emplacamento: busca, mês, sub-região, situação, filtro avançado, colunas, alteração em lote
 * e exportação. Quem não é supervisor vê só os emplacamentos das suas sub-regiões (regra da API).
 */

const CHAVE_FILTROS = "planilhas_emplacamento_filtros";
const CHAVE_AVANCADO = "planilhas_emplacamento_filtro_avancado";
const CAMPOS = ["texto", "mes", "subregiao", "situacao"];
const numero = (v) => (Number(v) || 0).toLocaleString("pt-BR");
let filtroAvancado = null;

const lerCampos = () => Object.fromEntries(CAMPOS.map((c) => [c, String($(`#filtro_${c}`).val() || "").trim()]));
function lerFiltrosRapidos() {
    const { mes, ...f } = lerCampos();
    if (mes) { f.mes_de = mes; f.mes_ate = mes; }
    return Object.fromEntries(Object.entries(f).filter(([, v]) => v !== ""));
}
function lerFiltros() {
    const f = lerFiltrosRapidos();
    const avancado = filtroAvancado && filtroAvancado.definicao();
    if (avancado) f.avancado = JSON.stringify(avancado);
    return f;
}
const lerSalvo = (chave) => { try { return JSON.parse(sessionStorage.getItem(chave) || "null"); } catch (e) { return null; } };
function guardarFiltros() {
    try {
        sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify(lerCampos()));
        sessionStorage.setItem(CHAVE_AVANCADO, JSON.stringify(filtroAvancado ? filtroAvancado.estado() : null));
    } catch (e) { /* armazenamento indisponível */ }
}

function mostrarResumo({ total, situacoes: s }) {
    $("#resumo_filtros").text(`${numero(total)} emplacamento${total === 1 ? "" : "s"}${s && total ? ` · ${numero(s.pendentes)} pendente(s), ${numero(s.vendidos)} vendido(s), ${numero(s.perdidos)} perdido(s)` : ""}`);
}

function preencherListas(o) {
    $("#filtro_mes").append((o.meses || []).map((m) => new Option(`${mesBr(m.mes)} (${numero(m.quantidade)})`, m.mes)));
    $("#filtro_subregiao").append(opcoesSubregiao(o.subregioes || []));
    if (o.ve_tudo === false) {
        $("#aviso_vendedor").removeClass("d-none").text(o.tem_subregiao ? "Você vê os emplacamentos das sub-regiões em que é o vendedor."
            : "Você não é o vendedor de nenhuma sub-região, por isso a lista está vazia. Peça a um supervisor para informar o vendedor em Cadastros > Sub-regiões.");
    }
}

/** Filtros da tela por extenso, para o relatório. */
function descricaoFiltros() {
    return [["mes", "Mês"], ["subregiao", "Sub-região"], ["situacao", "Situação"]]
        .filter(([c]) => $(`#filtro_${c}`).val()).map(([c, r]) => `${r}: ${$(`#filtro_${c} option:selected`).text().replace(/ \(.*\)$/, "")}`).join(" · ");
}

$(async function () {
    let tabela = null;
    let ordenacao = {};
    const recarregar = () => { guardarFiltros(); if (tabela) tabela.ajax.reload(null, true); };

    filtroAvancado = criarFiltroAvancado({
        tela: "planilhas_emplacamento", catalogo: "/tagliari_planilha/filtros", nomeSingular: "emplacamento", nomePlural: "emplacamentos",
        painel: "#painel_filtro_avancado", botao: "#btnFiltroAvancado", menuSalvos: "#menu_filtros_salvos", etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => api_get("/tagliari_planilha/", { ...lerFiltrosRapidos(), avancado: JSON.stringify(definicao), somente_total: 1 }).then((r) => (r && r.total !== undefined ? Number(r.total) : null)),
        aoAplicar: recarregar,
    });
    const [, colunasGrid, resposta] = await Promise.all([
        filtroAvancado.restaurar(lerSalvo(CHAVE_AVANCADO)), carregarColunasGrid("planilhas_emplacamento"), api_get("/tagliari_planilha/opcoes").catch(() => null),
    ]);
    const opcoes = { meses: [], subregioes: [], situacoes: [], motivos: [], ...(resposta && resposta.meses ? resposta : {}) };
    preencherListas(opcoes);
    // ?mes=AAAA-MM: vindo do Log de usuário (importação de um mês)
    const mesPedido = new URLSearchParams(location.search).get("mes");
    const salvo = mesPedido ? { mes: mesPedido } : lerSalvo(CHAVE_FILTROS) || {};
    CAMPOS.forEach((c) => {
        const $c = $(`#filtro_${c}`).val(salvo[c] || "");
        if ($c.val() === null) $c.val("");
    });
    $("#filtro_situacao").trigger("change");

    const selecionados = () => (tabela ? tabela.column(0).checkboxes.selected().toArray() : []);
    const atualizarSelecionados = () => {
        const n = selecionados().length;
        const $b = $("#btnAlterarSelecionados");
        $b.prop("disabled", n === 0 && !$b.is("[data-sem-permissao]")).find("span").text(n ? `Alterar (${n})` : "Alterar selecionados");
    };
    const montarGrid = () => {
        if (tabela) tabela.destroy();
        ({ tabela, ordenacao } = criarListagem({ getFiltros: lerFiltros, aoCarregar: mostrarResumo, colunas: colunasEscolhidas(colunasGrid) }));
        tabela.on("select deselect draw", atualizarSelecionados);
    };
    montarGrid();
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: "planilhas_emplacamento", estado: colunasGrid, aoAplicar: montarGrid }));
    $("#grid-lista").on("change", "input[type=checkbox]", () => setTimeout(atualizarSelecionados));
    $("#btnAlterarSelecionados").on("click", function () {
        const chassis = selecionados();
        if ($(this).is("[data-sem-permissao]") || !chassis.length) return;
        alterarLote({ chassis, opcoes, aoConcluir: () => { tabela.column(0).checkboxes.deselectAll(); tabela.ajax.reload(null, false); } });
    });

    let temporizador = null;
    $("#filtro_texto").on("input", () => { clearTimeout(temporizador); temporizador = setTimeout(recarregar, 350); });
    $("#filtro_mes, #filtro_subregiao, #filtro_situacao").on("change", recarregar);
    $("#btnLimparFiltros").on("click", () => {
        filtroAvancado.limpar();
        $("#filtro_texto, #filtro_mes, #filtro_subregiao").val("");
        $("#filtro_situacao").val("").trigger("change");
        $("#filtro_texto").trigger("focus");
    });
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        if ($(this).is("[data-sem-permissao]")) return;
        const formato = $(this).data("formato");
        const [coluna, direcao] = tabela.order()[0] || [0, "desc"];
        const f = lerFiltros();
        const extras = { colunas: colunasGrid.atuais.join(","), filtros_texto: descricaoFiltros() };
        if (f.avancado) extras.avancado_texto = filtroAvancado.descricao();
        const params = new URLSearchParams({ ...f, ...extras, ordem: ordenacao[coluna] || "mes", direcao });
        abrirExportacao({ url: `${window.base_url || ""}/general/TagliariSheets/exportar/${formato}?${params}`, formato, tabela, titulo: "Planilhas de emplacamento" });
    });
    $("#filtro_texto").trigger("focus");
});

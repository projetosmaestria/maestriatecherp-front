import { criarListagem, registros } from "./utils/listagem.js";
import { criarPrevia } from "./utils/detalhe.js";
import { ligarAcoes, excluir } from "./utils/acoes.js";
import { ligarRelatorio } from "./utils/relatorio.js";
import { api_get } from "../../helpers/api/get.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { ligarPreviaGrid } from "../../helpers/painel_detalhe.js";
import { buscarColaborador, textoColaborador } from "../../helpers/buscas/colaborador.js";
import { escapar } from "../../helpers/acoes_registro.js";

/*
 * Venda e Faturamento > Faturamento > Expedição (TForm_Expedicoes do desktop): expedições das mais novas para as mais
 * antigas, com as situações marcadas (as caixas "Aguardando" e "Entregue" do desktop, que abria só com "Aguardando"), o
 * período de cadastro (do 1º dia do mês até hoje, como o desktop), o responsável, a busca, o filtro avançado, as colunas,
 * a prévia com as notas, as ações da situação, a exclusão em lote, o relatório e a exportação.
 */

const CHAVE_FILTROS = "expedicoes_filtros";
const CHAVE_AVANCADO = "expedicoes_filtro_avancado";
const SITUACOES_PADRAO = ["A"];
let filtroAvancado = null;
let responsavel = { codigo: 0, texto: "" };

const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const periodoPadrao = () => { const h = new Date(); return { de: iso(new Date(h.getFullYear(), h.getMonth(), 1)), ate: iso(h) }; };
const situacoesMarcadas = () => $(".filtro-situacao:checked").toArray().map((el) => el.value);
const lerFiltrosRapidos = () => ({
    texto: $("#filtro_texto").val().trim(), situacoes: situacoesMarcadas().join(","), de: $("#filtro_de").val(), ate: $("#filtro_ate").val(),
    responsavel: responsavel.codigo || "",
});
function lerFiltros() {
    const f = lerFiltrosRapidos();
    const avancado = filtroAvancado && filtroAvancado.definicao();
    if (avancado) f.avancado = JSON.stringify(avancado);
    return f;
}
const lerSalvo = (chave) => { try { return JSON.parse(sessionStorage.getItem(chave) || "null"); } catch (e) { return null; } };
function guardarFiltros() {
    try {
        sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify({ ...lerFiltrosRapidos(), responsavel_texto: responsavel.texto }));
        sessionStorage.setItem(CHAVE_AVANCADO, JSON.stringify(filtroAvancado ? filtroAvancado.estado() : null));
    } catch (e) { /* armazenamento indisponível */ }
}

const mostrarResumo = (total) => $("#resumo_filtros").text(`${total.toLocaleString("pt-BR")} ${total === 1 ? "expedição" : "expedições"}`);

function montarSituacoes(situacoes, marcadas) {
    $("#filtro_situacoes").html(`<span class="small text-muted mr-2">Situações:</span>${Object.entries(situacoes).map(([v, t]) => `
        <div class="custom-control custom-checkbox">
            <input type="checkbox" class="custom-control-input filtro-situacao" id="sit_${v}" value="${v}" ${marcadas.includes(v) ? "checked" : ""}>
            <label class="custom-control-label" for="sit_${v}"><span class="situacao-exp situacao-${v}">${escapar(t)}</span></label>
        </div>`).join("")}`);
}

$(async function () {
    const salvo = lerSalvo(CHAVE_FILTROS);
    const periodo = periodoPadrao();
    $("#filtro_texto").val((salvo && salvo.texto) || "");
    $("#filtro_de").val(salvo ? salvo.de || "" : periodo.de);
    $("#filtro_ate").val(salvo ? salvo.ate || "" : periodo.ate);
    if (salvo && Number(salvo.responsavel)) responsavel = { codigo: Number(salvo.responsavel), texto: salvo.responsavel_texto || String(salvo.responsavel) };
    $("#filtro_responsavel_texto").val(responsavel.texto);

    let tabela = null;
    let ordenacao = {};
    const recarregar = () => { guardarFiltros(); if (tabela) tabela.ajax.reload(null, false); };

    filtroAvancado = criarFiltroAvancado({
        tela: "expedicoes", catalogo: "/expedicoes/filtros", nomeSingular: "expedição", nomePlural: "expedições",
        painel: "#painel_filtro_avancado", botao: "#btnFiltroAvancado", menuSalvos: "#menu_filtros_salvos", etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => api_get("/expedicoes/", { ...lerFiltrosRapidos(), avancado: JSON.stringify(definicao), somente_total: 1 }).then((r) => (r && r.total !== undefined ? Number(r.total) : null)),
        aoAplicar: recarregar,
    });
    const [, colunasGrid, filtros] = await Promise.all([
        filtroAvancado.restaurar(lerSalvo(CHAVE_AVANCADO)), carregarColunasGrid("expedicoes"), api_get("/expedicoes/filtros").catch(() => null),
    ]);
    const tela = (filtros && filtros.tela) || {};
    montarSituacoes(tela.situacoes || { A: "Aguardando entrega", E: "Entregue" }, salvo && typeof salvo.situacoes === "string" && salvo.situacoes ? salvo.situacoes.split(",") : SITUACOES_PADRAO);
    ligarRelatorio(tela.empresas || []);

    const selecionados = () => (tabela ? tabela.column(0).checkboxes.selected().toArray() : []);
    const atualizarSelecionados = () => {
        const n = selecionados().length;
        $("#btnExcluirSelecionados").prop("disabled", n === 0 || $("#btnExcluirSelecionados").is("[data-sem-permissao]")).find("span").text(n ? `Excluir (${n})` : "Excluir selecionadas");
    };
    const montarGrid = () => {
        if (tabela) tabela.destroy();
        ({ tabela, ordenacao } = criarListagem({ getFiltros: lerFiltros, aoCarregar: mostrarResumo, colunas: colunasEscolhidas(colunasGrid) }));
        tabela.on("select deselect draw", atualizarSelecionados);
    };
    montarGrid();
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: "expedicoes", estado: colunasGrid, aoAplicar: montarGrid }));
    $("#grid-lista").on("change", "#datatable-expedicoes input[type=checkbox]", () => setTimeout(atualizarSelecionados));
    // Ao menos uma situação marcada
    $("#filtro_situacoes").on("change", ".filtro-situacao", function () {
        if (!situacoesMarcadas().length) { $(this).prop("checked", true); toastr["info"]("Marque ao menos uma situação."); return; }
        recarregar();
    });
    $("#filtro_de, #filtro_ate").on("change", () => {
        const de = $("#filtro_de").val();
        const ate = $("#filtro_ate").val();
        if (de && ate && de > ate) { toastr["warning"]("O período de cadastro está invertido: a data inicial é depois da final."); return; }
        recarregar();
    });
    const definirResponsavel = (codigo, texto) => { responsavel = { codigo: Number(codigo) || 0, texto: Number(codigo) ? texto : "" }; $("#filtro_responsavel_texto").val(responsavel.texto); recarregar(); };
    $(document).on("click", "[data-busca-filtro=responsavel]", () => buscarColaborador({
        titulo: "Responsável", aoSelecionar: (r) => definirResponsavel(r.codigo, textoColaborador(r)), aoLimpar: () => definirResponsavel(0), temValor: () => !!responsavel.codigo,
    }));
    $(document).on("click", "[data-limpar-filtro=responsavel]", () => definirResponsavel(0));

    const previa = criarPrevia();
    ligarPreviaGrid({ painel: previa, container: "#grid-lista", grid: "#datatable-expedicoes", tabela: () => tabela, abrir: (c) => { location.href = `${window.base_url || ""}/general/expeditions/view/${c}`; } });
    const aposAcao = () => { previa.fechar(); tabela.column(0).checkboxes.deselectAll(); tabela.ajax.reload(null, false); };
    ligarAcoes({ registro: (c) => registros.get(String(c)), aoConcluir: aposAcao });

    let temporizador = null;
    $("#filtro_texto").on("input", () => { clearTimeout(temporizador); temporizador = setTimeout(recarregar, 350); });
    $("#btnLimparFiltros").on("click", () => {
        filtroAvancado.limpar();
        $("#filtro_texto").val("");
        $("#filtro_de").val(periodo.de);
        $("#filtro_ate").val(periodo.ate);
        responsavel = { codigo: 0, texto: "" };
        $("#filtro_responsavel_texto").val("");
        $(".filtro-situacao").each(function () { $(this).prop("checked", SITUACOES_PADRAO.includes(this.value)); });
        recarregar();
        $("#filtro_texto").trigger("focus");
    });
    $("#btnExcluirSelecionados").on("click", async () => {
        const ids = selecionados();
        if (!ids.length) return;
        const desc = ids.length === 1 ? `a expedição ${ids[0]}` : `as ${ids.length} expedições selecionadas`;
        if (await excluir(ids, desc)) aposAcao();
    });
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const [coluna, direcao] = tabela.order()[0] || [1, "desc"];
        const f = lerFiltros();
        const extras = {};
        if (f.avancado) extras.avancado_texto = filtroAvancado.descricao();
        if (f.responsavel) extras.responsavel_texto = responsavel.texto;
        const params = new URLSearchParams(Object.fromEntries(Object.entries({ ...f, ...extras, ordem: ordenacao[coluna] || "codigo", direcao }).filter(([, v]) => v !== "")));
        abrirExportacao({ url: `${window.base_url || ""}/general/expeditions/exportar/${formato}?${params}`, formato, tabela, titulo: "Expedições" });
    });
    $("#filtro_texto").trigger("focus");
});

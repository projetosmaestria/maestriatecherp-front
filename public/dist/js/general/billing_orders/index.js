import { criarListagem, registros } from "./utils/listagem.js";
import { ligarAcoes } from "./utils/acoes.js";
import { criarPrevia } from "./utils/detalhe.js";
import { api_get } from "../../helpers/api/get.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { escapar, base } from "../../helpers/acoes_registro.js";
import { ligarPreviaGrid } from "../../helpers/painel_detalhe.js";

/*
 * Vendas > Ordem de faturamento (TForm_OrdensFatur do desktop): ordens das mais novas para as mais antigas, com as
 * situações marcadas (o desktop abria com "Em aberto"), a quantidade de cada situação, busca, filtro avançado, colunas
 * e exportação.
 */

const TELA = "ordens_faturamento";
const CHAVE_FILTROS = "ordens_faturamento_filtros";
const CHAVE_AVANCADO = "ordens_faturamento_filtro_avancado";
const SITUACOES = { A: "Em aberto", F: "Faturadas", C: "Canceladas" };
const SITUACOES_PADRAO = ["A"];
let filtroAvancado = null;

const situacoesMarcadas = () => $(".filtro-situacao:checked").toArray().map((el) => el.value);
const lerFiltrosRapidos = () => ({ texto: $("#filtro_texto").val().trim(), situacoes: situacoesMarcadas().join(",") });
function lerFiltros() {
    const f = lerFiltrosRapidos();
    const avancado = filtroAvancado && filtroAvancado.definicao();
    if (avancado) f.avancado = JSON.stringify(avancado);
    return f;
}
const lerSalvo = (chave) => { try { return JSON.parse(sessionStorage.getItem(chave) || "null"); } catch (e) { return null; } };
function guardarFiltros() {
    try {
        sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify(lerFiltrosRapidos()));
        sessionStorage.setItem(CHAVE_AVANCADO, JSON.stringify(filtroAvancado ? filtroAvancado.estado() : null));
    } catch (e) { /* armazenamento indisponível */ }
}

function montarSituacoes(marcadas) {
    $("#filtro_situacoes").html(`<span class="small text-muted mr-2">Situações:</span>${Object.entries(SITUACOES).map(([v, t]) => `
        <div class="custom-control custom-checkbox">
            <input type="checkbox" class="custom-control-input filtro-situacao" id="sit_${v}" value="${v}" ${marcadas.includes(v) ? "checked" : ""}>
            <label class="custom-control-label" for="sit_${v}"><span class="situacao-ordem situacao-${v}">${escapar(t)}</span> <span class="small text-muted" data-qtd-situacao="${v}"></span></label>
        </div>`).join("")}`);
}

function mostrarResumo(total, resumo) {
    $("#resumo_filtros").text(`${total.toLocaleString("pt-BR")} ${total === 1 ? "ordem" : "ordens"}`);
    Object.keys(SITUACOES).forEach((s) => $(`[data-qtd-situacao="${s}"]`).text(resumo[s] !== undefined ? `(${Number(resumo[s]).toLocaleString("pt-BR")})` : ""));
}

$(async function () {
    const salvo = lerSalvo(CHAVE_FILTROS) || {};
    $("#filtro_texto").val(salvo.texto || "");
    montarSituacoes(typeof salvo.situacoes === "string" && salvo.situacoes ? salvo.situacoes.split(",") : SITUACOES_PADRAO);

    let tabela = null;
    let ordenacao = {};
    const recarregar = () => { guardarFiltros(); if (tabela) tabela.ajax.reload(null, false); };

    filtroAvancado = criarFiltroAvancado({
        tela: TELA, catalogo: "/ordem_faturamento/filtros", nomeSingular: "ordem", nomePlural: "ordens",
        painel: "#painel_filtro_avancado", botao: "#btnFiltroAvancado", menuSalvos: "#menu_filtros_salvos", etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => api_get("/ordem_faturamento/", { ...lerFiltrosRapidos(), avancado: JSON.stringify(definicao), somente_total: 1 })
            .then((r) => (r && r.total !== undefined ? Number(r.total) : null)),
        aoAplicar: recarregar,
    });
    const [, colunasGrid] = await Promise.all([filtroAvancado.restaurar(lerSalvo(CHAVE_AVANCADO)), carregarColunasGrid(TELA)]);

    const montarGrid = () => {
        if (tabela) tabela.destroy();
        ({ tabela, ordenacao } = criarListagem({ getFiltros: lerFiltros, aoCarregar: mostrarResumo, colunas: colunasEscolhidas(colunasGrid) }));
    };
    montarGrid();
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: TELA, estado: colunasGrid, aoAplicar: montarGrid }));
    // Ao menos uma situação marcada
    $("#filtro_situacoes").on("change", ".filtro-situacao", function () {
        if (!situacoesMarcadas().length) { $(this).prop("checked", true); toastr["info"]("Marque ao menos uma situação."); return; }
        recarregar();
    });
    // Clique na linha abre a prévia; duplo clique, Enter ou "Abrir ordem" abre a tela
    const previa = criarPrevia();
    ligarPreviaGrid({
        painel: previa, container: "#grid-lista", grid: "#datatable-ordens", tabela: () => tabela,
        abrir: (codigo) => { location.href = `${base()}/general/billing_orders/view/${encodeURIComponent(codigo)}`; },
    });
    const aoProcessar = () => { tabela.ajax.reload(null, false); if (previa.aberto()) previa.abrir(previa.atual()); };
    ligarAcoes({ registro: (c) => registros.get(String(c)), aoExcluir: () => { previa.fechar(); tabela.ajax.reload(null, false); }, aoProcessar });

    let temporizador = null;
    $("#filtro_texto").on("input", () => { clearTimeout(temporizador); temporizador = setTimeout(recarregar, 350); });
    $("#btnLimparFiltros").on("click", () => {
        filtroAvancado.limpar();
        $("#filtro_texto").val("");
        $(".filtro-situacao").each(function () { $(this).prop("checked", SITUACOES_PADRAO.includes(this.value)); });
        recarregar();
        $("#filtro_texto").trigger("focus");
    });
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const [coluna, direcao] = tabela.order()[0] || [0, "desc"];
        const f = lerFiltros();
        const extras = f.avancado ? { avancado_texto: filtroAvancado.descricao() } : {};
        const params = new URLSearchParams({ ...f, ...extras, ordem: ordenacao[coluna] || "codigo", direcao });
        abrirExportacao({ url: `${base()}/general/billing_orders/exportar/${formato}?${params}`, formato, tabela, titulo: "Ordens de faturamento" });
    });
    $("#filtro_texto").trigger("focus");
});

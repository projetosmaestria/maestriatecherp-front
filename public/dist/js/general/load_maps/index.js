import { criarListagem, registros } from "./utils/listagem.js";
import { criarPrevia } from "./utils/detalhe.js";
import { ligarAcoes, excluir } from "./utils/acoes.js";
import { ligarRelatorio } from "./utils/relatorio.js";
import { api_get } from "../../helpers/api/get.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { ligarPreviaGrid } from "../../helpers/painel_detalhe.js";
import { escapar } from "../../helpers/acoes_registro.js";

/*
 * Venda e Faturamento > Vendas > Mapa de carga (TForm_MapaCarga do desktop): mapas dos mais novos para os mais antigos,
 * com as situações marcadas (as caixas "Aguardando" e "Entregue" do desktop, que abria só com "Aguardando"), busca,
 * filtro avançado, colunas, prévia com os pedidos, ações da situação, exclusão em lote, relatório e exportação.
 */

const CHAVE_FILTROS = "mapas_carga_filtros";
const CHAVE_AVANCADO = "mapas_carga_filtro_avancado";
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

const mostrarResumo = (total) => $("#resumo_filtros").text(`${total.toLocaleString("pt-BR")} mapa${total === 1 ? "" : "s"}`);

function montarSituacoes(situacoes, marcadas) {
    $("#filtro_situacoes").html(`<span class="small text-muted mr-2">Situações:</span>${Object.entries(situacoes).map(([v, t]) => `
        <div class="custom-control custom-checkbox">
            <input type="checkbox" class="custom-control-input filtro-situacao" id="sit_${v}" value="${v}" ${marcadas.includes(v) ? "checked" : ""}>
            <label class="custom-control-label" for="sit_${v}"><span class="situacao-mapa situacao-${v}">${escapar(t)}</span></label>
        </div>`).join("")}`);
}

$(async function () {
    const salvo = lerSalvo(CHAVE_FILTROS) || {};
    $("#filtro_texto").val(salvo.texto || "");

    let tabela = null;
    let ordenacao = {};
    const recarregar = () => { guardarFiltros(); if (tabela) tabela.ajax.reload(null, false); };

    filtroAvancado = criarFiltroAvancado({
        tela: "mapas_carga", catalogo: "/mapa_carga/filtros", nomeSingular: "mapa", nomePlural: "mapas",
        painel: "#painel_filtro_avancado", botao: "#btnFiltroAvancado", menuSalvos: "#menu_filtros_salvos", etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => api_get("/mapa_carga/", { ...lerFiltrosRapidos(), avancado: JSON.stringify(definicao), somente_total: 1 }).then((r) => (r && r.total !== undefined ? Number(r.total) : null)),
        aoAplicar: recarregar,
    });
    const [, colunasGrid, filtros] = await Promise.all([
        filtroAvancado.restaurar(lerSalvo(CHAVE_AVANCADO)), carregarColunasGrid("mapas_carga"), api_get("/mapa_carga/filtros").catch(() => null),
    ]);
    const tela = (filtros && filtros.tela) || {};
    montarSituacoes(tela.situacoes || { A: "Aguardando entrega", E: "Entregue" }, typeof salvo.situacoes === "string" && salvo.situacoes ? salvo.situacoes.split(",") : SITUACOES_PADRAO);
    ligarRelatorio(tela.empresas || []);

    const selecionados = () => (tabela ? tabela.column(0).checkboxes.selected().toArray() : []);
    const atualizarSelecionados = () => {
        const n = selecionados().length;
        $("#btnExcluirSelecionados").prop("disabled", n === 0 || $("#btnExcluirSelecionados").is("[data-sem-permissao]")).find("span").text(n ? `Excluir (${n})` : "Excluir selecionados");
    };
    const montarGrid = () => {
        if (tabela) tabela.destroy();
        ({ tabela, ordenacao } = criarListagem({ getFiltros: lerFiltros, aoCarregar: mostrarResumo, colunas: colunasEscolhidas(colunasGrid) }));
        tabela.on("select deselect draw", atualizarSelecionados);
    };
    montarGrid();
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: "mapas_carga", estado: colunasGrid, aoAplicar: montarGrid }));
    $("#grid-lista").on("change", "#datatable-mapas-carga input[type=checkbox]", () => setTimeout(atualizarSelecionados));
    // Ao menos uma situação marcada (como o desktop, que não deixava desmarcar a última)
    $("#filtro_situacoes").on("change", ".filtro-situacao", function () {
        if (!situacoesMarcadas().length) { $(this).prop("checked", true); toastr["info"]("Marque ao menos uma situação."); return; }
        recarregar();
    });

    const previa = criarPrevia();
    ligarPreviaGrid({ painel: previa, container: "#grid-lista", grid: "#datatable-mapas-carga", tabela: () => tabela, abrir: (c) => { location.href = `${window.base_url || ""}/general/load_maps/view/${c}`; } });
    const aposAcao = () => { previa.fechar(); tabela.column(0).checkboxes.deselectAll(); tabela.ajax.reload(null, false); };
    ligarAcoes({ registro: (c) => registros.get(String(c)), aoConcluir: aposAcao });

    let temporizador = null;
    $("#filtro_texto").on("input", () => { clearTimeout(temporizador); temporizador = setTimeout(recarregar, 350); });
    $("#btnLimparFiltros").on("click", () => {
        filtroAvancado.limpar();
        $("#filtro_texto").val("");
        $(".filtro-situacao").each(function () { $(this).prop("checked", SITUACOES_PADRAO.includes(this.value)); });
        recarregar();
        $("#filtro_texto").trigger("focus");
    });
    $("#btnExcluirSelecionados").on("click", async () => {
        const ids = selecionados();
        if (!ids.length) return;
        const desc = ids.length === 1 ? `o mapa de carga ${ids[0]}` : `os ${ids.length} mapas de carga selecionados`;
        if (await excluir(ids, desc)) aposAcao();
    });
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const [coluna, direcao] = tabela.order()[0] || [1, "desc"];
        const f = lerFiltros();
        const extras = {};
        if (f.avancado) extras.avancado_texto = filtroAvancado.descricao();
        const params = new URLSearchParams({ ...f, ...extras, ordem: ordenacao[coluna] || "codigo", direcao });
        abrirExportacao({ url: `${window.base_url || ""}/general/load_maps/exportar/${formato}?${params}`, formato, tabela, titulo: "Mapas de carga" });
    });
    $("#filtro_texto").trigger("focus");
});

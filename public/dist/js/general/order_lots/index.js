import { criarListagem, registros } from "./utils/listagem.js";
import { criarPrevia } from "./utils/detalhe.js";
import { ligarAcoes, excluir } from "./utils/acoes.js";
import { api_get } from "../../helpers/api/get.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { ligarPreviaGrid } from "../../helpers/painel_detalhe.js";
import { escapar } from "../../helpers/acoes_registro.js";

/*
 * Venda e Faturamento > Vendas > Formar lote (TForm_LotesPedVenda do desktop): lotes dos mais novos para os mais
 * antigos, com as situações marcadas (como as caixas do desktop: aberto, confirmado, em separação, separado e
 * fechado), busca, filtro avançado, colunas, prévia com os pedidos, ações da situação, exclusão em lote e exportação.
 */

const CHAVE_FILTROS = "lotes_pedido_filtros";
const CHAVE_AVANCADO = "lotes_pedido_filtro_avancado";
// Por padrão os lotes em andamento (o desktop abria só com "Aberto"; os fechados ficam fora)
const SITUACOES_PADRAO = ["ABERTO", "CONFIRMADO", "EM_SEPARACAO", "SEPARADO"];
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

const mostrarResumo = (total) => $("#resumo_filtros").text(`${total.toLocaleString("pt-BR")} lote${total === 1 ? "" : "s"}`);

function montarSituacoes(situacoes, marcadas) {
    $("#filtro_situacoes").html(`<span class="small text-muted mr-2">Situações:</span>${Object.entries(situacoes).map(([v, t]) => `
        <div class="custom-control custom-checkbox">
            <input type="checkbox" class="custom-control-input filtro-situacao" id="sit_${v}" value="${v}" ${marcadas.includes(v) ? "checked" : ""}>
            <label class="custom-control-label" for="sit_${v}"><span class="situacao-lote situacao-${v}">${escapar(t)}</span></label>
        </div>`).join("")}`);
}

$(async function () {
    const salvo = lerSalvo(CHAVE_FILTROS) || {};
    $("#filtro_texto").val(salvo.texto || "");

    let tabela = null;
    let ordenacao = {};
    const recarregar = () => { guardarFiltros(); if (tabela) tabela.ajax.reload(null, false); };

    filtroAvancado = criarFiltroAvancado({
        tela: "lotes_pedido", catalogo: "/lote_pedido/filtros", nomeSingular: "lote", nomePlural: "lotes",
        painel: "#painel_filtro_avancado", botao: "#btnFiltroAvancado", menuSalvos: "#menu_filtros_salvos", etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => api_get("/lote_pedido/", { ...lerFiltrosRapidos(), avancado: JSON.stringify(definicao), somente_total: 1 }).then((r) => (r && r.total !== undefined ? Number(r.total) : null)),
        aoAplicar: recarregar,
    });
    const [, colunasGrid, filtros] = await Promise.all([
        filtroAvancado.restaurar(lerSalvo(CHAVE_AVANCADO)), carregarColunasGrid("lotes_pedido"), api_get("/lote_pedido/filtros").catch(() => null),
    ]);
    const situacoes = (filtros && filtros.tela && filtros.tela.situacoes) || { ABERTO: "Aberto", CONFIRMADO: "Confirmado", EM_SEPARACAO: "Em separação", SEPARADO: "Separado", FECHADO: "Fechado" };
    montarSituacoes(situacoes, typeof salvo.situacoes === "string" && salvo.situacoes ? salvo.situacoes.split(",") : SITUACOES_PADRAO);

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
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: "lotes_pedido", estado: colunasGrid, aoAplicar: montarGrid }));
    $("#grid-lista").on("change", "#datatable-regras-lista input[type=checkbox]", () => setTimeout(atualizarSelecionados));
    // Ao menos uma situação marcada (como o desktop, que não deixava desmarcar a última)
    $("#filtro_situacoes").on("change", ".filtro-situacao", function () {
        if (!situacoesMarcadas().length) { $(this).prop("checked", true); toastr["info"]("Marque ao menos uma situação."); return; }
        recarregar();
    });

    const previa = criarPrevia();
    ligarPreviaGrid({ painel: previa, container: "#grid-lista", grid: "#datatable-regras-lista", tabela: () => tabela, abrir: (c) => { location.href = `${window.base_url || ""}/general/order_lots/view/${c}`; } });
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
        const r = registros.get(String(ids[0])) || {};
        const desc = ids.length === 1 ? `o lote ${ids[0]}${r.descricao ? ` - "${r.descricao}"` : ""}` : `os ${ids.length} lotes selecionados`;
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
        abrirExportacao({ url: `${window.base_url || ""}/general/order_lots/exportar/${formato}?${params}`, formato, tabela, titulo: "Lotes de pedidos" });
    });
    $("#filtro_texto").trigger("focus");
});

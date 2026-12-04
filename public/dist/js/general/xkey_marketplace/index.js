import { criarListagem, registros } from "./utils/listagem.js";
import { criarFormulario } from "./utils/formulario.js";
import { criarPrevia } from "./utils/previa.js";
import { consultarApi } from "../../helpers/api/consulta.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { ligarPreviaGrid } from "../../helpers/painel_detalhe.js";
import { escapar } from "../../helpers/acoes_registro.js";

/*
 * Vendas > Integração MaestriaTech Marketplace: Categorias, SubCategorias e Canais Vendas (o mesmo script para os três,
 * guiado pelo cadastro de #tela_xkm e pelo que a API descreve em /xkey_marketplace/:cadastro/filtros): busca como a
 * do desktop (cada palavra na descrição, número no código), filtro avançado, colunas, prévia com o uso, formulário em
 * modal (novo e alterar, com histórico), exclusão em lote (recusa o que está em uso) e exportação.
 */

const $tela = $("#tela_xkm");
const CADASTRO = $tela.data("cadastro");
const CHAVE_FILTROS = `xkm_${CADASTRO}_filtros`;
const CHAVE_AVANCADO = `xkm_${CADASTRO}_filtro_avancado`;
const lerSalvo = (chave) => { try { return JSON.parse(sessionStorage.getItem(chave) || "null"); } catch (e) { return null; } };

$(async function () {
    const opcoes = await consultarApi(`/xkey_marketplace/${CADASTRO}/filtros`);
    if (!opcoes.ok) { avisarErroApi(opcoes, $tela.data("titulo")); return; }
    const tela = opcoes.dados.tela;
    const { pode } = tela;
    $("#btnNovo").toggleClass("d-none", !pode.novo).html(`<i class="fas fa-plus mr-1"></i> ${escapar(tela.novo)}`);
    if (!pode.excluir) $("#btnExcluirSelecionados").attr("data-sem-permissao", "1").attr("title", "Sem permissão para excluir");

    let filtroAvancado = null;
    const lerFiltrosRapidos = () => ({ texto: $("#filtro_texto").val().trim() });
    const lerFiltros = () => {
        const f = lerFiltrosRapidos();
        const avancado = filtroAvancado && filtroAvancado.definicao();
        if (avancado) f.avancado = JSON.stringify(avancado);
        return f;
    };
    const guardarFiltros = () => {
        try {
            sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify(lerFiltrosRapidos()));
            sessionStorage.setItem(CHAVE_AVANCADO, JSON.stringify(filtroAvancado ? filtroAvancado.estado() : null));
        } catch (e) { /* armazenamento indisponível */ }
    };
    $("#filtro_texto").val((lerSalvo(CHAVE_FILTROS) || {}).texto || "");

    let tabela = null;
    let ordenacao = {};
    const recarregar = () => { guardarFiltros(); if (tabela) tabela.ajax.reload(null, false); };
    filtroAvancado = criarFiltroAvancado({
        tela: `xkm_${CADASTRO}`, catalogo: `/xkey_marketplace/${CADASTRO}/filtros`, nomeSingular: tela.singular, nomePlural: tela.plural,
        painel: "#painel_filtro_avancado", botao: "#btnFiltroAvancado", menuSalvos: "#menu_filtros_salvos", etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => consultarApi(`/xkey_marketplace/${CADASTRO}`, { ...lerFiltrosRapidos(), avancado: JSON.stringify(definicao), somente_total: 1 })
            .then((r) => (r.ok ? Number(r.dados.total) : null)),
        aoAplicar: recarregar,
    });
    const [, colunasGrid] = await Promise.all([filtroAvancado.restaurar(lerSalvo(CHAVE_AVANCADO)), carregarColunasGrid(`xkm_${CADASTRO}`)]);

    const selecionados = () => (tabela ? tabela.column(0).checkboxes.selected().toArray() : []);
    const atualizarSelecionados = () => {
        const n = selecionados().length;
        $("#btnExcluirSelecionados").prop("disabled", n === 0 || !pode.excluir).find("span").text(n ? `Excluir (${n})` : "Excluir selecionados");
    };
    const mostrarResumo = (total) => $("#resumo_filtros").text(`${total.toLocaleString("pt-BR")} ${total === 1 ? tela.singular : tela.plural}`);
    const montarGrid = () => {
        if (tabela) tabela.destroy();
        ({ tabela, ordenacao } = criarListagem({ cadastro: CADASTRO, getFiltros: lerFiltros, aoCarregar: mostrarResumo, colunas: colunasEscolhidas(colunasGrid), formulario: tela.formulario }));
        tabela.on("select deselect draw", atualizarSelecionados);
    };
    montarGrid();
    $("#grid-lista").on("change", "#datatable-xkm input[type=checkbox]", () => setTimeout(atualizarSelecionados));
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: `xkm_${CADASTRO}`, estado: colunasGrid, aoAplicar: montarGrid }));

    const previa = criarPrevia({ cadastro: CADASTRO, tela });
    ligarPreviaGrid({ painel: previa, container: "#grid-lista", grid: "#datatable-xkm", tabela: () => tabela, abrir: (c) => previa.abrir(c) });
    const aposAcao = () => { tabela.column(0).checkboxes.deselectAll(); tabela.ajax.reload(null, false); if (previa.aberto() && previa.atual()) previa.abrir(previa.atual()); };
    const formulario = criarFormulario({ cadastro: CADASTRO, tela, aoGravar: aposAcao });

    async function excluir(codigos) {
        const r1 = registros.get(String(codigos[0])) || {};
        const alvo = codigos.length === 1 ? `${tela.singular} ${codigos[0]}${r1.descricao ? ` - "${r1.descricao}"` : ""}` : `${codigos.length} ${tela.plural}`;
        const ok = await Swal.fire({
            icon: "warning", title: `Excluir ${tela.plural}`, html: `Excluir definitivamente ${escapar(alvo)}?
                <p class="small text-muted mt-2 mb-0">O que está em uso não é excluído: tire o vínculo antes, ou desative o cadastro.</p>`,
            showCancelButton: true, confirmButtonText: "Excluir", cancelButtonText: "Voltar", confirmButtonColor: "#d33",
        });
        if (!ok.isConfirmed) return;
        const r = await api_requisicao("DELETE", `/xkey_marketplace/${CADASTRO}/${codigos.join(",")}`);
        if (!r.ok) { avisarErroApi(r, "Não foi possível excluir"); return; }
        toastr["success"](r.mensagem);
        if (previa.aberto() && codigos.map(String).includes(String(previa.atual()))) previa.fechar();
        aposAcao();
    }

    $("#btnNovo").on("click", () => formulario.abrir());
    $(document).on("click", "[data-acao-xkm]", async function () {
        const codigo = String($(this).data("codigo"));
        if ($(this).data("acao-xkm") === "excluir") { excluir([codigo]); return; }
        const r = await consultarApi(`/xkey_marketplace/${CADASTRO}/${codigo}`);
        if (!r.ok) { avisarErroApi(r, "Carregar"); return; }
        formulario.abrir(r.dados);
    });
    $("#btnExcluirSelecionados").on("click", () => { const ids = selecionados(); if (ids.length) excluir(ids); });

    let temporizador = null;
    $("#filtro_texto").on("input", () => { clearTimeout(temporizador); temporizador = setTimeout(recarregar, 350); });
    $("#btnLimparFiltros").on("click", () => { filtroAvancado.limpar(); $("#filtro_texto").val(""); recarregar(); $("#filtro_texto").trigger("focus"); });
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const [coluna, direcao] = tabela.order()[0] || [1, "asc"];
        const f = lerFiltros();
        const params = new URLSearchParams({ ...f, ...(f.avancado ? { avancado_texto: filtroAvancado.descricao() } : {}), ordem: ordenacao[coluna] || "", direcao });
        abrirExportacao({ url: `${window.base_url || ""}/general/xkey_marketplace/${CADASTRO}/exportar/${formato}?${params}`, formato, tabela, titulo: tela.titulo });
    });
    $("#filtro_texto").trigger("focus");
});

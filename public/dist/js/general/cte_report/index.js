import { criarListagem } from "./utils/listagem.js";
import { criarPrevia } from "./utils/previa.js";
import { consultarApi } from "../../helpers/api/consulta.js";
import { avisarErroApi } from "../../helpers/api/requisicao.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { ligarPreviaGrid } from "../../helpers/painel_detalhe.js";
import { buscarCliente, textoCliente } from "../../helpers/buscas/cliente.js";
import { escapar, moeda } from "../../helpers/acoes_registro.js";

/*
 * Relatórios gerenciais > Relatório de CT-e (TFrm_RelatorioCTE do desktop): os filtros do desktop (empresa, período de
 * emissão, cliente como tomador, remetente ou destinatário, tomador interno/externo, CT-e emitido no Maestria ERP ou importado)
 * mais a situação e a busca; grid com colunas e prévia; planilha, CSV e o relatório em PDF agrupado por empresa.
 */

const CHAVE_FILTROS = "relatorio_cte_filtros";
const lerSalvo = () => { try { return JSON.parse(sessionStorage.getItem(CHAVE_FILTROS) || "null") || {}; } catch (e) { return {}; } };
const opcoesHtml = (mapa, primeiro) => (primeiro ? `<option value="">${escapar(primeiro)}</option>` : "") + Object.entries(mapa).map(([v, t]) => `<option value="${escapar(v)}">${escapar(t)}</option>`).join("");
const p2 = (n) => String(n).padStart(2, "0");
const iso = (d) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
const periodoPadrao = () => { const h = new Date(); return { de: iso(new Date(h.getFullYear(), h.getMonth(), 1)), ate: iso(h) }; };

$(async function () {
    const [opcoes, colunasGrid] = await Promise.all([consultarApi("/relatorio_cte/opcoes"), carregarColunasGrid("relatorio_cte")]);
    if (!opcoes.ok) { avisarErroApi(opcoes, "Relatório de CT-e"); return; }
    const o = opcoes.dados;
    const faltam = new Set(o.indisponiveis);
    $("#filtro_empresa").html(`<option value="">Todas</option>${o.empresas.map((e) => `<option value="${e.codigo}">${escapar(e.texto)}</option>`).join("")}`);
    $("#filtro_papel").html(opcoesHtml(Object.fromEntries(Object.entries(o.papeis).filter(([k]) => !faltam.has(k)))));
    $("#filtro_origem_tomador").html(opcoesHtml(o.origens_tomador));
    $("#filtro_origem_cte").html(opcoesHtml(o.origens_cte));
    $("#filtro_situacao").html(opcoesHtml(o.situacoes, "Todas"));
    $("#grupo_origem_cte").toggleClass("d-none", faltam.has("origem_cte"));

    const aplicar = (s) => {
        const padrao = periodoPadrao();
        $("#filtro_empresa").val(s.empresa || "");
        $("#filtro_de").val(s.de ?? padrao.de);
        $("#filtro_ate").val(s.ate ?? padrao.ate);
        $("#filtro_papel").val(s.papel && $(`#filtro_papel option[value="${s.papel}"]`).length ? s.papel : "tomador");
        $("#filtro_cliente").val(s.cliente || "");
        $("#filtro_cliente_texto").val(s.cliente ? s.cliente_texto || s.cliente : "");
        $("#filtro_origem_tomador").val(s.origem_tomador || "todos");
        $("#filtro_origem_cte").val(s.origem_cte || "todos");
        $("#filtro_situacao").val(s.situacoes || "");
        $("#filtro_texto").val(s.texto || "");
    };
    aplicar(lerSalvo());

    const lerFiltros = () => ({
        empresa: $("#filtro_empresa").val(), de: $("#filtro_de").val(), ate: $("#filtro_ate").val(), papel: $("#filtro_papel").val(), cliente: $("#filtro_cliente").val(),
        origem_tomador: $("#filtro_origem_tomador").val(), origem_cte: $("#filtro_origem_cte").val(), situacoes: $("#filtro_situacao").val(), texto: $("#filtro_texto").val().trim(),
    });

    let tabela = null;
    const recarregar = () => {
        try { sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify({ ...lerFiltros(), cliente_texto: $("#filtro_cliente_texto").val() })); } catch (e) { /* armazenamento indisponível */ }
        if (tabela) tabela.ajax.reload();
    };
    const aoCarregar = (r) => $("#resumo_filtros").html(`${r.total.toLocaleString("pt-BR")} CT-e · prestação <b>${moeda(r.totais.prestacao)}</b> · a receber ${moeda(r.totais.receber)}`);
    const montarGrid = () => {
        if (tabela) tabela.destroy();
        ({ tabela } = criarListagem({ getFiltros: lerFiltros, aoCarregar, colunas: colunasEscolhidas(colunasGrid) }));
    };
    montarGrid();
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: "relatorio_cte", estado: colunasGrid, aoAplicar: montarGrid }));

    const previa = criarPrevia();
    ligarPreviaGrid({ painel: previa, container: "#grid-lista", grid: "#datatable-cte", tabela: () => tabela, abrir: (id) => previa.abrir(id) });

    $(".filtro-recarrega").on("change", () => {
        const de = $("#filtro_de").val();
        const ate = $("#filtro_ate").val();
        if (de && ate && de > ate) { toastr["warning"]("A data inicial é depois da data final."); return; }
        recarregar();
    });
    $("#filtro_papel").on("change", () => { if ($("#filtro_cliente").val()) recarregar(); });
    let temporizador = null;
    $("#filtro_texto").on("input", () => { clearTimeout(temporizador); temporizador = setTimeout(recarregar, 400); });
    $("#btnBuscarCliente").on("click", () => buscarCliente({
        titulo: `Selecionar o ${o.papeis[$("#filtro_papel").val()].toLowerCase()}`, params: { ativo: "" },
        aoSelecionar: (c) => { $("#filtro_cliente").val(c.codigo); $("#filtro_cliente_texto").val(textoCliente(c)); recarregar(); },
    }));
    $("#btnTodosClientes").on("click", () => { if (!$("#filtro_cliente").val()) return; $("#filtro_cliente, #filtro_cliente_texto").val(""); recarregar(); });
    $("#btnLimparFiltros").on("click", () => { aplicar({}); recarregar(); });

    const url = (caminho) => `${window.base_url || ""}/general/cte_report/${caminho}?${new URLSearchParams(lerFiltros())}`;
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        abrirExportacao({ url: url(`exportar/${formato}`), formato, tabela, titulo: "Relatório de CT-e" });
    });
    $("#btnRelatorio").on("click", () => abrirExportacao({ url: url("exportar/pdf"), formato: "pdf", tabela, titulo: "Relatório de CT-e" }));
});

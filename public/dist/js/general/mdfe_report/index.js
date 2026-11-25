import { criarListagem } from "./utils/listagem.js";
import { criarPrevia } from "./utils/previa.js";
import { consultarApi } from "../../helpers/api/consulta.js";
import { avisarErroApi } from "../../helpers/api/requisicao.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { ligarPreviaGrid } from "../../helpers/painel_detalhe.js";
import { escapar, moeda } from "../../helpers/acoes_registro.js";
import { peso } from "./utils/listagem.js";

/*
 * Relatórios gerenciais > Relatórios MDF-e (TFrm_RelatoriosMDFe do desktop): empresa (só as liberadas ao usuário),
 * período de emissão (o desktop abria no mês atual), situações, agrupar por motorista, veículo ou período (diário,
 * semanal ou mensal) e a busca; grid com cabeçalho de grupo, colunas e prévia; planilha, CSV (o botão Excel do
 * desktop não fazia nada) e o relatório em PDF.
 */

const CHAVE_FILTROS = "relatorio_mdfe_filtros";
const lerSalvo = () => { try { return JSON.parse(sessionStorage.getItem(CHAVE_FILTROS) || "null") || {}; } catch (e) { return {}; } };
const opcoesHtml = (mapa) => Object.entries(mapa).map(([v, t]) => `<option value="${escapar(v)}">${escapar(t)}</option>`).join("");
const p2 = (n) => String(n).padStart(2, "0");
const iso = (d) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
// Como o desktop: do primeiro ao último dia do mês atual
const periodoPadrao = () => { const h = new Date(); return { de: iso(new Date(h.getFullYear(), h.getMonth(), 1)), ate: iso(new Date(h.getFullYear(), h.getMonth() + 1, 0)) }; };
const diasEntre = (de, ate) => Math.round((new Date(`${ate}T00:00:00`) - new Date(`${de}T00:00:00`)) / 86400000);

$(async function () {
    const [resposta, colunasGrid] = await Promise.all([consultarApi("/relatorio_mdfe/opcoes"), carregarColunasGrid("relatorio_mdfe")]);
    if (!resposta.ok) { avisarErroApi(resposta, "Relatórios MDF-e"); return; }
    const o = resposta.dados;
    $("#filtro_empresa").html(`<option value="">Todas</option>${o.empresas.map((e) => `<option value="${e.codigo}">${escapar(e.texto)}</option>`).join("")}`);
    $("#filtro_agrupar").html(opcoesHtml(o.agrupamentos));
    $("#filtro_periodicidade").html(opcoesHtml(o.periodicidades));
    $("#filtro_situacoes").html(Object.entries(o.situacoes).map(([v, t]) => `
        <div class="custom-control custom-checkbox">
            <input type="checkbox" class="custom-control-input situacao-mdfe" id="sit_${v}" value="${v}">
            <label class="custom-control-label" for="sit_${v}">${escapar(t)}</label>
        </div>`).join(""));

    const mostrarPeriodicidade = () => $("#grupo_periodicidade").toggleClass("d-none", $("#filtro_agrupar").val() !== "periodo");
    const aplicar = (s) => {
        const padrao = periodoPadrao();
        $("#filtro_empresa").val(s.empresa || "");
        $("#filtro_de").val(s.de || padrao.de);
        $("#filtro_ate").val(s.ate || padrao.ate);
        $("#filtro_agrupar").val(s.agrupar || "nenhum");
        $("#filtro_periodicidade").val(s.periodicidade || "diario");
        $("#filtro_texto").val(s.texto || "");
        const marcadas = s.situacoes !== undefined ? String(s.situacoes).split(",") : o.situacoes_padrao;
        $(".situacao-mdfe").each(function () { this.checked = marcadas.includes(this.value); });
        mostrarPeriodicidade();
    };
    aplicar(lerSalvo());

    const lerFiltros = () => ({
        empresa: $("#filtro_empresa").val(), de: $("#filtro_de").val(), ate: $("#filtro_ate").val(), agrupar: $("#filtro_agrupar").val(),
        periodicidade: $("#filtro_periodicidade").val(), texto: $("#filtro_texto").val().trim(), situacoes: $(".situacao-mdfe:checked").toArray().map((c) => c.value).join(","),
    });
    /** O que a API recusaria, avisado antes de consultar. */
    function problema(f) {
        if (!f.de || !f.ate) return "Informe a data inicial e a final da emissão.";
        if (f.de > f.ate) return "A data inicial é depois da data final.";
        if (diasEntre(f.de, f.ate) > o.maximo_dias) return `Escolha um período de até ${o.maximo_dias} dias.`;
        if (!f.situacoes) return "Marque ao menos uma situação do MDF-e.";
        return "";
    }

    let tabela = null;
    const recarregar = () => {
        const f = lerFiltros();
        const p = problema(f);
        if (p) { toastr["warning"](p); return; }
        try { sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify(f)); } catch (e) { /* armazenamento indisponível */ }
        if (tabela) { tabela.order([]); tabela.ajax.reload(); }
    };
    const aoCarregar = (r) => $("#resumo_filtros").html(r ? `${r.total.toLocaleString("pt-BR")} MDF-e · carga <b>${moeda(r.totais.carga)}</b> · peso ${peso(r.totais.peso)}` : "");
    const montarGrid = () => {
        if (tabela) tabela.destroy();
        ({ tabela } = criarListagem({ getFiltros: lerFiltros, aoCarregar, colunas: colunasEscolhidas(colunasGrid) }));
    };
    montarGrid();
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: "relatorio_mdfe", estado: colunasGrid, aoAplicar: montarGrid }));

    const previa = criarPrevia();
    ligarPreviaGrid({ painel: previa, container: "#grid-lista", grid: "#datatable-mdfe", tabela: () => tabela, abrir: (id) => previa.abrir(id) });

    $(".filtro-recarrega").on("change", function () {
        // Como o desktop: ao mudar a data inicial, a final vai para o fim daquele mês
        if (this.id === "filtro_de" && this.value) {
            const [a, m] = this.value.split("-").map(Number);
            $("#filtro_ate").val(iso(new Date(a, m, 0)));
        }
        mostrarPeriodicidade();
        recarregar();
    });
    $("#filtro_situacoes").on("change", ".situacao-mdfe", recarregar);
    let temporizador = null;
    $("#filtro_texto").on("input", () => { clearTimeout(temporizador); temporizador = setTimeout(recarregar, 400); });
    $("#btnLimparFiltros").on("click", () => { aplicar({}); recarregar(); });

    const url = (caminho) => `${window.base_url || ""}/general/mdfe_report/${caminho}?${new URLSearchParams(lerFiltros())}`;
    const exportar = (formato) => {
        const p = problema(lerFiltros());
        if (p) { toastr["warning"](p); return; }
        abrirExportacao({ url: url(`exportar/${formato}`), formato, tabela, titulo: "Relatório de MDF-e" });
    };
    $(".btn-exportar").on("click", function (e) { e.preventDefault(); exportar($(this).data("formato")); });
    $("#btnRelatorio").on("click", () => exportar("pdf"));
});

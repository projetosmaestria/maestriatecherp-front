import { criarListagem, registros } from "./utils/listagem.js";
import { criarPrevia } from "./utils/previa.js";
import { executarAcao } from "./utils/acoes.js";
import { consultarApi } from "../../helpers/api/consulta.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { ligarFiltroAvancado } from "../../helpers/filtro_lista.js";
import { ligarPreviaGrid } from "../../helpers/painel_detalhe.js";
import { escapar, moeda } from "../../helpers/acoes_registro.js";

/*
 * Vendas > Acerto de Venda Ambulante (TForm_AcertoVendaAmbulante do desktop): lista com a busca (código do acerto,
 * código ou nome do vendedor) e as situações (em aberto, finalizado, faturado; abre só os em aberto, como o desktop),
 * colunas, prévia, finalizar, estornar, excluir e exportação.
 */

const CHAVE_FILTROS = "acerto_ambulante_filtros";
const lerSalvo = () => { try { return JSON.parse(sessionStorage.getItem(CHAVE_FILTROS) || "null") || {}; } catch (e) { return {}; } };

$(async function () {
    const [opcoes, colunasGrid] = await Promise.all([consultarApi("/acerto_ambulante/opcoes"), carregarColunasGrid("acerto_ambulante")]);
    const situacoes = opcoes.ok ? opcoes.dados.situacoes : { A: "Em aberto", I: "Finalizado", F: "Faturado" };
    const padrao = opcoes.ok ? opcoes.dados.situacoes_padrao : ["A"];
    const salvo = lerSalvo();
    const marcadas = salvo.situacoes ? salvo.situacoes.split(",") : padrao;
    const montarSituacoes = (lista) => $("#filtro_situacoes").html(Object.entries(situacoes).map(([v, t]) => `
        <div class="custom-control custom-checkbox"><input type="checkbox" class="custom-control-input filtro-situacao" id="sit_${v}" value="${v}" ${lista.includes(v) ? "checked" : ""}>
        <label class="custom-control-label" for="sit_${v}">${escapar(t)}</label></div>`).join(""));
    montarSituacoes(marcadas);
    $("#filtro_texto").val(salvo.texto || "");

    const lerFiltros = () => ({ texto: $("#filtro_texto").val().trim(), situacoes: $(".filtro-situacao:checked").map((i, el) => el.value).get().join(",") || padrao.join(",") });
    let tabela = null;
    const avancado = await ligarFiltroAvancado({ tela: "acerto_ambulante", recurso: "/acerto_ambulante", singular: "acerto", plural: "acertos", filtros: lerFiltros, aoAplicar: () => recarregar() });
    const filtrosDaGrid = () => ({ ...lerFiltros(), ...avancado.parametros() });
    let ordenacao = {};
    const recarregar = () => { avancado.guardar(); try { sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify(lerFiltros())); } catch (e) { /* armazenamento indisponível */ } if (tabela) tabela.ajax.reload(null, false); };
    const aoCarregar = (r) => $("#resumo_filtros").html(`${r.total.toLocaleString("pt-BR")} acerto${r.total === 1 ? "" : "s"} · saldo <b>${moeda(r.totais.saldo_final)}</b>`);
    const montarGrid = () => {
        if (tabela) tabela.destroy();
        ({ tabela, ordenacao } = criarListagem({ getFiltros: filtrosDaGrid, aoCarregar, colunas: colunasEscolhidas(colunasGrid) }));
    };
    montarGrid();
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: "acerto_ambulante", estado: colunasGrid, aoAplicar: montarGrid }));

    const previa = criarPrevia();
    ligarPreviaGrid({ painel: previa, container: "#grid-lista", grid: "#datatable-acertos", tabela: () => tabela, abrir: (c) => previa.abrir(c) });
    $(document).on("click", "[data-acao-acerto]", async function () {
        const codigo = String($(this).data("codigo"));
        const acao = $(this).data("acao-acerto");
        if (await executarAcao(acao, registros.get(codigo) || { codigo })) {
            if (acao === "excluir") previa.fechar(); else previa.abrir(codigo);
            tabela.ajax.reload(null, false);
        }
    });

    $("#filtro_situacoes").on("change", ".filtro-situacao", function () {
        if (!$(".filtro-situacao:checked").length) $(this).prop("checked", true); // como o desktop: ao menos uma situação
        recarregar();
    });
    let temporizador = null;
    $("#filtro_texto").on("input", () => { clearTimeout(temporizador); temporizador = setTimeout(recarregar, 350); });
    $("#btnLimparFiltros").on("click", () => { avancado.limpar(); $("#filtro_texto").val(""); montarSituacoes(padrao); recarregar(); });
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const [coluna, direcao] = tabela.order()[0] || [0, "desc"];
        const f = lerFiltros();
        const descricao = `Situação: ${f.situacoes.split(",").map((s) => situacoes[s]).join(", ")}${f.texto ? ` · Busca: "${f.texto}"` : ""}`;
        const params = new URLSearchParams({ ...f, ...avancado.parametros({ comTexto: true }), ordem: ordenacao[coluna] || "", direcao, descricao_filtros: descricao });
        abrirExportacao({ url: `${window.base_url || ""}/general/street_sale_settlements/exportar/${formato}?${params}`, formato, tabela, titulo: "Acertos de Venda Ambulante" });
    });
});

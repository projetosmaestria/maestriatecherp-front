import { criarListagem } from "./utils/listagem.js";
import { criarPrevia } from "./utils/previa.js";
import { ligarAcoes } from "./utils/acoes.js";
import { consultarApi } from "../../helpers/api/consulta.js";
import { avisarErroApi } from "../../helpers/api/requisicao.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { ligarFiltroAvancado } from "../../helpers/filtro_lista.js";
import { ligarPreviaGrid } from "../../helpers/painel_detalhe.js";

/*
 * Vendas > Regras Comissão Marketplace (TFrmConsultaRegraComissaoMarketplace do desktop, permissão 695): busca por
 * código ou descrição (como o desktop), filtros de tipo, situação da vigência e aplicação em produtos, colunas, prévia
 * com as listas e o uso, exclusão (recusada quando a regra já calculou comissões) e exportação.
 */

const CHAVE_FILTROS = "regra_comissao_marketplace_filtros";
const lerSalvo = () => { try { return JSON.parse(sessionStorage.getItem(CHAVE_FILTROS) || "null") || {}; } catch (e) { return {}; } };

$(async function () {
    const [resposta, colunasGrid] = await Promise.all([consultarApi("/regra_comissao_marketplace/opcoes"), carregarColunasGrid("regra_comissao_marketplace")]);
    if (!resposta.ok) { avisarErroApi(resposta, "Regras de Comissão Marketplace"); return; }
    const opcoes = resposta.dados;

    const CAMPOS = { texto: "#filtro_texto", tipo_regra: "#filtro_tipo_regra", situacao: "#filtro_situacao", aplic_produto: "#filtro_aplic_produto" };
    const aplicar = (s) => Object.entries(CAMPOS).forEach(([k, sel]) => $(sel).val(s[k] || ""));
    const lerFiltros = () => Object.fromEntries(Object.entries(CAMPOS).map(([k, sel]) => [k, String($(sel).val() || "").trim()]));
    aplicar(lerSalvo());

    let tabela = null;
    const avancado = await ligarFiltroAvancado({ tela: "regra_comissao_marketplace", recurso: "/regra_comissao_marketplace", singular: "regra", plural: "regras", filtros: lerFiltros, aoAplicar: () => recarregar() });
    const filtrosDaGrid = () => ({ ...lerFiltros(), ...avancado.parametros() });
    let ordenacao = {};
    const recarregar = () => { avancado.guardar(); try { sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify(lerFiltros())); } catch (e) { /* armazenamento indisponível */ } if (tabela) tabela.ajax.reload(null, false); };
    const aoCarregar = (r) => $("#resumo_filtros").text(`${r.total.toLocaleString("pt-BR")} regra${r.total === 1 ? "" : "s"}`);
    const montarGrid = () => {
        if (tabela) tabela.destroy();
        ({ tabela, ordenacao } = criarListagem({ getFiltros: filtrosDaGrid, aoCarregar, colunas: colunasEscolhidas(colunasGrid) }));
    };
    montarGrid();
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: "regra_comissao_marketplace", estado: colunasGrid, aoAplicar: montarGrid }));

    const previa = criarPrevia(() => opcoes);
    ligarPreviaGrid({ painel: previa, container: "#grid-lista", grid: "#datatable-rcm", tabela: () => tabela, abrir: (id) => { location.href = `${window.base_url || ""}/general/marketplace_commission_rules/view/${id}`; } });
    // A exclusão precisa do uso, que vem da regra completa (a prévia aberta já a tem)
    ligarAcoes({
        registro: async (id) => { const r = await consultarApi(`/regra_comissao_marketplace/${id}`); if (!r.ok) { avisarErroApi(r, "Carregar a regra"); return null; } return r.dados; },
        aoConcluir: () => { previa.fechar(); tabela.ajax.reload(null, false); },
    });

    $(".filtro-recarrega").on("change", recarregar);
    let temporizador = null;
    $("#filtro_texto").on("input", () => { clearTimeout(temporizador); temporizador = setTimeout(recarregar, 350); });
    $("#btnLimparFiltros").on("click", () => { avancado.limpar(); aplicar({}); recarregar(); $("#filtro_texto").trigger("focus"); });
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const [coluna, direcao] = tabela.order()[0] || [0, "desc"];
        const f = lerFiltros();
        const texto = (sel) => $(`${sel} option:selected`).text();
        const descricao = [f.texto ? `Busca: "${f.texto}"` : "", f.tipo_regra ? `Tipo: ${texto(CAMPOS.tipo_regra)}` : "", f.situacao ? texto(CAMPOS.situacao) : "",
            f.aplic_produto ? `Produtos: ${texto(CAMPOS.aplic_produto)}` : ""].filter(Boolean).join(" · ");
        const params = new URLSearchParams({ ...f, ...avancado.parametros({ comTexto: true }), ordem: ordenacao[coluna] || "id", direcao, descricao_filtros: descricao });
        abrirExportacao({ url: `${window.base_url || ""}/general/marketplace_commission_rules/exportar/${formato}?${params}`, formato, tabela, titulo: "Regras de comissão marketplace" });
    });
    $("#filtro_texto").trigger("focus");
});

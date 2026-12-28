import { criarListagem, registros } from "./utils/listagem.js";
import { criarFormulario } from "./utils/formulario.js";
import { criarPrevia } from "./utils/previa.js";
import { consultarApi } from "../../helpers/api/consulta.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { ligarFiltroAvancado } from "../../helpers/filtro_lista.js";
import { ligarPreviaGrid } from "../../helpers/painel_detalhe.js";
import { escapar } from "../../helpers/acoes_registro.js";

/*
 * Vendas > Tipos de Lançamento de Comissão Marketplace (TFrmConsultaTipoLancaComissaoMarketplace do desktop, permissão
 * 697): busca como a do desktop (código, descrição e os nomes dos cadastros), filtros de situação, forma e API, colunas,
 * prévia com o uso, cadastro em modal com histórico, exclusão (recusada quando há comissões com o tipo) e exportação.
 */

const CHAVE_FILTROS = "tipo_lancamento_comissao_filtros";
const lerSalvo = () => { try { return JSON.parse(sessionStorage.getItem(CHAVE_FILTROS) || "null") || {}; } catch (e) { return {}; } };

$(async function () {
    const [resposta, colunasGrid] = await Promise.all([consultarApi("/tipo_lancamento_comissao/opcoes"), carregarColunasGrid("tipo_lancamento_comissao")]);
    if (!resposta.ok) { avisarErroApi(resposta, "Tipos de Lançamento de Comissão Marketplace"); return; }
    const opcoes = resposta.dados;
    const { pode } = opcoes;
    $("#btnNovo").toggleClass("d-none", !pode.novo);
    const lista = (itens) => `<option value="">Todas</option>${itens.map((o) => `<option value="${escapar(o.valor)}">${escapar(o.texto)}</option>`).join("")}`;
    $("#filtro_forma").html(lista(opcoes.forma_lancamento));
    $("#filtro_layout").html(lista(opcoes.layout));

    const aplicar = (s) => { $("#filtro_texto").val(s.texto || ""); $("#filtro_ativo").val(s.ativo || ""); $("#filtro_forma").val(s.forma_lancamento || ""); $("#filtro_layout").val(s.layout || ""); };
    aplicar(lerSalvo());
    const lerFiltros = () => ({ texto: $("#filtro_texto").val().trim(), ativo: $("#filtro_ativo").val(), forma_lancamento: $("#filtro_forma").val(), layout: $("#filtro_layout").val() });

    let tabela = null;
    const avancado = await ligarFiltroAvancado({ tela: "tipo_lancamento_comissao", recurso: "/tipo_lancamento_comissao", singular: "tipo", plural: "tipos", filtros: lerFiltros, aoAplicar: () => recarregar() });
    const filtrosDaGrid = () => ({ ...lerFiltros(), ...avancado.parametros() });
    let ordenacao = {};
    const recarregar = () => { avancado.guardar(); try { sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify(lerFiltros())); } catch (e) { /* armazenamento indisponível */ } if (tabela) tabela.ajax.reload(null, false); };
    const aoCarregar = (r) => $("#resumo_filtros").text(`${r.total.toLocaleString("pt-BR")} tipo${r.total === 1 ? "" : "s"} de lançamento`);
    const montarGrid = () => {
        if (tabela) tabela.destroy();
        ({ tabela, ordenacao } = criarListagem({ getFiltros: filtrosDaGrid, aoCarregar, colunas: colunasEscolhidas(colunasGrid) }));
    };
    montarGrid();
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: "tipo_lancamento_comissao", estado: colunasGrid, aoAplicar: montarGrid }));

    const previa = criarPrevia({ pode });
    ligarPreviaGrid({ painel: previa, container: "#grid-lista", grid: "#datatable-tlc", tabela: () => tabela, abrir: (id) => previa.abrir(id) });
    const aposGravar = (id) => { tabela.ajax.reload(null, false); if (id) previa.abrir(id); };
    const formulario = criarFormulario({ opcoes, aoGravar: aposGravar });

    async function excluir(id) {
        const t = registros.get(String(id)) || { id };
        const ok = await Swal.fire({
            icon: "warning", title: "Excluir o tipo de lançamento",
            html: `Excluir definitivamente o tipo <b>${escapar(t.id)}</b>${t.descricao ? ` - ${escapar(t.descricao)}` : ""}?<p class="small text-muted mt-2 mb-0">O tipo usado em comissões de pedidos não é excluído: inative-o.</p>`,
            showCancelButton: true, confirmButtonText: "Excluir", cancelButtonText: "Voltar", confirmButtonColor: "#d33",
        });
        if (!ok.isConfirmed) return;
        const r = await api_requisicao("DELETE", `/tipo_lancamento_comissao/${id}`);
        if (!r.ok) { avisarErroApi(r, "Excluir o tipo de lançamento"); return; }
        toastr["success"](r.mensagem);
        previa.fechar();
        tabela.ajax.reload(null, false);
    }

    $("#btnNovo").on("click", () => formulario.abrir());
    $(document).on("click", "[data-acao-tlc]", async function () {
        const id = String($(this).data("id"));
        if ($(this).data("acao-tlc") === "excluir") { excluir(id); return; }
        const r = await consultarApi(`/tipo_lancamento_comissao/${id}`);
        if (!r.ok) { avisarErroApi(r, "Carregar o tipo de lançamento"); return; }
        formulario.abrir(r.dados);
    });

    $(".filtro-recarrega").on("change", recarregar);
    let temporizador = null;
    $("#filtro_texto").on("input", () => { clearTimeout(temporizador); temporizador = setTimeout(recarregar, 350); });
    $("#btnLimparFiltros").on("click", () => { avancado.limpar(); aplicar({}); recarregar(); });
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const [coluna, direcao] = tabela.order()[0] || [0, "desc"];
        const f = lerFiltros();
        const descricao = [f.texto ? `Busca: "${f.texto}"` : "", f.ativo ? (f.ativo === "S" ? "Ativos" : "Inativos") : "", f.forma_lancamento ? $("#filtro_forma option:selected").text() : "",
            f.layout ? `API: ${$("#filtro_layout option:selected").text()}` : ""].filter(Boolean).join(" · ");
        const params = new URLSearchParams({ ...f, ...avancado.parametros({ comTexto: true }), ordem: ordenacao[coluna] || "", direcao, descricao_filtros: descricao });
        abrirExportacao({ url: `${window.base_url || ""}/general/marketplace_commission_types/exportar/${formato}?${params}`, formato, tabela, titulo: "Tipos de lançamento de comissão marketplace" });
    });
});

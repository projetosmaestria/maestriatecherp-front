import { criarListagem, carregarEmpresas, registros, SITUACOES } from "./utils/listagem.js";
import { criarPrevia } from "./utils/detalhe.js";
import { ligarAcoes } from "./utils/acoes.js";
import { api_get } from "../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { ligarPreviaGrid } from "../../helpers/painel_detalhe.js";

/*
 * Vendas > Cadastros > Caixas / carrinhos: busca, empresa, situação e cadastro (ativos/inativos), filtro avançado,
 * colunas, prévia, Mais ações (liberar, histórico de uso), inativação em lote e exportação.
 */

const TELA = "caixas_carrinhos";
const CHAVE_FILTROS = "caixas_filtros";
const CHAVE_AVANCADO = "caixas_filtro_avancado";
const PADRAO = { texto: "", empresa_id: "", situacao: "", ativo: "S" };
let filtroAvancado = null;

// Filtros rápidos da barra (sem o avançado)
function lerFiltrosRapidos() {
    return {
        texto: $("#filtro_texto").val().trim(),
        empresa_id: $("#filtro_empresa").val() || "",
        situacao: $("#filtro_situacao").val() || "",
        ativo: $("#filtro_ativo").val() || "",
    };
}

function lerFiltros() {
    const filtros = lerFiltrosRapidos();
    const avancado = filtroAvancado && filtroAvancado.definicao();
    if (avancado) filtros.avancado = JSON.stringify(avancado);
    return filtros;
}

const lerSalvo = (chave) => { try { return JSON.parse(sessionStorage.getItem(chave) || "null"); } catch (e) { return null; } };

function guardarFiltros() {
    try {
        sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify(lerFiltrosRapidos()));
        sessionStorage.setItem(CHAVE_AVANCADO, JSON.stringify(filtroAvancado ? filtroAvancado.estado() : null));
    } catch (e) { /* armazenamento indisponível */ }
}

function aplicarFiltros(f) {
    $("#filtro_texto").val(f.texto || "");
    $("#filtro_empresa").val(f.empresa_id || "");
    $("#filtro_situacao").val(f.situacao || "");
    $("#filtro_ativo").val(f.ativo ?? "S");
}

function descreverFiltros(total) {
    const f = lerFiltros();
    const partes = [];
    if (f.ativo === "S") partes.push("ativos");
    if (f.ativo === "N") partes.push("inativos");
    if (f.empresa_id) partes.push($("#filtro_empresa option:selected").text());
    if (f.situacao && SITUACOES[f.situacao]) partes.push(SITUACOES[f.situacao][0].toLowerCase());
    if (f.texto) partes.push(`"${f.texto}"`);
    if (f.avancado) partes.push("filtro avançado");
    const qtd = total.toLocaleString("pt-BR");
    const nome = total === 1 ? "caixa/carrinho" : "caixas/carrinhos";
    $("#resumo_filtros").text(partes.length ? `${qtd} ${nome} · ${partes.join(" · ")}` : `${qtd} ${nome}`);
}

$(async function () {
    let tabela = null;
    let ordenacao = {};
    const recarregar = () => {
        guardarFiltros();
        if (tabela) tabela.ajax.reload();
    };

    // Filtro avançado: condições com qualquer campo do caixa (inclusive fora da grid), salvas por usuário ou para todos
    filtroAvancado = criarFiltroAvancado({
        tela: TELA,
        catalogo: "/caixa_carrinho/filtros",
        nomeSingular: "caixa/carrinho",
        nomePlural: "caixas/carrinhos",
        painel: "#painel_filtro_avancado",
        botao: "#btnFiltroAvancado",
        menuSalvos: "#menu_filtros_salvos",
        etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => api_get("/caixa_carrinho", { ...lerFiltrosRapidos(), avancado: JSON.stringify(definicao), somente_total: 1 })
            .then((r) => (r && r.total !== undefined ? Number(r.total) : null)),
        aoAplicar: recarregar,
    });
    const [, colunasGrid, empresas] = await Promise.all([filtroAvancado.restaurar(lerSalvo(CHAVE_AVANCADO)), carregarColunasGrid(TELA), carregarEmpresas()]);
    empresas.forEach((e) => $("#filtro_empresa").append(new Option(e.nome, e.codigo)));
    const salvos = lerSalvo(CHAVE_FILTROS);
    if (salvos) aplicarFiltros({ ...PADRAO, ...salvos });

    const atualizarBotaoRemover = () => {
        const qtd = tabela.column(0).checkboxes.selected().count();
        $("#btnAbrirRemover").prop("disabled", qtd === 0).html(
            `<i class="fas fa-ban mr-1"></i> Inativar${qtd ? ` (${qtd})` : " selecionados"}`
        );
    };

    // Grid com as colunas escolhidas pelo usuário; recriada quando ele muda as colunas
    const montarGrid = () => {
        if (tabela) tabela.destroy();
        ({ tabela, ordenacao } = criarListagem({ getFiltros: lerFiltros, aoCarregar: descreverFiltros, colunas: colunasEscolhidas(colunasGrid) }));
        tabela.on("select deselect draw", atualizarBotaoRemover);
    };
    montarGrid();
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: TELA, estado: colunasGrid, aoAplicar: montarGrid }));
    $("#datatable-list-boxes").on("change", "#datatable-caixas-lista input[type=checkbox]", () => setTimeout(atualizarBotaoRemover));

    // Prévia: clique na linha abre o painel; duplo clique, Enter ou "Abrir cadastro" abre o caixa
    const previa = criarPrevia();
    ligarPreviaGrid({
        painel: previa, container: "#datatable-list-boxes", grid: "#datatable-caixas-lista", tabela: () => tabela,
        abrir: (id) => { location.href = `${window.base_url || ""}/general/boxes/view/${id}`; },
    });
    const aposAcao = () => { previa.fechar(); tabela.ajax.reload(null, false); };
    ligarAcoes({ registro: (id) => registros.get(String(id)), aoConcluir: aposAcao });

    let temporizador = null;
    $("#filtro_texto").on("input", () => {
        clearTimeout(temporizador);
        temporizador = setTimeout(recarregar, 350);
    });
    $("#filtro_empresa, #filtro_situacao, #filtro_ativo").on("change", recarregar);

    $("#btnLimparFiltros").on("click", () => {
        filtroAvancado.limpar();
        aplicarFiltros(PADRAO);
        recarregar();
        $("#filtro_texto").trigger("focus");
    });

    $("#btnRemover").on("click", async () => {
        const ids = tabela.column(0).checkboxes.selected().toArray().join(",");
        if (!ids) return;

        // Tudo ou nada: a API devolve o motivo (403 com o caminho da permissão, 409 com os que estão em uso)
        const resultado = await api_requisicao("DELETE", "/caixa_carrinho/" + ids);
        if (!resultado.ok) {
            if (resultado.status === 409) tabela.ajax.reload(null, false);
            avisarErroApi(resultado, "Não foi possível inativar");
            return;
        }
        toastr["success"]("Caixa(s)/carrinho(s) inativado(s).", "Sucesso");
        tabela.column(0).checkboxes.deselectAll();
        aposAcao();
    });

    // Exporta todos os caixas com os filtros e a ordem atuais da grid
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const [coluna, direcao] = tabela.order()[0] || [1, "asc"];
        const filtros = lerFiltros();
        // Planilha e CSV saem com as colunas e a ordem da grid do usuário; o PDF mantém o layout do relatório
        const extras = { colunas: colunasGrid.atuais.join(",") };
        if (filtros.empresa_id) extras.empresa = $("#filtro_empresa option:selected").text();
        if (filtros.avancado) extras.avancado_texto = filtroAvancado.descricao();
        const params = new URLSearchParams({ ...filtros, ...extras, ordem: ordenacao[coluna] || "codigo", direcao });
        const url = `${window.base_url || ""}/general/boxes/exportar/${formato}?${params}`;

        abrirExportacao({ url, formato, tabela, titulo: $(".tela-cabecalho h1").first().text().trim() });
    });

    $("#filtro_texto").trigger("focus");
});

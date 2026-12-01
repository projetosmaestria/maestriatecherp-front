import { criarListagem } from "./utils/listagem.js";
import { api_get } from "../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { criarPainelDetalhe, ligarPreviaGrid } from "../../helpers/painel_detalhe.js";
import { carregarResumo, desenharResumo } from "./utils/detalhe.js";
import { ligarAcoesTabela } from "./utils/acoes.js";

const CHAVE_FILTROS = "tabelas_preco_filtros";
const CHAVE_AVANCADO = "tabelas_preco_filtro_avancado";
let filtroAvancado = null;

// Filtros rápidos da barra (sem o avançado)
function lerFiltrosRapidos() {
    return { texto: $("#filtro_texto").val().trim(), ativo: $("#filtro_ativo").val() };
}

function lerFiltros() {
    const filtros = lerFiltrosRapidos();
    const avancado = filtroAvancado && filtroAvancado.definicao();
    if (avancado) filtros.avancado = JSON.stringify(avancado);
    return filtros;
}

function guardarFiltros() {
    try {
        sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify(lerFiltrosRapidos()));
        sessionStorage.setItem(CHAVE_AVANCADO, JSON.stringify(filtroAvancado ? filtroAvancado.estado() : null));
    } catch (e) { /* armazenamento indisponível */ }
}

function lerAvancadoSalvo() {
    try { return JSON.parse(sessionStorage.getItem(CHAVE_AVANCADO) || "null"); } catch (e) { return null; }
}

function restaurarFiltros() {
    try {
        const salvos = JSON.parse(sessionStorage.getItem(CHAVE_FILTROS) || "null");
        if (!salvos) return;
        $("#filtro_texto").val(salvos.texto || "");
        $("#filtro_ativo").val(salvos.ativo || "");
    } catch (e) { /* armazenamento indisponível */ }
}

function descreverFiltros(total) {
    const f = lerFiltros();
    const partes = [];
    if (f.ativo) partes.push(f.ativo === "S" ? "ativas" : "inativas");
    if (f.texto) partes.push(`"${f.texto}"`);
    if (f.avancado) partes.push("filtro avançado");
    const qtd = total.toLocaleString("pt-BR");
    const nome = total === 1 ? "tabela" : "tabelas";
    $("#resumo_filtros").text(partes.length ? `${qtd} ${nome} · ${partes.join(" · ")}` : `${qtd} ${nome}`);
}

$(async function () {
    let tabela = null;
    let ordenacao = {};
    const recarregar = () => {
        guardarFiltros();
        if (tabela) tabela.ajax.reload();
    };

    // Filtro avançado: condições com qualquer campo da tabela (inclusive fora da grid), salvas por usuário ou para todos
    filtroAvancado = criarFiltroAvancado({
        tela: "tabelas_preco",
        catalogo: "/tabela_preco_cadastro/filtros",
        nomeSingular: "tabela",
        nomePlural: "tabelas",
        painel: "#painel_filtro_avancado",
        botao: "#btnFiltroAvancado",
        menuSalvos: "#menu_filtros_salvos",
        etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => api_get("/tabela_preco_cadastro/", { ...lerFiltrosRapidos(), avancado: JSON.stringify(definicao), somente_total: 1 })
            .then((r) => (r && r.total !== undefined ? Number(r.total) : null)),
        aoAplicar: recarregar,
    });
    const [, colunasGrid] = await Promise.all([filtroAvancado.restaurar(lerAvancadoSalvo()), carregarColunasGrid("tabelas_preco")]);
    restaurarFiltros();

    const atualizarBotaoRemover = () => {
        const qtd = tabela.column(0).checkboxes.selected().count();
        $("#btnAbrirRemover").prop("disabled", qtd === 0).html(
            `<i class="fas fa-trash-alt mr-1"></i> Remover${qtd ? ` (${qtd})` : " selecionadas"}`
        );
    };

    // Grid com as colunas escolhidas pelo usuário; recriada quando ele muda as colunas
    const montarGrid = () => {
        if (tabela) tabela.destroy();
        ({ tabela, ordenacao } = criarListagem({ getFiltros: lerFiltros, aoCarregar: descreverFiltros, colunas: colunasEscolhidas(colunasGrid) }));
        tabela.on("select deselect draw", atualizarBotaoRemover);
    };
    montarGrid();
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: "tabelas_preco", estado: colunasGrid, aoAplicar: montarGrid }));

    let temporizador = null;
    $("#filtro_texto").on("input", () => {
        clearTimeout(temporizador);
        temporizador = setTimeout(recarregar, 350);
    });
    $("#filtro_ativo").on("change", recarregar);

    $("#btnLimparFiltros").on("click", () => {
        filtroAvancado.limpar();
        $("#filtro_texto").val("");
        $("#filtro_ativo").val("");
        recarregar();
        $("#filtro_texto").trigger("focus");
    });

    // Prévia: o clique na linha abre o painel lateral; duplo clique ou Enter abre o cadastro
    ligarAcoesTabela();
    const painel = criarPainelDetalhe({ chave: "tabelas_preco", carregar: carregarResumo, desenhar: desenharResumo });
    ligarPreviaGrid({
        painel, container: "#datatable-list-price-tables", grid: "#datatable-tabelas-lista", tabela: () => tabela,
        abrir: (codigo) => { location.href = (window.base_url || "") + "/purchase/price_tables/view/" + codigo; },
    });
    // Depois de marcar como padrão/consulta ou duplicar: recarrega a grid e a prévia aberta
    document.addEventListener("tabela-preco-alterada", () => {
        tabela.ajax.reload(null, false);
        if (painel.aberto() && painel.atual()) painel.abrir(painel.atual());
    });

    $("#datatable-list-price-tables").on("change", "#datatable-tabelas-lista input[type=checkbox]", () => setTimeout(atualizarBotaoRemover));

    $("#btnRemover").on("click", async () => {
        const ids = tabela.column(0).checkboxes.selected().toArray().join(",");
        if (!ids) return;
        // A API devolve o motivo (403 com o caminho da permissão, 409 com as tabelas em uso: nenhuma é excluída)
        const resultado = await api_requisicao("DELETE", "/tabela_preco_cadastro/" + ids);
        if (!resultado.ok) {
            avisarErroApi(resultado, "Não foi possível remover");
            return;
        }
        toastr["success"](resultado.dados.message || "Tabela(s) removida(s).", "Sucesso");
        tabela.column(0).checkboxes.deselectAll();
        tabela.ajax.reload(null, false);
    });

    // Exporta todas as tabelas com os filtros e a ordem atuais da grid
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const [coluna, direcao] = tabela.order()[0] || [1, "asc"];
        const filtros = lerFiltros();
        const extras = { colunas: colunasGrid.atuais.join(",") };
        if (filtros.avancado) extras.avancado_texto = filtroAvancado.descricao();
        const params = new URLSearchParams({ ...filtros, ...extras, ordem: ordenacao[coluna] || "descricao", direcao });
        const url = `${window.base_url || ""}/purchase/price_tables/exportar/${formato}?${params}`;
        abrirExportacao({ url, formato, tabela, titulo: $(".tela-cabecalho h1").first().text().trim() });
    });

    $("#filtro_texto").trigger("focus");
});

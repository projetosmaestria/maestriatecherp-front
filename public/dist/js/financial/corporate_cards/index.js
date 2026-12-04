import { criarListagem, escapar, registros } from "./utils/listagem.js";
import { criarPrevia } from "./utils/detalhe.js";
import { ligarAcoes } from "./utils/acoes.js";
import { api_get } from "../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { ligarPreviaGrid } from "../../helpers/painel_detalhe.js";

/*
 * Financeiro > Cartões corporativos > Cartões: cartões de crédito da empresa (a pagar) com limite, usado, disponível,
 * fatura aberta e portadores; filtros na tela, colunas, filtro avançado, exclusão em lote (tudo ou nada), prévia,
 * "Mais ações" e exportação.
 */

const TELA = "cartoes_corporativos";
const CHAVE_FILTROS = `${TELA}_filtros`;
const CHAVE_AVANCADO = `${TELA}_filtro_avancado`;
const PADRAO = () => ({ texto: "", filial: "", ativo: "S" });
let filtroAvancado = null;

function lerFiltrosRapidos() {
    return {
        texto: $("#filtro_texto").val().trim(),
        filial: $("#filtro_filial").val() || "",
        ativo: $("#filtro_ativo").val() || "",
    };
}

function lerFiltros() {
    const filtros = lerFiltrosRapidos();
    const avancado = filtroAvancado && filtroAvancado.definicao();
    if (avancado) filtros.avancado = JSON.stringify(avancado);
    return filtros;
}

function aplicarFiltros(f) {
    $("#filtro_texto").val(f.texto || "");
    $("#filtro_filial").val(f.filial || "");
    if ($("#filtro_filial").val() === null) $("#filtro_filial").val("");
    $("#filtro_ativo").val(f.ativo ?? "S");
    if ($("#filtro_ativo").val() === null) $("#filtro_ativo").val("S");
    $("#filtro_ativo").trigger("change.segmentos");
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

function filtrosSalvos() {
    try { return JSON.parse(sessionStorage.getItem(CHAVE_FILTROS) || "null"); } catch (e) { return null; }
}

function descreverFiltros(total) {
    const f = lerFiltros();
    const partes = [];
    if (f.filial) partes.push($("#filtro_filial option:selected").text());
    if (f.ativo) partes.push(f.ativo === "S" ? "ativos" : "inativos");
    if (f.texto) partes.push(`"${f.texto}"`);
    if (f.avancado) partes.push("filtro avançado");
    const qtd = total.toLocaleString("pt-BR");
    const nome = total === 1 ? "cartão" : "cartões";
    $("#resumo_filtros").text(partes.length ? `${qtd} ${nome} · ${partes.join(" · ")}` : `${qtd} ${nome}`);
}

/** Empresas liberadas ao usuário (opções do catálogo do filtro avançado). */
async function carregarEmpresas() {
    const r = await api_get("/cartao_corporativo/filtros").catch(() => null);
    const campo = r && Array.isArray(r.campos) ? r.campos.find((c) => c.campo === "empresa") : null;
    (campo && campo.opcoes ? campo.opcoes : []).forEach((o) => $("#filtro_filial").append(`<option value="${escapar(o.valor)}">${escapar(o.texto)}</option>`));
}

/** Cartões que não podem ser excluídos (409 da API): nenhum dos selecionados foi excluído. */
function avisarBloqueados(resultado) {
    const itens = (resultado.dados && resultado.dados.erros) || [];
    return Swal.fire({
        icon: "warning",
        title: "Nenhum cartão foi excluído",
        html: `<p class="text-left">Cartão com compras ou faturas não é excluído: inative-o (Editar &gt; Ativo). Desmarque estes e exclua os demais:</p>`
            + (itens.length ? `<ul class="text-left small">${itens.map((t) => `<li>${escapar(t)}</li>`).join("")}</ul>` : `<p class="text-left small">${escapar(resultado.mensagem)}</p>`),
        confirmButtonColor: "#06afa8",
        confirmButtonText: "Entendi",
    });
}

$(async function () {
    await carregarEmpresas();
    aplicarFiltros(filtrosSalvos() || PADRAO());
    let tabela = null;
    let ordenacao = {};
    const recarregar = () => {
        guardarFiltros();
        if (tabela) tabela.ajax.reload(null, false);
    };

    filtroAvancado = criarFiltroAvancado({
        tela: TELA,
        catalogo: "/cartao_corporativo/filtros",
        nomeSingular: "cartão",
        nomePlural: "cartões",
        painel: "#painel_filtro_avancado",
        botao: "#btnFiltroAvancado",
        menuSalvos: "#menu_filtros_salvos",
        etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => api_get("/cartao_corporativo/", { ...lerFiltrosRapidos(), avancado: JSON.stringify(definicao), somente_total: 1 })
            .then((r) => (r && r.total !== undefined ? Number(r.total) : null)),
        aoAplicar: recarregar,
    });
    const [, colunasGrid] = await Promise.all([filtroAvancado.restaurar(lerAvancadoSalvo()), carregarColunasGrid(TELA)]);

    const atualizarBotaoRemover = () => {
        const qtd = tabela.column(0).checkboxes.selected().count();
        $("#btnAbrirRemover").prop("disabled", qtd === 0).html(`<i class="fas fa-trash-alt mr-1"></i> Remover${qtd ? ` (${qtd})` : " selecionados"}`);
    };

    const montarGrid = () => {
        if (tabela) tabela.destroy();
        ({ tabela, ordenacao } = criarListagem({ getFiltros: lerFiltros, aoCarregar: descreverFiltros, colunas: colunasEscolhidas(colunasGrid) }));
        tabela.on("select deselect draw", atualizarBotaoRemover);
    };
    montarGrid();
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: TELA, estado: colunasGrid, aoAplicar: montarGrid }));

    // Prévia: clique na linha abre ao lado; duplo clique ou Enter abre o cartão
    const previa = criarPrevia();
    const abrirCartao = (id) => { location.href = `${window.base_url || ""}/financial/corporate_cards/view/${id}`; };
    ligarPreviaGrid({ painel: previa, container: "#grid-lista", grid: "#datatable-cartoes-lista", tabela: () => tabela, abrir: abrirCartao });
    ligarAcoes({ registro: (id) => registros.get(String(id)), recarregar });

    let temporizador = null;
    $("#filtro_texto").on("input", () => {
        clearTimeout(temporizador);
        temporizador = setTimeout(recarregar, 350);
    });
    $("#filtro_filial, #filtro_ativo").on("change", recarregar);

    $("#btnLimparFiltros").on("click", () => {
        filtroAvancado.limpar();
        aplicarFiltros(PADRAO());
        recarregar();
        $("#filtro_texto").trigger("focus");
    });

    $("#grid-lista").on("change", "#datatable-cartoes-lista input[type=checkbox]", () => setTimeout(atualizarBotaoRemover));

    // Exclusão dos selecionados: tudo ou nada (cartão com compras ou faturas responde 409 com a lista)
    $("#btnRemover").on("click", async () => {
        const ids = tabela.column(0).checkboxes.selected().toArray();
        if (!ids.length) return;
        const resultado = await api_requisicao("DELETE", "/cartao_corporativo/" + ids.join(","));
        if (!resultado.ok) {
            if (resultado.status === 409) return avisarBloqueados(resultado);
            avisarErroApi(resultado, "Não foi possível excluir");
            return;
        }
        toastr["success"](resultado.mensagem || "Cartão(ões) excluído(s).", "Sucesso");
        tabela.column(0).checkboxes.deselectAll();
        previa.fechar();
        tabela.ajax.reload(null, false);
    });

    // Exporta todos os cartões com os filtros e a ordem atuais da grid
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const [coluna, direcao] = tabela.order()[0] || [1, "asc"];
        const filtros = lerFiltros();
        const extras = { colunas: colunasGrid.atuais.join(","), filial_texto: filtros.filial ? $("#filtro_filial option:selected").text() : "" };
        if (filtros.avancado) extras.avancado_texto = filtroAvancado.descricao();
        const params = new URLSearchParams({ ...filtros, ...extras, ordem: ordenacao[coluna] || "descricao", direcao });
        const url = `${window.base_url || ""}/financial/corporate_cards/exportar/${formato}?${params}`;
        abrirExportacao({ url, formato, tabela, titulo: $(".tela-cabecalho h1").first().text().trim() });
    });

    $("#filtro_texto").trigger("focus");
});

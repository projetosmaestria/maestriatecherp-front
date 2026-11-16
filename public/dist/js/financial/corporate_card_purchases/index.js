import { criarListagem, registros } from "./utils/listagem.js";
import { criarPrevia, nomes } from "./utils/detalhe.js";
import { ligarAcoes, excluirCompras, CHAVE } from "./utils/acoes.js";
import { api_get } from "../../helpers/api/get.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { ligarPreviaGrid } from "../../helpers/painel_detalhe.js";

/*
 * Financeiro > Cartões corporativos > Compras: compras à vista e parceladas nos cartões da empresa, com filtros na tela
 * (busca, cartão, período, situação, comprovante), filtro avançado, colunas, exclusão em lote (tudo ou nada), prévia,
 * Mais ações e exportação. Sem a permissão 1035.10 a API devolve só as compras do próprio portador (aviso na tela).
 * Filtros guardados em sessionStorage com a chave cartoes_corporativos_compras_filtros / _filtro_avancado (a tela de
 * Cartões abre esta já filtrada pelo cartão por elas: filtros.cartao ou a condição "cartao" do filtro avançado).
 */

const CHAVE_FILTROS = `${CHAVE}_filtros`;
const CHAVE_AVANCADO = `${CHAVE}_filtro_avancado`;
const moeda = (v) => (Number(v) || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const PADRAO = () => ({ texto: "", cartao: "", data_inicial: "", data_final: "", situacao: "", comprovante: "" });
let filtroAvancado = null;

function lerFiltrosRapidos() {
    return {
        texto: $("#filtro_texto").val().trim(),
        cartao: $("#filtro_cartao").val() || "",
        data_inicial: $("#filtro_data_inicial").val() || "",
        data_final: $("#filtro_data_final").val() || "",
        situacao: $("#filtro_situacao").val() || "",
        comprovante: $("#filtro_comprovante").val() || "",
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
    $("#filtro_data_inicial").val(f.data_inicial || "");
    $("#filtro_data_final").val(f.data_final || "");
    ["cartao", "situacao", "comprovante"].forEach((c) => {
        $(`#filtro_${c}`).val(f[c] || "");
        if ($(`#filtro_${c}`).val() === null) $(`#filtro_${c}`).val("");
    });
}

function guardarFiltros() {
    try {
        sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify(lerFiltrosRapidos()));
        sessionStorage.setItem(CHAVE_AVANCADO, JSON.stringify(filtroAvancado ? filtroAvancado.estado() : null));
    } catch (e) { /* armazenamento indisponível */ }
}

function lerSalvo(chave) {
    try { return JSON.parse(sessionStorage.getItem(chave) || "null"); } catch (e) { return null; }
}

function descreverFiltros(total, resposta) {
    const f = lerFiltros();
    const partes = [];
    if (f.data_inicial || f.data_final) {
        const br = (d) => d.split("-").reverse().join("/");
        partes.push(f.data_inicial && f.data_final ? `${br(f.data_inicial)} a ${br(f.data_final)}` : f.data_inicial ? `desde ${br(f.data_inicial)}` : `até ${br(f.data_final)}`);
    }
    if (f.cartao) partes.push($("#filtro_cartao option:selected").text());
    if (f.situacao) partes.push($("#filtro_situacao option:selected").text().toLowerCase());
    if (f.comprovante) partes.push(f.comprovante === "S" ? "com comprovante" : "sem comprovante");
    if (f.texto) partes.push(`"${f.texto}"`);
    if (f.avancado) partes.push("filtro avançado");
    const qtd = total.toLocaleString("pt-BR");
    const soma = resposta && resposta.soma !== undefined ? ` · ${moeda(resposta.soma)}` : "";
    $("#resumo_filtros").text(`${qtd} ${total === 1 ? "compra" : "compras"}${soma}${partes.length ? ` · ${partes.join(" · ")}` : ""}`);
    $("#aviso_restrito").toggleClass("d-none", !(resposta && resposta.restrito_ao_portador));
}

/** Opções de cartão, plano e centro do catálogo do filtro avançado (o select de cartão e os nomes da prévia). */
async function carregarOpcoes() {
    const cat = await api_get("/cartao_corporativo/compras/filtros").catch(() => null);
    const campos = cat && Array.isArray(cat.campos) ? cat.campos : [];
    const opcoes = (campo) => (campos.find((c) => c.campo === campo) || {}).opcoes || [];
    const $sel = $("#filtro_cartao");
    opcoes("cartao").forEach((o) => $sel.append(new Option(o.texto, o.valor)));
    opcoes("plano").forEach((o) => nomes.plano.set(String(o.valor), o.texto));
    opcoes("centro").forEach((o) => nomes.centro.set(String(o.valor), o.texto));
}

$(async function () {
    await carregarOpcoes();
    // A tela de Cartões abre esta com o cartão (filtros) ou o filtro avançado pelo cartão
    aplicarFiltros(lerSalvo(CHAVE_FILTROS) || PADRAO());
    let tabela = null;
    let ordenacao = {};
    const recarregar = () => {
        guardarFiltros();
        if (tabela) tabela.ajax.reload(null, false);
    };

    filtroAvancado = criarFiltroAvancado({
        tela: "cartoes_corporativos_compras",
        catalogo: "/cartao_corporativo/compras/filtros",
        nomeSingular: "compra",
        nomePlural: "compras",
        painel: "#painel_filtro_avancado",
        botao: "#btnFiltroAvancado",
        menuSalvos: "#menu_filtros_salvos",
        etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => api_get("/cartao_corporativo/compras", { ...lerFiltrosRapidos(), avancado: JSON.stringify(definicao), somente_total: 1 })
            .then((r) => (r && r.total !== undefined ? Number(r.total) : null)),
        aoAplicar: recarregar,
    });
    const [, colunasGrid] = await Promise.all([filtroAvancado.restaurar(lerSalvo(CHAVE_AVANCADO)), carregarColunasGrid("cartoes_corporativos_compras")]);

    const atualizarBotaoRemover = () => {
        const qtd = tabela.column(0).checkboxes.selected().count();
        $("#btnAbrirRemover").prop("disabled", qtd === 0).html(`<i class="fas fa-trash-alt mr-1"></i> Remover${qtd ? ` (${qtd})` : " selecionadas"}`);
    };

    const montarGrid = () => {
        if (tabela) tabela.destroy();
        ({ tabela, ordenacao } = criarListagem({ getFiltros: lerFiltros, aoCarregar: descreverFiltros, colunas: colunasEscolhidas(colunasGrid) }));
        tabela.on("select deselect draw", atualizarBotaoRemover);
    };
    montarGrid();
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: "cartoes_corporativos_compras", estado: colunasGrid, aoAplicar: montarGrid }));

    // Prévia: clique na linha abre ao lado; duplo clique ou Enter abre a compra
    const previa = criarPrevia();
    const abrirCompra = (codigo) => { location.href = `${window.base_url || ""}/financial/corporate_card_purchases/view/${codigo}`; };
    ligarPreviaGrid({ painel: previa, container: "#grid-lista", grid: "#datatable-compras-cartao", tabela: () => tabela, abrir: abrirCompra });
    ligarAcoes({ registro: (codigo) => registros.get(String(codigo)), recarregar: () => { previa.fechar(); tabela.ajax.reload(null, false); } });

    let temporizador = null;
    $("#filtro_texto").on("input", () => {
        clearTimeout(temporizador);
        temporizador = setTimeout(recarregar, 350);
    });
    $("#filtro_cartao, #filtro_data_inicial, #filtro_data_final, #filtro_situacao, #filtro_comprovante").on("change", recarregar);

    $("#btnLimparFiltros").on("click", () => {
        filtroAvancado.limpar();
        aplicarFiltros(PADRAO());
        recarregar();
        $("#filtro_texto").trigger("focus");
    });

    $("#grid-lista").on("change", "#datatable-compras-cartao input[type=checkbox]", () => setTimeout(atualizarBotaoRemover));

    // Exclusão das selecionadas: tudo ou nada (409 com o motivo de cada uma)
    $("#btnRemover").on("click", async () => {
        const ids = tabela.column(0).checkboxes.selected().toArray();
        if (!ids.length) return;
        if (!(await excluirCompras(ids))) return;
        tabela.column(0).checkboxes.deselectAll();
        previa.fechar();
        tabela.ajax.reload(null, false);
    });

    // Exporta todas as compras com os filtros e a ordem atuais da grid
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const [coluna, direcao] = tabela.order()[0] || [1, "desc"];
        const filtros = lerFiltros();
        const extras = { colunas: colunasGrid.atuais.join(","), cartao_texto: filtros.cartao ? $("#filtro_cartao option:selected").text() : "" };
        if (filtros.avancado) extras.avancado_texto = filtroAvancado.descricao();
        const params = new URLSearchParams({ ...filtros, ...extras, ordem: ordenacao[coluna] || "data", direcao });
        const url = `${window.base_url || ""}/financial/corporate_card_purchases/exportar/${formato}?${params}`;
        abrirExportacao({ url, formato, tabela, titulo: $(".tela-cabecalho h1").first().text().trim() });
    });

    $("#filtro_texto").trigger("focus");
});

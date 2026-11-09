import { criarListagem, registros, escapar, qtd } from "./utils/listagem.js";
import { criarPrevia, abrirRastreio } from "./utils/detalhe.js";
import { ligarAcoes } from "./utils/acoes.js";
import { api_get } from "../../helpers/api/get.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { ligarPreviaGrid } from "../../helpers/painel_detalhe.js";
import { janela, tabela as tabelaHtml, condicaoEm, base } from "../../helpers/acoes_registro.js";

/*
 * Compras > Estoque > Lotes e séries: saldo por lote/série e setor, validade, rastreio (prévia) e divergências entre o
 * saldo do produto e a soma dos lotes. Somente consulta: os lotes nascem e se movimentam pelas notas.
 */

const CHAVE_FILTROS = "lotes_series_filtros";
const CHAVE_AVANCADO = "lotes_series_filtro_avancado";
const PADRAO = () => ({ texto: "", setor: "", saldo: "com_saldo", validade: "", divergencia: "" });
let filtroAvancado = null;

function lerFiltrosRapidos() {
    return {
        texto: $("#filtro_texto").val().trim(),
        setor: $("#filtro_setor").val() || "",
        saldo: $("#filtro_saldo").val() || "com_saldo",
        validade: $("#filtro_validade").val() || "",
        divergencia: $("#filtro_divergencia").val() || "",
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
    ["setor", "saldo", "validade", "divergencia"].forEach((c) => {
        $(`#filtro_${c}`).val(f[c] || PADRAO()[c]);
        if ($(`#filtro_${c}`).val() === null) $(`#filtro_${c}`).val(PADRAO()[c]);
        $(`#filtro_${c}`).trigger("change.segmentos");
    });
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
    let salvos = null;
    try { salvos = JSON.parse(sessionStorage.getItem(CHAVE_FILTROS) || "null"); } catch (e) { salvos = null; }
    aplicarFiltros({ ...PADRAO(), ...(salvos || {}) });
}

function descreverFiltros(total) {
    const f = lerFiltros();
    const partes = [$("#filtro_saldo option:selected").text().toLowerCase()];
    if (f.setor) partes.push($("#filtro_setor option:selected").text());
    if (f.validade) partes.push($("#filtro_validade option:selected").text().toLowerCase());
    if (f.divergencia) partes.push("com divergência");
    if (f.texto) partes.push(`"${f.texto}"`);
    if (f.avancado) partes.push("filtro avançado");
    const nome = total === 1 ? "lote/série" : "lotes/séries";
    $("#resumo_filtros").text(`${total.toLocaleString("pt-BR")} ${nome} · ${partes.join(" · ")}`);
}

/** Divergências produto × lotes (saldo do setor diferente da soma dos lotes), com o atalho para os lotes do produto. */
async function carregarDivergencias() {
    const r = await api_get("/lotes_series/divergencias").catch(() => null);
    const lista = r && Array.isArray(r.data) ? r.data : [];
    $("#qtd_divergencias").text(lista.length || "").toggleClass("d-none", !lista.length);
    return lista;
}

async function mostrarDivergencias(filtrarProduto) {
    const $m = janela("Divergências produto × lotes", "Setores em que o saldo do produto é diferente da soma dos lotes", "modal-lg");
    const lista = await carregarDivergencias();
    $m.find(".modal-body").html(`
        <p class="ajuda mt-0">Aparecem quando o estoque do produto mudou sem informar os lotes (por exemplo, uma transferência ou acerto feito sem lotes no desktop).
            Corrija pelo acerto de estoque informando os lotes. Nada é corrigido automaticamente.</p>
        ${tabelaHtml([["Produto"], ["Setor"], ["Saldo do produto", true], ["Soma dos lotes", true], ["Diferença", true], [""]],
            lista.map((d) => `<tr><td><div class="grid-titulo">${escapar(d.descricao)}</div><div class="grid-subtitulo">${escapar(d.produto)}</div></td>
                <td>${escapar(d.setor_nome)}</td><td class="text-right">${qtd(d.saldo_produto)}</td><td class="text-right">${qtd(d.soma_lotes)}</td>
                <td class="text-right text-danger font-weight-bold">${qtd(d.diferenca)}</td>
                <td class="text-right"><button type="button" class="btn btn-sm btn-light border" data-lotes-produto="${escapar(d.produto)}" data-texto="${escapar(`${d.produto} - ${d.descricao}`)}">Lotes</button></td></tr>`),
            "Nenhuma divergência: em todos os setores o saldo dos produtos confere com a soma dos lotes.")}`);
    $m.on("click", "[data-lotes-produto]", function () {
        $m.modal("hide");
        filtrarProduto($(this).data("lotes-produto"), $(this).data("texto"));
    });
}

$(async function () {
    restaurarFiltros();
    let tabela = null;
    let ordenacao = {};
    const recarregar = () => {
        guardarFiltros();
        if (tabela) tabela.ajax.reload(null, false);
    };

    filtroAvancado = criarFiltroAvancado({
        tela: "lotes_series",
        catalogo: "/lotes_series/filtros",
        nomeSingular: "lote/série",
        nomePlural: "lotes/séries",
        painel: "#painel_filtro_avancado",
        botao: "#btnFiltroAvancado",
        menuSalvos: "#menu_filtros_salvos",
        etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => api_get("/lotes_series/", { ...lerFiltrosRapidos(), avancado: JSON.stringify(definicao), somente_total: 1 })
            .then((r) => (r && r.total !== undefined ? Number(r.total) : null)),
        aoAplicar: recarregar,
    });
    const [, colunasGrid] = await Promise.all([filtroAvancado.restaurar(lerAvancadoSalvo()), carregarColunasGrid("lotes_series")]);

    const montarGrid = () => {
        if (tabela) tabela.destroy();
        ({ tabela, ordenacao } = criarListagem({ getFiltros: lerFiltros, aoCarregar: descreverFiltros, colunas: colunasEscolhidas(colunasGrid) }));
    };
    montarGrid();
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: "lotes_series", estado: colunasGrid, aoAplicar: montarGrid }));

    // Prévia: clique na linha abre o rastreio ao lado; duplo clique ou Enter abre o rastreio completo
    const previa = criarPrevia();
    ligarPreviaGrid({ painel: previa, container: "#grid-lista", grid: "#datatable-lotes-lista", tabela: () => tabela, abrir: abrirRastreio });
    $("#grid-lista").on("click", ".btn-ver-lote", function () { previa.abrir(String($(this).data("codigo"))); });

    // Todos os lotes de um produto: filtro avançado pelo produto, com saldo ou não
    const filtrarProduto = async (produto, texto) => {
        await filtroAvancado.restaurar({ aplicado: condicaoEm("produto", produto, texto), carregado: null });
        aplicarFiltros({ ...PADRAO(), saldo: "todos" });
        previa.fechar();
        recarregar();
    };
    ligarAcoes({ registro: (codigo) => registros.get(String(codigo)), abrirPrevia: (codigo) => previa.abrir(String(codigo)), filtrarProduto });

    carregarDivergencias();
    $("#btnDivergencias").on("click", () => mostrarDivergencias(filtrarProduto));

    let temporizador = null;
    $("#filtro_texto").on("input", () => {
        clearTimeout(temporizador);
        temporizador = setTimeout(recarregar, 350);
    });
    $("#filtro_setor, #filtro_saldo, #filtro_validade, #filtro_divergencia").on("change", recarregar);

    $("#btnLimparFiltros").on("click", () => {
        filtroAvancado.limpar();
        aplicarFiltros(PADRAO());
        recarregar();
        $("#filtro_texto").trigger("focus");
    });

    // Exporta todos os lotes com os filtros e a ordem atuais da grid
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const [coluna, direcao] = tabela.order()[0] || [1, "asc"];
        const filtros = lerFiltros();
        const extras = { colunas: colunasGrid.atuais.join(","), setor_texto: filtros.setor ? $("#filtro_setor option:selected").text() : "" };
        if (filtros.avancado) extras.avancado_texto = filtroAvancado.descricao();
        const params = new URLSearchParams({ ...filtros, ...extras, ordem: ordenacao[coluna] || "validade", direcao });
        const url = `${base()}/purchase/lot_series/exportar/${formato}?${params}`;
        abrirExportacao({ url, formato, tabela, titulo: $(".tela-cabecalho h1").first().text().trim() });
    });

    // Link do Log de usuário (Parâmetros > Log de usuário): ?abrir=<código do lote>
    const abrir = new URLSearchParams(location.search).get("abrir");
    if (abrir) previa.abrir(String(abrir));

    $("#filtro_texto").trigger("focus");
});

import { criarListagem } from "./listagem.js";
import { api_get } from "../../helpers/api/get.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";

/*
 * Shopping > Cadastros > Histórico de boxes: só consulta, com filtros na tela (tipo, período, empresa do box), filtro
 * avançado, colunas escolhidas e exportação dos selecionados ou de todos os filtrados. Abre do início do ano até hoje.
 */

const TELA = "historico_boxes";
const CHAVE_FILTROS = "historico_boxes_filtros";
const CHAVE_AVANCADO = "historico_boxes_filtro_avancado";
// Como a consulta do desktop abre: do primeiro dia do ano até hoje
const hoje = () => new Date().toLocaleDateString("sv-SE");
const inicioDoAno = () => `${hoje().slice(0, 4)}-01-01`;
const SELETORES = { tipo: "#filtro_tipo", inicio: "#filtro_inicio", fim: "#filtro_fim", filial: "#filtro_filial" };
let filtroAvancado = null;

// Filtros rápidos da barra (sem o avançado)
function lerFiltrosRapidos() {
    const filtros = { texto: $("#filtro_texto").val().trim() };
    Object.entries(SELETORES).forEach(([campo, seletor]) => { if ($(seletor).val()) filtros[campo] = $(seletor).val(); });
    return filtros;
}

function lerFiltros() {
    const filtros = lerFiltrosRapidos();
    const avancado = filtroAvancado && filtroAvancado.definicao();
    if (avancado) filtros.avancado = JSON.stringify(avancado);
    return filtros;
}

function guardarFiltros() {
    try {
        sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify({ inicio: "", fim: "", ...lerFiltrosRapidos() }));
        sessionStorage.setItem(CHAVE_AVANCADO, JSON.stringify(filtroAvancado ? filtroAvancado.estado() : null));
    } catch (e) { /* armazenamento indisponível */ }
}

function lerAvancadoSalvo() {
    try { return JSON.parse(sessionStorage.getItem(CHAVE_AVANCADO) || "null"); } catch (e) { return null; }
}

function filtrosPadrao() {
    $("#filtro_texto").val("");
    Object.values(SELETORES).forEach((s) => $(s).val(""));
    $("#filtro_inicio").val(inicioDoAno());
    $("#filtro_fim").val(hoje());
}

function restaurarFiltros() {
    filtrosPadrao();
    try {
        const salvos = JSON.parse(sessionStorage.getItem(CHAVE_FILTROS) || "null");
        if (!salvos) return;
        $("#filtro_texto").val(salvos.texto || "");
        Object.entries(SELETORES).forEach(([campo, seletor]) => {
            const valor = String(salvos[campo] || "");
            if ($(seletor).is("select")) {
                // Valor que deixou de existir (ex.: empresa não liberada) volta para o padrão
                $(seletor).val($(seletor).find("option").filter((_, o) => o.value === valor).length ? valor : "");
            } else {
                $(seletor).val(/^\d{4}-\d{2}-\d{2}$/.test(valor) ? valor : "");
            }
        });
    } catch (e) { /* armazenamento indisponível */ }
}

const dataBr = (d) => d.split("-").reverse().join("/");

function descreverFiltros({ total }) {
    const f = lerFiltros();
    const partes = [];
    if (f.texto) partes.push(`"${f.texto}"`);
    if (f.tipo) partes.push($("#filtro_tipo option:selected").text());
    if (f.inicio || f.fim) partes.push([f.inicio && `de ${dataBr(f.inicio)}`, f.fim && `até ${dataBr(f.fim)}`].filter(Boolean).join(" "));
    if (f.filial) partes.push($("#filtro_filial option:selected").text());
    if (f.avancado) partes.push("filtro avançado");
    const qtd = total.toLocaleString("pt-BR");
    $("#resumo_filtros").text([`${qtd} ${total === 1 ? "registro" : "registros"}`, ...partes].join(" · "));
}

/** Empresas liberadas (filtro "Empresa"). */
async function carregarOpcoes() {
    const resposta = await api_get("/box_historico/opcoes").catch(() => null);
    const empresas = resposta && Array.isArray(resposta.empresas) ? resposta.empresas : [];
    empresas.forEach((e) => $("#filtro_filial").append(new Option(`${e.filial} - ${e.nome}`, e.filial)));
}

$(async function () {
    let tabela = null;
    let ordenacao = {};
    const selecionados = () => (tabela ? tabela.column(0).checkboxes.selected().toArray().map(String) : []);

    // Filtro avançado: condições com qualquer campo do histórico e do box (inclusive fora da grid), salvas por usuário ou para todos
    filtroAvancado = criarFiltroAvancado({
        tela: TELA,
        catalogo: "/box_historico/filtros",
        nomeSingular: "registro",
        nomePlural: "registros",
        painel: "#painel_filtro_avancado",
        botao: "#btnFiltroAvancado",
        menuSalvos: "#menu_filtros_salvos",
        etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => api_get("/box_historico/", { ...lerFiltrosRapidos(), avancado: JSON.stringify(definicao), somente_total: 1 })
            .then((r) => (r && r.total !== undefined ? Number(r.total) : null)),
        aoAplicar: () => { guardarFiltros(); if (tabela) tabela.ajax.reload(); },
    });
    const [, colunasGrid] = await Promise.all([filtroAvancado.restaurar(lerAvancadoSalvo()), carregarColunasGrid(TELA), carregarOpcoes()]);
    restaurarFiltros();

    /** URL da exportação com os filtros e a ordem atuais da grid (e os selecionados). */
    const urlExportacao = (formato, extras = {}) => {
        const [coluna, direcao] = tabela.order()[0] || [1, "desc"];
        const filtros = lerFiltros();
        const complemento = { colunas: colunasGrid.atuais.join(","), ...extras };
        if (filtros.avancado) complemento.avancado_texto = filtroAvancado.descricao();
        if (filtros.filial) complemento.filial_nome = $("#filtro_filial option:selected").text();
        const params = new URLSearchParams({ ...filtros, ...complemento, ordem: ordenacao[coluna] || "data", direcao });
        return `${window.base_url || ""}/realty/box_history/exportar/${formato}?${params}`;
    };

    // Grid com as colunas escolhidas pelo usuário; recriada quando ele muda as colunas
    const montarGrid = () => {
        if (tabela) tabela.destroy();
        ({ tabela, ordenacao } = criarListagem({ getFiltros: lerFiltros, aoCarregar: descreverFiltros, colunas: colunasEscolhidas(colunasGrid) }));
    };
    montarGrid();
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: TELA, estado: colunasGrid, aoAplicar: montarGrid }));

    let temporizador = null;
    $("#filtro_texto").on("input", () => {
        clearTimeout(temporizador);
        temporizador = setTimeout(() => { guardarFiltros(); tabela.ajax.reload(); }, 350);
    });
    $(Object.values(SELETORES).join(", ")).on("change", () => { guardarFiltros(); tabela.ajax.reload(); });

    $("#btnLimparFiltros").on("click", () => {
        filtroAvancado.limpar();
        filtrosPadrao();
        guardarFiltros();
        tabela.ajax.reload();
        $("#filtro_texto").trigger("focus");
    });

    // Exporta os registros selecionados ou, sem seleção, todos os filtrados, na ordem atual da grid
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        // Planilha e CSV saem com as colunas e a ordem da grid do usuário; o PDF mantém o layout do relatório
        const ids = selecionados();
        abrirExportacao({ url: urlExportacao(formato, ids.length ? { ids: ids.join(",") } : {}), formato, ...(ids.length ? { total: ids.length } : { tabela }), titulo: $(".tela-cabecalho h1").first().text().trim() });
    });

    $("#filtro_texto").trigger("focus");
});

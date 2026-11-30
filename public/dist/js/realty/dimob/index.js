import { criarListagem } from "./utils/listagem.js";
import { carregarResumo, desenharResumo } from "./utils/detalhe.js";
import { ligarAcoes, lembrar, registro, urlInforme } from "./utils/acoes.js";
import { api_get } from "../../helpers/api/get.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { criarPainelDetalhe, ligarPreviaGrid } from "../../helpers/painel_detalhe.js";
import { buscarFornecedor, textoFornecedor } from "../../helpers/buscas/fornecedor.js";
import { buscarCliente, textoCliente } from "../../helpers/buscas/cliente.js";
import { buscarImovel, textoImovel } from "../../helpers/buscas/imovel.js";
import { avisoPermissao } from "../../helpers/permissao.js";
import { moeda } from "../../helpers/acoes_registro.js";

/*
 * Imobiliária > Imposto de renda > Consulta Dimob (desktop: u_consultaDimob.pas): pares proprietário × locatário de cada
 * locação no ano, com os totais da Dimob e do informe. Filtros na tela (busca, ano-calendário — o ano passado, como o
 * desktop —, empresa, proprietário, locatário e imóvel), filtro avançado, colunas escolhidas, prévia lateral com os meses,
 * menu "Mais ações" e exportação. "Informe" com os selecionados abre o informe do proprietário (todos do mesmo).
 */

const TELA = "consulta_dimob";
const CHAVE_FILTROS = "consulta_dimob_filtros";
const CHAVE_AVANCADO = "consulta_dimob_filtro_avancado";
const SELETORES = { ano: "#filtro_ano", filial: "#filtro_filial", proprietario: "#filtro_proprietario", locatario: "#filtro_locatario", imovel: "#filtro_imovel" };
const BOTOES = { proprietario: "Proprietario", locatario: "Locatario", imovel: "Imovel" };
let filtroAvancado = null;
let anoPadrao = String(new Date().getFullYear() - 1);

function lerFiltrosRapidos() {
    const filtros = { texto: $("#filtro_texto").val().trim() };
    Object.entries(SELETORES).forEach(([campo, seletor]) => { if ($(seletor).val() !== "" && $(seletor).val() !== null) filtros[campo] = $(seletor).val(); });
    return filtros;
}

function lerFiltros() {
    const filtros = lerFiltrosRapidos();
    const avancado = filtroAvancado && filtroAvancado.definicao();
    if (avancado) filtros.avancado = JSON.stringify(avancado);
    return filtros;
}

function mostrar(campo, codigo, texto) {
    $(`#filtro_${campo}`).val(codigo || "");
    $(`#filtro_${campo}_texto`).val(codigo ? texto : "");
    $(`#btnLimpar${BOTOES[campo]}`).toggleClass("d-none", !codigo);
}

function guardarFiltros() {
    try {
        const salvos = { texto: $("#filtro_texto").val().trim() };
        Object.entries(SELETORES).forEach(([campo, seletor]) => { salvos[campo] = $(seletor).val() || ""; });
        Object.keys(BOTOES).forEach((c) => { salvos[`${c}_texto`] = $(`#filtro_${c}_texto`).val(); });
        sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify(salvos));
        sessionStorage.setItem(CHAVE_AVANCADO, JSON.stringify(filtroAvancado ? filtroAvancado.estado() : null));
    } catch (e) { /* armazenamento indisponível */ }
}

function lerAvancadoSalvo() {
    try { return JSON.parse(sessionStorage.getItem(CHAVE_AVANCADO) || "null"); } catch (e) { return null; }
}

function filtrosPadrao() {
    $("#filtro_texto").val("");
    $("#filtro_filial").val("");
    $("#filtro_ano").val(anoPadrao);
    Object.keys(BOTOES).forEach((c) => mostrar(c, "", ""));
}

function restaurarFiltros() {
    filtrosPadrao();
    try {
        const salvos = JSON.parse(sessionStorage.getItem(CHAVE_FILTROS) || "null");
        if (!salvos) return;
        $("#filtro_texto").val(salvos.texto || "");
        const valor = String(salvos.filial ?? "");
        $("#filtro_filial").val($("#filtro_filial option").filter((_, o) => o.value === valor).length ? valor : "");
        $("#filtro_ano").val(/^\d{4}$/.test(String(salvos.ano || "")) ? salvos.ano : (salvos.ano === "" ? "" : anoPadrao));
        Object.keys(BOTOES).forEach((c) => mostrar(c, /^\d+$/.test(String(salvos[c] || "")) ? salvos[c] : "", salvos[`${c}_texto`] || ""));
    } catch (e) { /* armazenamento indisponível */ }
}

function descreverFiltros({ total, totais }) {
    const f = lerFiltros();
    const partes = [];
    if (f.ano) partes.push(`ano-calendário ${f.ano}`);
    if (f.texto) partes.push(`"${f.texto}"`);
    if (f.filial) partes.push($("#filtro_filial option:selected").text());
    Object.keys(BOTOES).forEach((c) => { if (f[c]) partes.push($(`#filtro_${c}_texto`).val()); });
    if (f.avancado) partes.push("filtro avançado");
    $("#resumo_filtros").text(`${total.toLocaleString("pt-BR")} ${total === 1 ? "registro" : "registros"}${partes.length ? ` · ${partes.join(" · ")}` : ""}`);
    $("#totais_dimob").html(total
        ? `<span title="Somas dos registros filtrados">Aluguel (Dimob): <b class="grid-numero">${moeda(totais.aluguel_dimob)}</b> · Rendimento: <b class="grid-numero">${moeda(totais.base_informe)}</b>
            · I.R. retido: <b class="grid-numero">${moeda(totais.ir_informe)}</b> · ${Number(totais.proprietarios || 0).toLocaleString("pt-BR")} proprietário(s)</span>`
        : "");
}

/** Empresas liberadas (filtro "Empresa") e o ano inicial. */
async function carregarOpcoes() {
    const resposta = await api_get("/dimob/opcoes").catch(() => null);
    const empresas = resposta && Array.isArray(resposta.empresas) ? resposta.empresas : [];
    empresas.forEach((e) => $("#filtro_filial").append(new Option(`${e.filial} - ${e.nome}`, e.filial)));
    if (resposta && resposta.ano_inicial) anoPadrao = String(resposta.ano_inicial);
    return resposta || {};
}

$(async function () {
    let tabela = null;
    let ordenacao = {};
    const recarregar = () => { guardarFiltros(); if (tabela) tabela.ajax.reload(); };
    const selecionados = () => (tabela ? tabela.column(0).checkboxes.selected().toArray().map(String) : []);

    filtroAvancado = criarFiltroAvancado({
        tela: TELA,
        catalogo: "/dimob/filtros",
        nomeSingular: "registro",
        nomePlural: "registros",
        painel: "#painel_filtro_avancado",
        botao: "#btnFiltroAvancado",
        menuSalvos: "#menu_filtros_salvos",
        etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => api_get("/dimob/", { ...lerFiltrosRapidos(), avancado: JSON.stringify(definicao), somente_total: 1 })
            .then((r) => (r && r.total !== undefined ? Number(r.total) : null)),
        aoAplicar: () => recarregar(),
    });
    const [, colunasGrid] = await Promise.all([filtroAvancado.restaurar(lerAvancadoSalvo()), carregarColunasGrid(TELA), carregarOpcoes()]);
    restaurarFiltros();

    /** URL da exportação com os filtros e a ordem atuais da grid. */
    const urlExportacao = (formato) => {
        const [coluna, direcao] = tabela.order()[0] || [1, "asc"];
        const filtros = lerFiltros();
        const complemento = { colunas: colunasGrid.atuais.join(",") };
        if (filtros.avancado) complemento.avancado_texto = filtroAvancado.descricao();
        if (filtros.filial) complemento.filial_nome = $("#filtro_filial option:selected").text();
        Object.keys(BOTOES).forEach((c) => { if (filtros[c]) complemento[`${c}_nome`] = $(`#filtro_${c}_texto`).val(); });
        const params = new URLSearchParams({ ...filtros, ...complemento, ordem: ordenacao[coluna] || "proprietario", direcao });
        return `${window.base_url || ""}/realty/dimob/exportar/${formato}?${params}`;
    };

    const painel = criarPainelDetalhe({ chave: "consulta_dimob", carregar: carregarResumo, desenhar: desenharResumo });
    ligarAcoes();

    const atualizarBotaoInforme = () => {
        const qtd = tabela.column(0).checkboxes.selected().count();
        $("#btnInformeSelecionados").prop("disabled", qtd === 0).html(`<i class="fas fa-file-invoice mr-1"></i> Informe${qtd ? ` (${qtd})` : ""}`);
    };

    const montarGrid = () => {
        if (tabela) tabela.destroy();
        ({ tabela, ordenacao } = criarListagem({ getFiltros: lerFiltros, aoCarregar: descreverFiltros, colunas: colunasEscolhidas(colunasGrid), aoLinha: lembrar }));
        tabela.on("select deselect draw", atualizarBotaoInforme);
    };
    montarGrid();
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: TELA, estado: colunasGrid, aoAplicar: montarGrid }));

    let temporizador = null;
    $("#filtro_texto, #filtro_ano").on("input", () => {
        clearTimeout(temporizador);
        temporizador = setTimeout(recarregar, 350);
    });
    $("#filtro_filial").on("change", recarregar);

    // Proprietário, locatário e imóvel: buscas compartilhadas (incluem inativos)
    const escolher = (campo, abrir, texto, titulo, extra = {}) => {
        $(`#btnBuscar${BOTOES[campo]}, #filtro_${campo}_texto`).on("click", () => abrir({
            titulo, params: {}, ...extra, temValor: () => !!$(`#filtro_${campo}`).val(),
            aoSelecionar: (r) => { mostrar(campo, r.codigo, texto(r)); recarregar(); },
            aoLimpar: () => { mostrar(campo, "", ""); recarregar(); },
        }));
        $(`#btnLimpar${BOTOES[campo]}`).on("click", () => { mostrar(campo, "", ""); recarregar(); });
    };
    escolher("proprietario", buscarFornecedor, textoFornecedor, "Selecionar proprietário");
    escolher("locatario", buscarCliente, textoCliente, "Selecionar locatário");
    escolher("imovel", buscarImovel, textoImovel, "Selecionar imóvel", { params: () => ($("#filtro_filial").val() ? { filial: $("#filtro_filial").val() } : {}) });

    $("#btnLimparFiltros").on("click", () => {
        filtroAvancado.limpar();
        filtrosPadrao();
        recarregar();
        $("#filtro_texto").trigger("focus");
    });

    // Prévia: o clique na linha (ou em "Ver") abre o painel lateral; duplo clique ou Enter abre o registro
    ligarPreviaGrid({
        painel, container: "#datatable-list-dimob", grid: "#datatable-dimob-lista", tabela: () => tabela,
        abrir: (id) => { location.href = `${window.base_url || ""}/realty/dimob/view/${encodeURIComponent(id)}`; },
    });
    $("#datatable-list-dimob").on("click", ".btn-ver-dimob", function (e) {
        e.preventDefault();
        e.stopPropagation();
        painel.abrir(String($(this).data("id")));
    });
    $("#datatable-list-dimob").on("change", "#datatable-dimob-lista input[type=checkbox]", () => setTimeout(atualizarBotaoInforme));

    // Informe dos selecionados: o informe do proprietário (todos os selecionados precisam ser do mesmo proprietário e ano)
    $("#btnInformeSelecionados").on("click", () => {
        const aviso = avisoPermissao("informe");
        if (aviso) return Swal.fire({ icon: "warning", title: "Acesso Negado", html: aviso });
        const lista = selecionados().map(registro).filter(Boolean);
        if (!lista.length) return null;
        const chave = (r) => `${r.proprietario}|${r.ano}`;
        if (new Set(lista.map(chave)).size > 1) {
            return Swal.fire({ icon: "info", title: "Informe de rendimentos", text: "Selecione registros de um só proprietário e ano: o informe é emitido por proprietário." });
        }
        const r = lista[0];
        const mesmaEmpresa = new Set(lista.map((x) => x.filial)).size === 1;
        location.href = urlInforme(mesmaEmpresa ? r : { ...r, filial: "" });
        return null;
    });

    // Exporta todos os registros com os filtros e a ordem atuais da grid
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        abrirExportacao({ url: urlExportacao(formato), formato, tabela, titulo: $(".tela-cabecalho h1").first().text().trim() });
    });

    $("#filtro_texto").trigger("focus");
});

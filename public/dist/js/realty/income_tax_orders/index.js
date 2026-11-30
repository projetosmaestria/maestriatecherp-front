import { criarListagem } from "./utils/listagem.js";
import { carregarResumo, desenharResumo } from "./utils/detalhe.js";
import { configurarAcoes, ligarAcoes, lembrar, excluirOrdens } from "./utils/acoes.js";
import { api_get } from "../../helpers/api/get.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { criarPainelDetalhe, ligarPreviaGrid } from "../../helpers/painel_detalhe.js";
import { moeda } from "../../helpers/acoes_registro.js";

/*
 * Imobiliária > Imposto de renda > Consulta imposto de renda (desktop: u_consultaOrdensIrpf.pas): ordens IRPF com filtros
 * na tela (busca, empresa e ano-calendário), filtro avançado, colunas escolhidas, prévia lateral, menu "Mais ações"
 * (gerar movimento, proprietários × locatários, informe, corrigir ligações, excluir), exportação e exclusão dos
 * selecionados (tudo ou nada). Ações: utils/acoes.js.
 */

const TELA = "imposto_renda";
const CHAVE_FILTROS = "imposto_renda_filtros";
const CHAVE_AVANCADO = "imposto_renda_filtro_avancado";
const SELETORES = { filial: "#filtro_filial", ano: "#filtro_ano" };
let filtroAvancado = null;

// Filtros rápidos da barra (sem o avançado), já no formato da API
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

function guardarFiltros() {
    try {
        const salvos = { texto: $("#filtro_texto").val().trim() };
        Object.entries(SELETORES).forEach(([campo, seletor]) => { salvos[campo] = $(seletor).val() || ""; });
        sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify(salvos));
        sessionStorage.setItem(CHAVE_AVANCADO, JSON.stringify(filtroAvancado ? filtroAvancado.estado() : null));
    } catch (e) { /* armazenamento indisponível */ }
}

function lerAvancadoSalvo() {
    try { return JSON.parse(sessionStorage.getItem(CHAVE_AVANCADO) || "null"); } catch (e) { return null; }
}

function filtrosPadrao() {
    $("#filtro_texto").val("");
    Object.values(SELETORES).forEach((s) => $(s).val(""));
}

function restaurarFiltros() {
    filtrosPadrao();
    try {
        const salvos = JSON.parse(sessionStorage.getItem(CHAVE_FILTROS) || "null");
        if (!salvos) return;
        $("#filtro_texto").val(salvos.texto || "");
        const valor = String(salvos.filial ?? "");
        // Empresa que deixou de ser liberada volta para "Todas"
        $("#filtro_filial").val($("#filtro_filial option").filter((_, o) => o.value === valor).length ? valor : "");
        $("#filtro_ano").val(/^\d{4}$/.test(String(salvos.ano || "")) ? salvos.ano : "");
    } catch (e) { /* armazenamento indisponível */ }
}

function descreverFiltros({ total, totais }) {
    const f = lerFiltros();
    const partes = [];
    if (f.texto) partes.push(`"${f.texto}"`);
    if (f.filial) partes.push($("#filtro_filial option:selected").text());
    if (f.ano) partes.push(`ano-calendário ${f.ano}`);
    if (f.avancado) partes.push("filtro avançado");
    $("#resumo_filtros").text(`${total.toLocaleString("pt-BR")} ${total === 1 ? "ordem" : "ordens"}${partes.length ? ` · ${partes.join(" · ")}` : ""}`);
    $("#totais_irpf").html(total
        ? `<span title="Soma do rendimento bruto e do I.R. retido do informe de rendimentos das ordens filtradas">Rendimento: <b class="grid-numero">${moeda(totais.base_informe)}</b> · I.R. retido: <b class="grid-numero">${moeda(totais.ir_informe)}</b></span>`
        : "");
}

/** Empresas liberadas (filtro "Empresa") e se o usuário é supervisor (Corrigir ligações). */
async function carregarOpcoes() {
    const resposta = await api_get("/imposto_renda/opcoes").catch(() => null);
    const empresas = resposta && Array.isArray(resposta.empresas) ? resposta.empresas : [];
    empresas.forEach((e) => $("#filtro_filial").append(new Option(`${e.filial} - ${e.nome}`, e.filial)));
    return resposta || {};
}

$(async function () {
    let tabela = null;
    let ordenacao = {};
    const recarregar = () => {
        guardarFiltros();
        if (tabela) tabela.ajax.reload(null, false);
    };
    const selecionados = () => (tabela ? tabela.column(0).checkboxes.selected().toArray().map(String) : []);

    filtroAvancado = criarFiltroAvancado({
        tela: TELA,
        catalogo: "/imposto_renda/filtros",
        nomeSingular: "ordem",
        nomePlural: "ordens",
        painel: "#painel_filtro_avancado",
        botao: "#btnFiltroAvancado",
        menuSalvos: "#menu_filtros_salvos",
        etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => api_get("/imposto_renda/", { ...lerFiltrosRapidos(), avancado: JSON.stringify(definicao), somente_total: 1 })
            .then((r) => (r && r.total !== undefined ? Number(r.total) : null)),
        aoAplicar: () => { guardarFiltros(); if (tabela) tabela.ajax.reload(); },
    });
    const [, colunasGrid, opcoes] = await Promise.all([filtroAvancado.restaurar(lerAvancadoSalvo()), carregarColunasGrid(TELA), carregarOpcoes()]);
    restaurarFiltros();

    /** URL da exportação com os filtros e a ordem atuais da grid. */
    const urlExportacao = (formato) => {
        const [coluna, direcao] = tabela.order()[0] || [1, "desc"];
        const filtros = lerFiltros();
        const complemento = { colunas: colunasGrid.atuais.join(",") };
        if (filtros.avancado) complemento.avancado_texto = filtroAvancado.descricao();
        if (filtros.filial) complemento.filial_nome = $("#filtro_filial option:selected").text();
        const params = new URLSearchParams({ ...filtros, ...complemento, ordem: ordenacao[coluna] || "ano", direcao });
        return `${window.base_url || ""}/realty/income_tax_orders/exportar/${formato}?${params}`;
    };

    const painel = criarPainelDetalhe({ chave: "imposto_renda", carregar: carregarResumo, desenhar: desenharResumo });
    configurarAcoes({
        ehSupervisor: !!opcoes.supervisor,
        depoisDeMudar: () => {
            if (painel.aberto()) painel.fechar();
            if (tabela) tabela.column(0).checkboxes.deselectAll();
            recarregar();
        },
    });
    ligarAcoes();

    const atualizarBotaoExcluir = () => {
        const qtd = tabela.column(0).checkboxes.selected().count();
        $("#btnExcluirSelecionados").prop("disabled", qtd === 0).html(`<i class="fas fa-trash-alt mr-1"></i> Excluir${qtd ? ` (${qtd})` : ""}`);
    };

    // Grid com as colunas escolhidas pelo usuário; recriada quando ele muda as colunas
    const montarGrid = () => {
        if (tabela) tabela.destroy();
        ({ tabela, ordenacao } = criarListagem({ getFiltros: lerFiltros, aoCarregar: descreverFiltros, colunas: colunasEscolhidas(colunasGrid), aoLinha: lembrar }));
        tabela.on("select deselect draw", atualizarBotaoExcluir);
    };
    montarGrid();
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: TELA, estado: colunasGrid, aoAplicar: montarGrid }));

    let temporizador = null;
    $("#filtro_texto, #filtro_ano").on("input", () => {
        clearTimeout(temporizador);
        temporizador = setTimeout(() => { guardarFiltros(); tabela.ajax.reload(); }, 350);
    });
    $("#filtro_filial").on("change", () => { guardarFiltros(); tabela.ajax.reload(); });

    $("#btnLimparFiltros").on("click", () => {
        filtroAvancado.limpar();
        filtrosPadrao();
        guardarFiltros();
        tabela.ajax.reload();
        $("#filtro_texto").trigger("focus");
    });

    // Prévia: o clique na linha (ou em "Ver") abre o painel lateral; duplo clique ou Enter abre a ordem
    ligarPreviaGrid({
        painel, container: "#datatable-list-irpf", grid: "#datatable-irpf-lista", tabela: () => tabela,
        abrir: (id) => { location.href = `${window.base_url || ""}/realty/income_tax_orders/view/${encodeURIComponent(id)}`; },
    });
    $("#datatable-list-irpf").on("click", ".btn-ver-irpf", function (e) {
        e.preventDefault();
        e.stopPropagation();
        painel.abrir(String($(this).data("id")));
    });
    $("#datatable-list-irpf").on("change", "#datatable-irpf-lista input[type=checkbox]", () => setTimeout(atualizarBotaoExcluir));

    // Exclusão dos selecionados: tudo ou nada (a API explica o que impede)
    $("#btnExcluirSelecionados").on("click", () => excluirOrdens(selecionados(), {
        depois: () => {
            if (painel.aberto()) painel.fechar();
            tabela.column(0).checkboxes.deselectAll();
            tabela.ajax.reload(null, false);
        },
    }));

    // Exporta todas as ordens com os filtros e a ordem atuais da grid
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        abrirExportacao({ url: urlExportacao(formato), formato, tabela, titulo: $(".tela-cabecalho h1").first().text().trim() });
    });

    $("#filtro_texto").trigger("focus");
});

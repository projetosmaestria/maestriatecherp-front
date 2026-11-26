import { criarListagem } from "./utils/listagem.js";
import { carregarResumo, desenharResumo } from "./utils/detalhe.js";
import { configurarAcoes, ligarAcoes, lembrar, excluirRelatorios } from "./utils/acoes.js";
import { api_get } from "../../helpers/api/get.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { criarPainelDetalhe, ligarPreviaGrid } from "../../helpers/painel_detalhe.js";
import { buscarFornecedor, textoFornecedor } from "../../helpers/buscas/fornecedor.js";
import { buscarCliente, textoCliente } from "../../helpers/buscas/cliente.js";
import { avisoPermissao } from "../../helpers/permissao.js";
import { moeda } from "../../helpers/acoes_registro.js";

/*
 * Imobiliária > Relatórios gerenciais > Repasse personalizado (desktop: u_consultaRepassePersonalizado.pas): relatórios
 * apurados, com filtros na tela (busca, empresa, proprietário, locatário e data da apuração), filtro avançado, colunas
 * escolhidas, prévia lateral, menu "Mais ações", exportação e exclusão dos selecionados (tudo ou nada).
 * "Novo repasse" abre a apuração (form/principal.js). Ações: utils/acoes.js.
 */

const TELA = "repasse_personalizado";
const CHAVE_FILTROS = "repasse_personalizado_filtros";
const CHAVE_AVANCADO = "repasse_personalizado_filtro_avancado";
const SELETORES = {
    filial: "#filtro_filial", proprietario: "#filtro_proprietario", locatario: "#filtro_locatario",
    cadastro_inicio: "#filtro_cadastro_inicio", cadastro_fim: "#filtro_cadastro_fim",
};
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

function mostrarPessoa(tipo, codigo, texto) {
    $(`#filtro_${tipo}`).val(codigo || "");
    $(`#filtro_${tipo}_texto`).val(codigo ? texto : "");
    $(`#btnLimpar${tipo === "proprietario" ? "Proprietario" : "Locatario"}`).toggleClass("d-none", !codigo);
}

function guardarFiltros() {
    try {
        const salvos = {
            texto: $("#filtro_texto").val().trim(),
            proprietario_texto: $("#filtro_proprietario_texto").val(),
            locatario_texto: $("#filtro_locatario_texto").val(),
        };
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
    mostrarPessoa("proprietario", "", "");
    mostrarPessoa("locatario", "", "");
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
        ["cadastro_inicio", "cadastro_fim"].forEach((c) => $(SELETORES[c]).val(/^\d{4}-\d{2}-\d{2}$/.test(salvos[c] || "") ? salvos[c] : ""));
        mostrarPessoa("proprietario", /^\d+$/.test(String(salvos.proprietario || "")) ? salvos.proprietario : "", salvos.proprietario_texto || "");
        mostrarPessoa("locatario", /^\d+$/.test(String(salvos.locatario || "")) ? salvos.locatario : "", salvos.locatario_texto || "");
    } catch (e) { /* armazenamento indisponível */ }
}

function descreverFiltros({ total, totalRepasse }) {
    const f = lerFiltros();
    const partes = [];
    const data = (d) => d.split("-").reverse().join("/");
    if (f.texto) partes.push(`"${f.texto}"`);
    if (f.filial !== undefined) partes.push($("#filtro_filial option:selected").text());
    if (f.proprietario) partes.push($("#filtro_proprietario_texto").val());
    if (f.locatario) partes.push($("#filtro_locatario_texto").val());
    if (f.cadastro_inicio || f.cadastro_fim) partes.push(`apurado ${f.cadastro_inicio ? `de ${data(f.cadastro_inicio)}` : ""}${f.cadastro_fim ? ` até ${data(f.cadastro_fim)}` : ""}`.trim());
    if (f.avancado) partes.push("filtro avançado");
    $("#resumo_filtros").text(`${total.toLocaleString("pt-BR")} ${total === 1 ? "relatório" : "relatórios"}${partes.length ? ` · ${partes.join(" · ")}` : ""}`);
    $("#totais_repasse").html(total ? `<span title="Soma do valor do repasse (aluguel - desconto - I.R. - taxa) dos relatórios filtrados">Valor repasse: <b class="grid-numero">${moeda(totalRepasse)}</b></span>` : "");
}

/** Empresas liberadas (filtro "Empresa"). */
async function carregarOpcoes() {
    const resposta = await api_get("/repasse_personalizado/opcoes").catch(() => null);
    const empresas = resposta && Array.isArray(resposta.empresas) ? resposta.empresas : [];
    empresas.forEach((e) => $("#filtro_filial").append(new Option(`${e.filial} - ${e.nome}`, e.filial)));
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
        catalogo: "/repasse_personalizado/filtros",
        nomeSingular: "relatório",
        nomePlural: "relatórios",
        painel: "#painel_filtro_avancado",
        botao: "#btnFiltroAvancado",
        menuSalvos: "#menu_filtros_salvos",
        etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => api_get("/repasse_personalizado/", { ...lerFiltrosRapidos(), avancado: JSON.stringify(definicao), somente_total: 1 })
            .then((r) => (r && r.total !== undefined ? Number(r.total) : null)),
        aoAplicar: () => { guardarFiltros(); if (tabela) tabela.ajax.reload(); },
    });
    const [, colunasGrid] = await Promise.all([filtroAvancado.restaurar(lerAvancadoSalvo()), carregarColunasGrid(TELA), carregarOpcoes()]);
    restaurarFiltros();

    /** URL da exportação com os filtros e a ordem atuais da grid. */
    const urlExportacao = (formato) => {
        const [coluna, direcao] = tabela.order()[0] || [1, "desc"];
        const filtros = lerFiltros();
        const complemento = { colunas: colunasGrid.atuais.join(",") };
        if (filtros.avancado) complemento.avancado_texto = filtroAvancado.descricao();
        if (filtros.filial !== undefined) complemento.filial_nome = $("#filtro_filial option:selected").text();
        if (filtros.proprietario) complemento.proprietario_nome = $("#filtro_proprietario_texto").val();
        if (filtros.locatario) complemento.locatario_nome = $("#filtro_locatario_texto").val();
        const params = new URLSearchParams({ ...filtros, ...complemento, ordem: ordenacao[coluna] || "id", direcao });
        return `${window.base_url || ""}/realty/custom_transfers/exportar/${formato}?${params}`;
    };

    const painel = criarPainelDetalhe({ chave: "repasse_personalizado", carregar: carregarResumo, desenhar: desenharResumo });
    configurarAcoes({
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
    $("#filtro_texto").on("input", () => {
        clearTimeout(temporizador);
        temporizador = setTimeout(() => { guardarFiltros(); tabela.ajax.reload(); }, 350);
    });
    $(Object.values(SELETORES).join(", ")).on("change", () => { guardarFiltros(); tabela.ajax.reload(); });

    // Proprietário e locatário: buscas compartilhadas (incluem inativos: o cadastro pode ter sido inativado depois)
    $("#btnBuscarProprietario, #filtro_proprietario_texto").on("click", () => buscarFornecedor({
        titulo: "Selecionar proprietário",
        params: {},
        temValor: () => !!$("#filtro_proprietario").val(),
        aoSelecionar: (r) => { mostrarPessoa("proprietario", r.codigo, textoFornecedor(r)); guardarFiltros(); tabela.ajax.reload(); },
        aoLimpar: () => { mostrarPessoa("proprietario", "", ""); guardarFiltros(); tabela.ajax.reload(); },
    }));
    $("#btnLimparProprietario").on("click", () => { mostrarPessoa("proprietario", "", ""); guardarFiltros(); tabela.ajax.reload(); });
    $("#btnBuscarLocatario, #filtro_locatario_texto").on("click", () => buscarCliente({
        titulo: "Selecionar locatário",
        params: {},
        temValor: () => !!$("#filtro_locatario").val(),
        aoSelecionar: (r) => { mostrarPessoa("locatario", r.codigo, textoCliente(r)); guardarFiltros(); tabela.ajax.reload(); },
        aoLimpar: () => { mostrarPessoa("locatario", "", ""); guardarFiltros(); tabela.ajax.reload(); },
    }));
    $("#btnLimparLocatario").on("click", () => { mostrarPessoa("locatario", "", ""); guardarFiltros(); tabela.ajax.reload(); });

    $("#btnLimparFiltros").on("click", () => {
        filtroAvancado.limpar();
        filtrosPadrao();
        guardarFiltros();
        tabela.ajax.reload();
        $("#filtro_texto").trigger("focus");
    });

    // Prévia: o clique na linha (ou em "Ver") abre o painel lateral; duplo clique ou Enter abre o relatório
    ligarPreviaGrid({
        painel, container: "#datatable-list-repasse", grid: "#datatable-repasse-lista", tabela: () => tabela,
        abrir: (id) => { location.href = `${window.base_url || ""}/realty/custom_transfers/view/${encodeURIComponent(id)}`; },
    });
    $("#datatable-list-repasse").on("click", ".btn-ver-repasse", function (e) {
        e.preventDefault();
        e.stopPropagation();
        painel.abrir(String($(this).data("id")));
    });
    $("#datatable-list-repasse").on("change", "#datatable-repasse-lista input[type=checkbox]", () => setTimeout(atualizarBotaoExcluir));

    // Exclusão dos selecionados: tudo ou nada (a API explica o que impede)
    $("#btnExcluirSelecionados").on("click", () => {
        const aviso = avisoPermissao("repasse");
        if (aviso) return Swal.fire({ icon: "warning", title: "Acesso Negado", html: aviso });
        return excluirRelatorios(selecionados(), {
            depois: () => {
                if (painel.aberto()) painel.fechar();
                tabela.column(0).checkboxes.deselectAll();
                tabela.ajax.reload(null, false);
            },
        });
    });

    // Exporta todos os relatórios com os filtros e a ordem atuais da grid
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        abrirExportacao({ url: urlExportacao(formato), formato, tabela, titulo: $(".tela-cabecalho h1").first().text().trim() });
    });

    $("#filtro_texto").trigger("focus");
});

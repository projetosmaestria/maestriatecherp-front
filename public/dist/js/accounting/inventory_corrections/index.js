import { criarListagem, registros, casasDecimais, urlLancamento, verInventario } from "./utils/listagem.js";
import { api_get } from "../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";

/*
 * Contábil e Escrita > Inventário > Correção inventário SPED: listagem (u_consultaCorrecaoInventarioSped.pas do
 * desktop). Busca por produto, número do inventário ou data; filtros de empresa (só as liberadas), inventário,
 * entrada/saída e período da data da correção; filtro avançado, colunas escolhidas, exportação e remoção dos
 * selecionados (tudo ou nada: os já usados no bloco K não saem). Sem prévia: o clique na linha abre o lançamento.
 */

const TELA = "contabil_correcao_inventario";
const CHAVE_FILTROS = "contabil_correcao_inventario_filtros";
const CHAVE_AVANCADO = "contabil_correcao_inventario_filtro_avancado";
const ENT_SAI = { E: "entradas", S: "saídas" };
let filtroAvancado = null;

const dataBr = (iso) => iso.split("-").reverse().join("/");

const escaparTexto = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

/** Lançamentos usados no bloco K (409 da API): nenhum dos selecionados foi removido. */
function avisarBloqueados(bloqueados, mensagem, selecionados) {
    const itens = bloqueados.map((b) => b.nome || `Lançamento ${b.codigo}`);
    const html = (itens.length
        ? `<p class="text-left mb-1"><b>${selecionados > 1 ? "Nenhum dos selecionados foi removido. " : ""}${itens.length > 1 ? "Já foram usados no bloco K do SPED:" : "Já foi usado no bloco K do SPED:"}</b></p>`
            + `<ul class="text-left small mb-2">${itens.map((i) => `<li>${escaparTexto(i)}</li>`).join("")}</ul>`
        : `<p>${escaparTexto(mensagem)}</p>`)
        + '<p class="text-left small mb-0">Lançamento usado no bloco K de um SPED gerado não pode ser alterado nem removido: desmarque-o e remova os demais.</p>';
    return Swal.fire({ icon: "warning", title: "Não foi possível remover", html, confirmButtonColor: "#758da6", confirmButtonText: "Entendi" });
}

// Filtros rápidos da barra (sem o avançado)
function lerFiltrosRapidos() {
    const filtros = { texto: $("#filtro_texto").val().trim() };
    if ($("#filtro_filial").val() !== "") filtros.filial = $("#filtro_filial").val();
    if (/^\d+$/.test($("#filtro_inventario").val())) filtros.inventario = $("#filtro_inventario").val();
    if (ENT_SAI[$("#filtro_ent_sai").val()]) filtros.ent_sai = $("#filtro_ent_sai").val();
    if ($("#filtro_data_inicial").val()) filtros.data_inicial = $("#filtro_data_inicial").val();
    if ($("#filtro_data_final").val()) filtros.data_final = $("#filtro_data_final").val();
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
        if (salvos.filial !== undefined && $(`#filtro_filial option[value="${salvos.filial}"]`).length) $("#filtro_filial").val(salvos.filial);
        $("#filtro_inventario").val(salvos.inventario || "");
        $("#filtro_ent_sai").val(ENT_SAI[salvos.ent_sai] ? salvos.ent_sai : "");
        $("#filtro_data_inicial").val(salvos.data_inicial || "");
        $("#filtro_data_final").val(salvos.data_final || "");
    } catch (e) { /* armazenamento indisponível */ }
}

function descreverFiltros(total) {
    const f = lerFiltros();
    const partes = [];
    if (f.texto) partes.push(`"${f.texto}"`);
    if (f.filial !== undefined) partes.push($("#filtro_filial option:selected").text());
    if (f.inventario) partes.push(`inventário ${f.inventario}`);
    if (f.ent_sai) partes.push(ENT_SAI[f.ent_sai]);
    if (f.data_inicial || f.data_final) partes.push(`data da correção ${f.data_inicial ? `de ${dataBr(f.data_inicial)} ` : ""}${f.data_final ? `até ${dataBr(f.data_final)}` : ""}`.trim());
    if (f.avancado) partes.push("filtro avançado");
    const qtd = total.toLocaleString("pt-BR");
    const nome = total === 1 ? "lançamento" : "lançamentos";
    $("#resumo_filtros").text(partes.length ? `${qtd} ${nome} · ${partes.join(" · ")}` : `${qtd} ${nome}`);
}

/** Empresas liberadas ao usuário no filtro e as casas decimais da quantidade de cada uma. */
async function carregarOpcoes() {
    const r = await api_get("/contabil_correcao_inventario/opcoes").catch(() => null);
    const empresas = r && Array.isArray(r.empresas) ? r.empresas : [];
    $("#filtro_filial").append(empresas.map((e) => $("<option>").val(e.filial).text(e.texto)));
    casasDecimais.porEmpresa = (r && r.decimais) || {};
}

$(async function () {
    let tabela = null;
    let ordenacao = {};

    // Filtro avançado: condições com qualquer campo do lançamento, do inventário e do produto, salvas por usuário ou para todos
    filtroAvancado = criarFiltroAvancado({
        tela: TELA,
        catalogo: "/contabil_correcao_inventario/filtros",
        nomeSingular: "lançamento",
        nomePlural: "lançamentos",
        painel: "#painel_filtro_avancado",
        botao: "#btnFiltroAvancado",
        menuSalvos: "#menu_filtros_salvos",
        etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => api_get("/contabil_correcao_inventario/", { ...lerFiltrosRapidos(), avancado: JSON.stringify(definicao), somente_total: 1 })
            .then((r) => (r && r.total !== undefined ? Number(r.total) : null)),
        aoAplicar: () => {
            guardarFiltros();
            if (tabela) tabela.ajax.reload();
        },
    });
    const [, colunasGrid] = await Promise.all([filtroAvancado.restaurar(lerAvancadoSalvo()), carregarColunasGrid(TELA), carregarOpcoes()]);
    restaurarFiltros();

    const selecionados = () => (tabela ? tabela.column(0).checkboxes.selected().toArray() : []);
    const atualizarSelecionados = () => {
        const qtd = selecionados().length;
        $("#btnAbrirRemover").prop("disabled", qtd === 0).html(`<i class="fas fa-trash-alt mr-1"></i> Remover${qtd ? ` (${qtd})` : " selecionados"}`);
    };

    // Grid com as colunas escolhidas pelo usuário; recriada quando ele muda as colunas
    const montarGrid = () => {
        if (tabela) tabela.destroy();
        ({ tabela, ordenacao } = criarListagem({ getFiltros: lerFiltros, aoCarregar: descreverFiltros, colunas: colunasEscolhidas(colunasGrid) }));
        tabela.on("select deselect draw", atualizarSelecionados);
    };
    montarGrid();
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: TELA, estado: colunasGrid, aoAplicar: montarGrid }));
    $("#datatable-list-corrections").on("change", "#datatable-correcoes-lista input[type=checkbox]", () => setTimeout(atualizarSelecionados));

    // Clique na linha abre o lançamento (a caixa de seleção, os botões e a linha de detalhe do celular ficam de fora)
    $("#datatable-list-corrections").on("click", "#datatable-correcoes-lista tbody tr", function (e) {
        if ($(e.target).closest("td:first-child, a, button, input, .dtr-control, li").length || $(this).hasClass("child")) return;
        const codigo = tabela.row(this).data()?.[0];
        if (codigo) location.href = urlLancamento("view", codigo);
    });
    // Ver o inventário: Inventários filtrada no inventário do lançamento
    $("#datatable-list-corrections").on("click", "[data-ver-inventario]", function (e) {
        e.preventDefault();
        const r = registros.get(String($(this).attr("data-ver-inventario")));
        if (r) verInventario(r);
    });

    const recarregar = () => {
        guardarFiltros();
        tabela.ajax.reload();
    };
    let temporizador = null;
    $("#filtro_texto, #filtro_inventario").on("input", () => {
        clearTimeout(temporizador);
        temporizador = setTimeout(recarregar, 350);
    });
    $("#filtro_filial, #filtro_ent_sai, #filtro_data_inicial, #filtro_data_final").on("change", recarregar);

    $("#btnLimparFiltros").on("click", () => {
        filtroAvancado.limpar();
        $("#filtro_texto, #filtro_inventario, #filtro_data_inicial, #filtro_data_final").val("");
        $("#filtro_filial").val("");
        $("#filtro_ent_sai").val("");
        recarregar();
        $("#filtro_texto").trigger("focus");
    });

    $("#btnRemover").on("click", async () => {
        const codigos = selecionados().join(",");
        if (!codigos) return;
        // Tudo ou nada: a API devolve o motivo (403 com o caminho da permissão, 409 com os já usados no bloco K)
        const resultado = await api_requisicao("DELETE", "/contabil_correcao_inventario/" + codigos);
        if (!resultado.ok) {
            if (resultado.status === 409) {
                avisarBloqueados((resultado.dados && resultado.dados.bloqueados) || [], resultado.mensagem, codigos.split(",").length);
                return;
            }
            avisarErroApi(resultado, "Não foi possível remover");
            return;
        }
        toastr["success"]((resultado.dados && resultado.dados.message) || "Lançamento(s) removido(s).", "Sucesso");
        tabela.column(0).checkboxes.deselectAll();
        tabela.ajax.reload(null, false);
    });

    // Exporta todos os lançamentos com os filtros e a ordem atuais da grid
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const [coluna, direcao] = tabela.order()[0] || [1, "desc"];
        const filtros = lerFiltros();
        // Planilha e CSV saem com as colunas e a ordem da grid do usuário; o PDF mantém o layout do relatório
        const extras = { colunas: colunasGrid.atuais.join(",") };
        if (filtros.avancado) extras.avancado_texto = filtroAvancado.descricao();
        if (filtros.filial !== undefined) extras.filial_texto = $("#filtro_filial option:selected").text();
        const params = new URLSearchParams({ ...filtros, ...extras, ordem: ordenacao[coluna] || "data_mvto", direcao });
        const url = `${window.base_url || ""}/accounting/inventory_corrections/exportar/${formato}?${params}`;
        abrirExportacao({ url, formato, tabela, titulo: $(".tela-cabecalho h1").first().text().trim() });
    });

    $("#filtro_texto").trigger("focus");
});

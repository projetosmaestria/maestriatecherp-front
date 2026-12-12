import { criarListagem } from "./utils/listagem.js";
import * as acoes from "./utils/acoes.js";
import * as correcao from "./utils/correcao.js";
import { api_get } from "../../helpers/api/get.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";

/*
 * Contábil e Escrita > SPED > Espelho fiscal: a tela única que substitui Sincronizar notas (381) e Auditar notas (382)
 * do desktop. Faixa com a situação do mês (no espelho, pendentes, diferentes do faturamento, SPED gerado), listagem
 * das notas do espelho com filtros, filtro avançado, colunas e exportação, e as ações: sincronizar o mês ou notas
 * escolhidas, atualizar do faturamento, remover notas e excluir o mês.
 */

const TELA = "contabil_espelho_fiscal";
const CHAVE_FILTROS = "contabil_espelho_fiscal_filtros";
const CHAVE_AVANCADO = "contabil_espelho_fiscal_filtro_avancado";
const ENT_SAI = { E: "entradas", S: "saídas" };
const SITUACOES = { N: "normais", C: "canceladas" };
const FATURAMENTO = { I: "iguais ao faturamento", DX: "diferentes do faturamento" };
let filtroAvancado = null;
let mesPadrao = "";
let empresas = [];

function lerFiltrosRapidos() {
    const f = { texto: $("#filtro_texto").val().trim() };
    if ($("#filtro_filial").val() !== "") f.filial = $("#filtro_filial").val();
    if (/^\d{4}-\d{2}$/.test($("#filtro_mes").val())) f.mes = $("#filtro_mes").val();
    if (ENT_SAI[$("#filtro_ent_sai").val()]) f.ent_sai = $("#filtro_ent_sai").val();
    if (SITUACOES[$("#filtro_situacao").val()]) f.situacao = $("#filtro_situacao").val();
    if (FATURAMENTO[$("#filtro_faturamento").val()]) f.faturamento = $("#filtro_faturamento").val();
    return f;
}

function lerFiltros() {
    const f = lerFiltrosRapidos();
    const avancado = filtroAvancado && filtroAvancado.definicao();
    if (avancado) f.avancado = JSON.stringify(avancado);
    return f;
}

function guardarFiltros() {
    try {
        sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify(lerFiltrosRapidos()));
        sessionStorage.setItem(CHAVE_AVANCADO, JSON.stringify(filtroAvancado ? filtroAvancado.estado() : null));
    } catch (e) { /* armazenamento indisponível */ }
}

function restaurarFiltros() {
    let salvos = null;
    try { salvos = JSON.parse(sessionStorage.getItem(CHAVE_FILTROS) || "null"); } catch (e) { /* armazenamento indisponível */ }
    $("#filtro_mes").val(mesPadrao);
    if (!salvos) return;
    $("#filtro_texto").val(salvos.texto || "");
    if (salvos.filial !== undefined && $(`#filtro_filial option[value="${salvos.filial}"]`).length) $("#filtro_filial").val(salvos.filial);
    $("#filtro_mes").val(salvos.mes || "");
    $("#filtro_ent_sai").val(ENT_SAI[salvos.ent_sai] ? salvos.ent_sai : "");
    $("#filtro_situacao").val(SITUACOES[salvos.situacao] ? salvos.situacao : "");
    $("#filtro_faturamento").val(FATURAMENTO[salvos.faturamento] ? salvos.faturamento : "");
}

function descreverFiltros(total) {
    const f = lerFiltros();
    const partes = [];
    if (f.texto) partes.push(`"${f.texto}"`);
    if (f.filial !== undefined) partes.push($("#filtro_filial option:selected").text());
    if (f.mes) partes.push(`${f.mes.slice(5)}/${f.mes.slice(0, 4)}`);
    if (f.ent_sai) partes.push(ENT_SAI[f.ent_sai]);
    if (f.situacao) partes.push(SITUACOES[f.situacao]);
    if (f.faturamento) partes.push(FATURAMENTO[f.faturamento]);
    if (f.avancado) partes.push("filtro avançado");
    const qtd = `${total.toLocaleString("pt-BR")} ${total === 1 ? "nota" : "notas"}`;
    $("#resumo_filtros").text(partes.length ? `${qtd} · ${partes.join(" · ")}` : qtd);
}

/** Empresas e mês da faixa e das ações: a empresa do filtro ou todas as liberadas; o mês do filtro. */
const alvo = () => ({
    filiais: $("#filtro_filial").val() !== "" ? [Number($("#filtro_filial").val())] : empresas.map((e) => Number(e.valor)),
    mes: /^\d{4}-\d{2}$/.test($("#filtro_mes").val()) ? $("#filtro_mes").val() : "",
    empresas: $("#filtro_filial").val() !== "" ? $("#filtro_filial option:selected").text() : "todas as empresas",
});

$(async function () {
    let tabela = null;
    let ordenacao = {};

    const opcoes = await api_get("/contabil_espelho_fiscal/opcoes").catch(() => null);
    empresas = (opcoes && Array.isArray(opcoes.empresas)) ? opcoes.empresas : [];
    mesPadrao = (opcoes && opcoes.mes) || "";
    $("#filtro_filial").append(empresas.map((e) => $("<option>").val(e.valor).text(e.texto)));

    filtroAvancado = criarFiltroAvancado({
        tela: TELA,
        catalogo: "/contabil_espelho_fiscal/filtros",
        nomeSingular: "nota",
        nomePlural: "notas",
        painel: "#painel_filtro_avancado",
        botao: "#btnFiltroAvancado",
        menuSalvos: "#menu_filtros_salvos",
        etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => api_get("/contabil_espelho_fiscal/", { ...lerFiltrosRapidos(), avancado: JSON.stringify(definicao), somente_total: 1 })
            .then((r) => (r && r.total !== undefined ? Number(r.total) : null)),
        aoAplicar: () => recarregar(),
    });
    let avancadoSalvo = null;
    try { avancadoSalvo = JSON.parse(sessionStorage.getItem(CHAVE_AVANCADO) || "null"); } catch (e) { /* armazenamento indisponível */ }
    const [, colunasGrid] = await Promise.all([filtroAvancado.restaurar(avancadoSalvo), carregarColunasGrid(TELA)]);
    restaurarFiltros();

    const selecionados = () => (tabela ? tabela.column(0).checkboxes.selected().toArray().map(Number) : []);
    const atualizarSelecionados = () => {
        const qtd = selecionados().length;
        $("#btnRemover").prop("disabled", !qtd).html(`<i class="fas fa-trash-alt mr-1"></i> Remover${qtd ? ` (${qtd})` : " selecionadas"}`);
        $("#btnRecalcular").prop("disabled", !qtd).html(`<i class="fas fa-calculator mr-1"></i> Recalcular${qtd ? ` (${qtd})` : ""}`);
        $("#btnAtualizarSelecionadas").prop("disabled", !qtd).html(`<i class="fas fa-redo mr-1"></i> Atualizar do faturamento${qtd ? ` (${qtd})` : ""}`);
    };

    const montarGrid = () => {
        if (tabela) tabela.destroy();
        ({ tabela, ordenacao } = criarListagem({ getFiltros: lerFiltros, aoCarregar: descreverFiltros, colunas: colunasEscolhidas(colunasGrid) }));
        tabela.on("select deselect draw", atualizarSelecionados);
    };

    const faixa = () => acoes.desenharFaixa({
        ...alvo(),
        acoes: {
            pendentes: () => acoes.verPendentes({ ...alvo(), aoGravar: depoisDeGravar }),
            diferencas: () => acoes.verDiferencas({ ...alvo(), aoGravar: depoisDeGravar }),
            auditoria: () => correcao.verAuditoria({ ...alvo(), aoAbrirNota: (codigo) => abrirNota(codigo) }),
            sincronizar: async () => { if (await acoes.sincronizar(alvo())) depoisDeGravar(); },
        },
    });
    function recarregar() {
        guardarFiltros();
        if (tabela) tabela.ajax.reload();
        faixa();
    }
    function depoisDeGravar() {
        if (tabela) {
            tabela.column(0).checkboxes.deselectAll();
            tabela.ajax.reload(null, false);
        }
        faixa();
    }

    const abrirNota = (codigo) => acoes.verNota(codigo, { aoGravar: depoisDeGravar, aoCorrigir: (n) => correcao.corrigirNota(n, { aoGravar: depoisDeGravar }) });

    montarGrid();
    faixa();
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: TELA, estado: colunasGrid, aoAplicar: montarGrid }));
    $("#datatable-list-espelho").on("change", "#datatable-espelho-lista input[type=checkbox]", () => setTimeout(atualizarSelecionados));

    // Clique na linha ou "Ver" abre a nota (a caixa de seleção e a linha de detalhe do celular ficam de fora)
    $("#datatable-list-espelho").on("click", "#datatable-espelho-lista tbody tr", function (e) {
        if ($(e.target).closest("td:first-child, a, button, input, .dtr-control, li").length || $(this).hasClass("child")) return;
        const codigo = tabela.row(this).data()?.[0];
        if (codigo) abrirNota(codigo);
    });
    $("#datatable-list-espelho").on("click", "[data-ver-nota]", function (e) {
        e.preventDefault();
        abrirNota($(this).attr("data-ver-nota"));
    });

    let temporizador = null;
    $("#filtro_texto").on("input", () => {
        clearTimeout(temporizador);
        temporizador = setTimeout(() => { guardarFiltros(); tabela.ajax.reload(); }, 350);
    });
    $("#filtro_filial, #filtro_mes").on("change", recarregar);
    $("#filtro_ent_sai, #filtro_situacao, #filtro_faturamento").on("change", () => { guardarFiltros(); tabela.ajax.reload(); });

    $("#btnLimparFiltros").on("click", () => {
        filtroAvancado.limpar();
        $("#filtro_texto").val("");
        $("#filtro_filial, #filtro_ent_sai, #filtro_situacao, #filtro_faturamento").val("");
        $("#filtro_mes").val(mesPadrao);
        recarregar();
        $("#filtro_texto").trigger("focus");
    });

    const exigirMes = () => {
        if (alvo().mes) return true;
        Swal.fire({ icon: "info", title: "Escolha o mês", text: "Informe o mês no filtro para esta ação.", confirmButtonColor: "#375265" });
        return false;
    };
    $("#btnSincronizar").on("click", async () => {
        if (exigirMes() && await acoes.sincronizar(alvo())) depoisDeGravar();
    });
    $("#btnExcluirPeriodo").on("click", async (e) => {
        e.preventDefault();
        if (exigirMes() && await acoes.excluirPeriodo(alvo())) depoisDeGravar();
    });
    $("#btnAtualizarSelecionadas").on("click", async () => {
        const codigos = selecionados();
        if (codigos.length && await acoes.atualizar(codigos)) depoisDeGravar();
    });
    $("#btnRecalcular").on("click", async () => {
        const codigos = selecionados();
        if (codigos.length && await correcao.recalcular(codigos)) depoisDeGravar();
    });
    $("#btnAuditoria").on("click", () => {
        if (exigirMes()) correcao.verAuditoria({ ...alvo(), aoAbrirNota: (codigo) => abrirNota(codigo) });
    });
    $("#btnRemover").on("click", async () => {
        const codigos = selecionados();
        if (codigos.length && await acoes.excluirNotas(codigos)) depoisDeGravar();
    });

    // Exporta todas as notas com os filtros e a ordem atuais da grid
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const [coluna, direcao] = tabela.order()[0] || [1, "desc"];
        const filtros = lerFiltros();
        const extras = { colunas: colunasGrid.atuais.join(",") };
        if (filtros.avancado) extras.avancado_texto = filtroAvancado.descricao();
        if (filtros.filial !== undefined) extras.filial_texto = $("#filtro_filial option:selected").text();
        const params = new URLSearchParams({ ...filtros, ...extras, ordem: ordenacao[coluna] || "data_saida_entrada", direcao });
        abrirExportacao({ url: `${window.base_url || ""}/accounting/tax_mirror/exportar/${formato}?${params}`, formato, tabela, titulo: "Espelho fiscal" });
    });

    $("#filtro_texto").trigger("focus");
});

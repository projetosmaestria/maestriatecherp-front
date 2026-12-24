import { criarListagem, registros } from "./utils/listagem.js";
import { criarPrevia } from "./utils/detalhe.js";
import { ligarAcoes, urlNota } from "./utils/acoes.js";
import { api_get } from "../../helpers/api/get.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { ligarPreviaGrid } from "../../helpers/painel_detalhe.js";
import { avisoPermissao } from "../../helpers/permissao.js";
import { dataBr } from "../../helpers/acoes_registro.js";

/*
 * Contábil e Escrita > Escrita fiscal > Apurações > Faturamento detalhado (CONTABIL/RelFaturDetalhados.pas do desktop):
 * notas de entrada e de saída do período, com impostos nas colunas e na prévia, totais de entradas, saídas e geral e
 * exportação das notas do filtro ou só das selecionadas.
 */

const TELA = "contabil_faturamento_detalhado";
const CHAVE_FILTROS = "contabil_faturamento_detalhado_filtros";
const CHAVE_AVANCADO = "contabil_faturamento_detalhado_filtro_avancado";
const CAMPOS = { filial: "#filtro_filial", data_inicial: "#filtro_data_inicial", data_final: "#filtro_data_final", operacao: "#filtro_operacao", tipo: "#filtro_tipo", cancelada: "#filtro_cancelada" };
const MAX_DIAS = 366;
const MAX_NOTAS_PDF = 3000;
const MAX_SELECAO = 300; // os códigos vão no endereço da exportação
const PRINCIPAIS = [["produtos", "Produtos"], ["servicos", "Serviços"], ["desconto", "Desconto"], ["total", "Total das notas"]];
const DEMAIS = [["frete", "Frete"], ["seguro", "Seguro"], ["outras", "Outras despesas"], ["base_icms", "Base do ICMS"], ["icms", "ICMS"], ["base_st", "Base do ICMS ST"], ["st", "ICMS ST"], ["base_fcp", "Base do FCP"], ["fcp", "FCP"],
    ["base_fcp_st", "Base do FCP ST"], ["fcp_st", "FCP ST"], ["ipi", "IPI"], ["pis", "PIS/PASEP"], ["cofins", "COFINS"], ["csll", "CSLL"], ["iss", "ISSQN"], ["ibs", "IBS"], ["cbs", "CBS"]];
let totaisAtuais = null;
let todosTotais = false;
let filtroAvancado = null;

function lerFiltrosRapidos() {
    const f = { texto: $("#filtro_texto").val().trim() };
    Object.entries(CAMPOS).forEach(([campo, sel]) => { if ($(sel).val()) f[campo] = $(sel).val(); });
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

const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
/** Como no desktop: do dia 1º do mês até hoje, com todas as notas. */
function filtrosPadrao() {
    const hoje = new Date();
    $(["#filtro_texto", ...Object.values(CAMPOS)].join(", ")).val("");
    $("#filtro_data_inicial").val(iso(new Date(hoje.getFullYear(), hoje.getMonth(), 1)));
    $("#filtro_data_final").val(iso(hoje));
}

function restaurarFiltros() {
    filtrosPadrao();
    let salvos = null;
    try { salvos = JSON.parse(sessionStorage.getItem(CHAVE_FILTROS) || "null"); } catch (e) { /* armazenamento indisponível */ }
    if (!salvos) return;
    $("#filtro_texto").val(salvos.texto || "");
    Object.entries(CAMPOS).forEach(([campo, sel]) => {
        const valor = salvos[campo] || "";
        if ($(sel).is("select") ? $(sel).find("option").toArray().some((o) => o.value === String(valor)) : valor) $(sel).val(valor);
    });
}

/** Período que a API aceita; marca os campos e devolve a pendência ("" se está certo). */
function conferirPeriodo() {
    const [de, ate] = [$("#filtro_data_inicial").val(), $("#filtro_data_final").val()];
    let erro = "";
    if (!de || !ate) erro = "Informe as duas datas do período.";
    else if (de > ate) erro = "A data inicial não pode ser posterior à data final.";
    else if ((Date.parse(ate) - Date.parse(de)) / 86400000 >= MAX_DIAS) erro = `O período pode ter até ${MAX_DIAS} dias.`;
    $("#filtro_data_inicial, #filtro_data_final").toggleClass("is-invalid", !!erro);
    if (erro) $("#resumo_filtros").text(erro);
    return erro;
}

const reais = (v) => (Number(v) || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
function mostrarTotais() {
    const t = totaisAtuais;
    $("#card_totais").toggleClass("d-none", !t || !t.geral.notas);
    if (!t) return;
    const grupos = [t.entradas, t.saidas, t.geral];
    const linhas = todosTotais ? [...PRINCIPAIS, ...DEMAIS.filter(([k]) => t.geral[k])] : PRINCIPAIS;
    $("#totais_faturamento").html(`<table class="table table-sm mb-0">
        <thead><tr><th></th><th class="text-right">Entradas</th><th class="text-right">Saídas</th><th class="text-right">Geral</th></tr></thead>
        <tbody><tr><td>Notas</td>${grupos.map((g) => `<td class="text-right grid-numero">${(g.notas - g.canceladas).toLocaleString("pt-BR")}</td>`).join("")}</tr>
        ${linhas.map(([k, rotulo]) => `<tr${k === "total" ? ' class="font-weight-bold"' : ""}><td>${rotulo}</td>${grupos.map((g) => `<td class="text-right grid-numero">${reais(g[k])}</td>`).join("")}</tr>`).join("")}</tbody></table>`);
    $("#btnTodosTotais").text(todosTotais ? "Ocultar impostos e despesas" : "Ver impostos e despesas").attr("aria-expanded", String(todosTotais));
}

function descreverFiltros(total, totais) {
    totaisAtuais = totais;
    mostrarTotais();
    const divergentes = totais ? totais.geral.divergentes : 0;
    $("#aviso_divergencia").toggleClass("d-none", !divergentes).html(divergentes
        ? `<i class="fas fa-exclamation-triangle mr-1"></i>${divergentes === 1 ? "Uma nota tem" : `${divergentes.toLocaleString("pt-BR")} notas têm`} imposto dos itens diferente do gravado na nota. O relatório usa o dos itens. <a href="#" id="ver_divergentes" class="alert-link">Ver ${divergentes === 1 ? "a nota" : "essas notas"}</a>` : "");
    if (!totais) return;
    const f = lerFiltros();
    const partes = [];
    if (f.texto) partes.push(`"${f.texto}"`);
    if (f.filial) partes.push($("#filtro_filial option:selected").text());
    partes.push(`${dataBr(f.data_inicial)} a ${dataBr(f.data_final)}`);
    if (f.operacao) partes.push($("#filtro_operacao option:selected").text().toLowerCase());
    if (f.tipo) partes.push($("#filtro_tipo option:selected").text().toLowerCase());
    if (f.cancelada) partes.push($("#filtro_cancelada option:selected").text().toLowerCase());
    if (f.avancado) partes.push("filtro avançado");
    const canceladas = totais.geral.canceladas ? ` (${totais.geral.canceladas.toLocaleString("pt-BR")} ${totais.geral.canceladas === 1 ? "cancelada" : "canceladas"})` : "";
    $("#resumo_filtros").text(`${total.toLocaleString("pt-BR")} ${total === 1 ? "nota" : "notas"}${canceladas} · ${partes.join(" · ")}`);
}

$(async function () {
    let tabela = null;
    let ordenacao = {};

    const opcoes = await api_get("/contabil_faturamento_detalhado/opcoes").catch(() => null);
    const itens = (lista) => (Array.isArray(lista) ? lista : []).map((e) => $("<option>").val(e.valor).text(e.texto));
    $("#filtro_filial").append(itens(opcoes && opcoes.empresas));
    $("#filtro_tipo").append(itens(opcoes && opcoes.tipos));

    filtroAvancado = criarFiltroAvancado({
        tela: TELA,
        catalogo: "/contabil_faturamento_detalhado/filtros",
        nomeSingular: "nota",
        nomePlural: "notas",
        painel: "#painel_filtro_avancado",
        botao: "#btnFiltroAvancado",
        menuSalvos: "#menu_filtros_salvos",
        etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => api_get("/contabil_faturamento_detalhado", { ...lerFiltrosRapidos(), avancado: JSON.stringify(definicao), somente_total: 1 })
            .then((r) => (r && r.total !== undefined ? Number(r.total) : null)),
        aoAplicar: () => { guardarFiltros(); if (tabela) tabela.ajax.reload(); },
    });
    let avancadoSalvo = null;
    try { avancadoSalvo = JSON.parse(sessionStorage.getItem(CHAVE_AVANCADO) || "null"); } catch (e) { /* armazenamento indisponível */ }
    const [, colunasGrid] = await Promise.all([filtroAvancado.restaurar(avancadoSalvo), carregarColunasGrid(TELA)]);
    restaurarFiltros();

    const selecionados = () => (tabela ? tabela.column(0).checkboxes.selected().toArray() : []);
    const atualizarSelecionados = () => {
        const qtd = selecionados().length;
        $("#exportar_quais").text(qtd ? `${qtd === 1 ? "Só a nota selecionada" : `Só as ${qtd} notas selecionadas`}` : "Notas dos filtros aplicados");
    };

    const montarGrid = () => {
        if (tabela) tabela.destroy();
        ({ tabela, ordenacao } = criarListagem({ getFiltros: lerFiltros, aoCarregar: descreverFiltros, colunas: colunasEscolhidas(colunasGrid) }));
        tabela.on("select deselect draw", atualizarSelecionados);
    };
    montarGrid();
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: TELA, estado: colunasGrid, aoAplicar: montarGrid }));
    $("#datatable-list-faturamento").on("change", "#datatable-faturamento-lista input[type=checkbox]", () => setTimeout(atualizarSelecionados));

    // Prévia: clique na linha abre ao lado; duplo clique, Enter ou "Abrir a nota" abre o faturamento
    const previa = criarPrevia();
    ligarPreviaGrid({
        painel: previa, container: "#datatable-list-faturamento", grid: "#datatable-faturamento-lista", tabela: () => tabela,
        abrir: (codigo) => {
            const aviso = avisoPermissao("abrir");
            if (aviso) Swal.fire({ icon: "error", title: "Acesso Negado", html: aviso, confirmButtonText: "Entendi" });
            else location.href = urlNota(codigo);
        },
    });

    const exportar = (formato, codigos = selecionados()) => {
        if (conferirPeriodo()) { $("#filtro_data_inicial").trigger("focus"); return; }
        if (codigos.length > MAX_SELECAO) {
            Swal.fire({ icon: "info", title: "Muitas notas selecionadas", text: `Selecione até ${MAX_SELECAO} notas, ou use os filtros para exportar todas.`, confirmButtonText: "Entendi" });
            return;
        }
        const total = codigos.length || tabela.page.info().recordsDisplay;
        if (formato === "pdf" && total > MAX_NOTAS_PDF) {
            Swal.fire({ icon: "info", title: "Notas demais para o PDF", text: `O relatório em PDF sai com até ${MAX_NOTAS_PDF.toLocaleString("pt-BR")} notas, e o filtro tem ${total.toLocaleString("pt-BR")}. Reduza o período ou use a planilha.`, confirmButtonText: "Entendi" });
            return;
        }
        const [coluna, direcao] = tabela.order()[0] || [1, "asc"];
        const filtros = lerFiltros();
        const extras = { colunas: colunasGrid.atuais.join(",") };
        if (codigos.length) extras.codigos = codigos.join(",");
        if (filtros.avancado) extras.avancado_texto = filtroAvancado.descricao();
        if (filtros.filial) extras.filial_texto = $("#filtro_filial option:selected").text();
        if (filtros.tipo) extras.tipo_texto = $("#filtro_tipo option:selected").text();
        const params = new URLSearchParams({ ...filtros, ...extras, ordem: ordenacao[coluna] || "data", direcao });
        abrirExportacao({ url: `${window.base_url || ""}/accounting/detailed_billing/exportar/${formato}?${params}`, formato, total, titulo: "Faturamento detalhado" });
    };
    // Mais ações da grid e da prévia (o painel fica fora do container da grid)
    ligarAcoes("body", { registro: (codigo) => registros.get(codigo), exportar });

    const recarregar = () => {
        if (conferirPeriodo()) return;
        guardarFiltros();
        tabela.ajax.reload();
    };
    let temporizador = null;
    $("#filtro_texto").on("input", () => {
        clearTimeout(temporizador);
        temporizador = setTimeout(recarregar, 350);
    });
    $(Object.values(CAMPOS).join(", ")).on("change", recarregar);

    $("#btnLimparFiltros").on("click", () => {
        filtroAvancado.limpar();
        filtrosPadrao();
        recarregar();
        $("#filtro_texto").trigger("focus");
    });

    $("#btnTodosTotais").on("click", () => { todosTotais = !todosTotais; mostrarTotais(); });
    $("#aviso_divergencia").on("click", "#ver_divergentes", async (e) => {
        e.preventDefault();
        // Junto com o filtro avançado que já estiver aplicado
        const atual = filtroAvancado.definicao();
        const condicao = { campo: "diverge", operador: "sim" };
        const itens = !atual ? [condicao] : atual.op === "E" ? [...atual.itens, condicao] : [atual, condicao];
        if (!JSON.stringify(atual || {}).includes('"diverge"')) await filtroAvancado.restaurar({ aplicado: { op: "E", itens } });
        recarregar();
    });
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        exportar($(this).data("formato"));
    });

    $("#filtro_texto").trigger("focus");
});

import { api_get } from "../../helpers/api/get.js";
import { avisarErroApi } from "../../helpers/api/requisicao.js";
import { IDIOMA_DATATABLE } from "../../helpers/datatable_idioma.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas, formatarValor, prioridadeColuna } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { botaoMaisAcoes } from "../../helpers/acoes_registro.js";
import { buscarFornecedor, textoFornecedor } from "../../helpers/buscas/fornecedor.js";
import { itensMenu, executar } from "./utils/acoes.js";

/*
 * Financeiro > Relatórios gerenciais > Relatório de pagamentos (relatório 386 do desktop). A API
 * (/relatorio_pagamentos) filtra os títulos do contas a pagar, calcula juros e multa e totaliza pelo que o usuário
 * escolhe: no sintético, uma linha por grupo; no analítico, os títulos (com as colunas escolhidas) e a linha de cada
 * grupo com o subtotal. Esta tela monta os filtros, a grid, os quadros, o gráfico e a exportação.
 */

const TELA = "relatorio_pagamentos";
const CHAVE_FILTROS = "rp_filtros";
const CHAVE_AVANCADO = "rp_filtro_avancado";
const CHAVE_GRAFICO = "rp_grafico_fechado";
const PADRAO = { tipo: "sintetico", agrupar: "fornecedor", situacoes: ["pendentes"], tipo_data: "vencimento", periodo: "", agrupamento: "gerados" };
const DIREITA = new Set(["moeda", "quantidade", "numero", "percentual"]);
const PRIORIDADE = { titulo: 1, total_atualizado: 2, fornecedor: 3 };
// Filtros do painel "Mais filtros" (contam no selo do botão e abrem o painel ao voltar à tela)
const MAIS_FILTROS = ["posicao", "agrupamento", "fora_resultado", "nome_trocado"];
// Colunas fixas do sintético
const COLUNAS_SINTETICO = [
    { coluna: "nome", rotulo: "Grupo", tipo: "grupo", ordem: "nome" },
    { coluna: "titulos", rotulo: "Títulos", tipo: "numero", ordem: "titulos" },
    { coluna: "valor", rotulo: "Valor", tipo: "moeda", ordem: "valor" },
    { coluna: "desconto", rotulo: "Desconto", tipo: "moeda", ordem: "desconto" },
    { coluna: "juros", rotulo: "Juros", tipo: "moeda", ordem: "juros" },
    { coluna: "multa", rotulo: "Multa", tipo: "moeda", ordem: "multa" },
    { coluna: "valor_pago", rotulo: "Pago", tipo: "moeda", ordem: "valor_pago" },
    { coluna: "total_atualizado", rotulo: "Total c/ juros e multa", tipo: "moeda", ordem: "total_atualizado" },
    { coluna: "participacao", rotulo: "% do total", tipo: "percentual", ordem: "participacao" },
];
const SITUACAO = {
    pago: ["Pago", "badge-success"], pendente: ["Pendente", "badge-warning"], perdido: ["Perdido", "badge-danger"],
};

let filtroAvancado = null;
let colunasGrid = null;
let tabela = null;
let ordenacao = {};
let ultimo = null;
let grafico = null;
let opcoes = {};
let avisouErro = false;
let avisoMostrado = "";
let colunasAtuais = [];
// Linhas já carregadas (chave -> valores), para somar as marcadas de qualquer página
const linhasCarregadas = new Map();

const escapar = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const p2 = (x) => String(x).padStart(2, "0");
const iso = (d) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
const brl = (v) => Number(v || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const pct = (v) => (v === null || v === undefined ? "—" : `${Number(v).toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`);
const inteiro = (v) => Number(v || 0).toLocaleString("pt-BR");
const dataBr = (v) => String(v || "").split("-").reverse().join("/");
const analitico = () => $("#rp_tipo").val() === "analitico";
const situacoesMarcadas = () => $("#rp_situacoes input:checked").map((i, e) => e.value).get();

// ---------- Filtros ----------

function periodo() {
    const hoje = new Date();
    switch ($("#rp_periodo").val()) {
        case "mes":
            return { ini: iso(new Date(hoje.getFullYear(), hoje.getMonth(), 1)), fim: iso(new Date(hoje.getFullYear(), hoje.getMonth() + 1, 0)) };
        case "mes_anterior":
            return { ini: iso(new Date(hoje.getFullYear(), hoje.getMonth() - 1, 1)), fim: iso(new Date(hoje.getFullYear(), hoje.getMonth(), 0)) };
        case "proximo_mes":
            return { ini: iso(new Date(hoje.getFullYear(), hoje.getMonth() + 1, 1)), fim: iso(new Date(hoje.getFullYear(), hoje.getMonth() + 2, 0)) };
        case "ano":
            return { ini: `${hoje.getFullYear()}-01-01`, fim: `${hoje.getFullYear()}-12-31` };
        case "ate_hoje":
            return { ini: "", fim: iso(hoje) };
        case "personalizado":
            return { ini: $("#rp_data_inicial").val() || "", fim: $("#rp_data_final").val() || "" };
        default:
            return { ini: "", fim: "" };
    }
}

/** Filtros da tela sem o avançado (os mesmos da exportação). */
function lerFiltrosRapidos() {
    const { ini, fim } = periodo();
    const f = {
        tipo: $("#rp_tipo").val() || PADRAO.tipo,
        agrupar: $("#rp_agrupar").val() || PADRAO.agrupar,
        situacoes: situacoesMarcadas().join(","),
        tipo_data: $("#rp_tipo_data").val() || PADRAO.tipo_data,
        agrupamento: $("#rp_agrupamento").val() || PADRAO.agrupamento,
        nome: $("#rp_nome").val() || "R",
    };
    if (ini) f.data_inicial = ini;
    if (fim) f.data_final = fim;
    ["filial", "fornecedor", "tipo_pagamento", "posicao"].forEach((k) => { const v = String($(`#rp_${k}`).val() || "").trim(); if (v) f[k] = v; });
    if ($("#rp_fora_resultado").is(":checked")) f.fora_resultado = "S";
    const texto = $("#rp_texto").val().trim();
    if (texto) f.texto = texto;
    return f;
}

function lerFiltros() {
    const f = lerFiltrosRapidos();
    const avancado = filtroAvancado && filtroAvancado.definicao();
    if (avancado) f.avancado = JSON.stringify(avancado);
    return f;
}

/** Estado completo da tela (com o texto do fornecedor) para o sessionStorage. */
function estadoTela() {
    return {
        tipo: $("#rp_tipo").val(), agrupar: $("#rp_agrupar").val(), situacoes: situacoesMarcadas(), tipo_data: $("#rp_tipo_data").val(),
        periodo: $("#rp_periodo").val(), ini: $("#rp_data_inicial").val(), fim: $("#rp_data_final").val(), filial: $("#rp_filial").val(),
        texto: $("#rp_texto").val(), posicao: $("#rp_posicao").val(), agrupamento: $("#rp_agrupamento").val(), tipo_pagamento: $("#rp_tipo_pagamento").val(),
        nome: $("#rp_nome").val(), fora_resultado: $("#rp_fora_resultado").is(":checked"),
        fornecedor: $("#rp_fornecedor").val(), fornecedor_texto: $("#rp_fornecedor").val() ? $("#rp_fornecedor_texto").text() : "",
    };
}

function guardarFiltros() {
    try {
        sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify(estadoTela()));
        sessionStorage.setItem(CHAVE_AVANCADO, JSON.stringify(filtroAvancado ? filtroAvancado.estado() : null));
    } catch (e) { /* armazenamento indisponível */ }
}

const lerSalvo = (chave) => { try { return JSON.parse(sessionStorage.getItem(chave) || "null"); } catch (e) { return null; } };

/** Grava um select só se a opção existir (filtros salvos de outra sessão podem não valer mais). */
function escolher(seletor, valor) {
    if (valor !== undefined && valor !== null && $(seletor).find(`option[value="${String(valor).replace(/"/g, "")}"]`).length) $(seletor).val(valor);
}

function definirFornecedor(codigo, texto) {
    $("#rp_fornecedor").val(codigo || "");
    $("#rp_fornecedor_texto").text(codigo ? texto : "Todos").toggleClass("text-muted", !codigo);
}

/** Aplica um estado (padrão ou salvo) aos campos da tela. */
function aplicarEstado(s) {
    $("#rp_tipo").val(PADRAO.tipo); escolher("#rp_tipo", s.tipo);
    $("#rp_agrupar").val(PADRAO.agrupar); escolher("#rp_agrupar", s.agrupar);
    $("#rp_tipo_data").val(PADRAO.tipo_data); escolher("#rp_tipo_data", s.tipo_data);
    $("#rp_periodo").val(PADRAO.periodo); escolher("#rp_periodo", s.periodo);
    $("#rp_data_inicial").val(s.ini || "");
    $("#rp_data_final").val(s.fim || "");
    $("#rp_filial").val(""); escolher("#rp_filial", s.filial);
    $("#rp_tipo_pagamento").val(""); escolher("#rp_tipo_pagamento", s.tipo_pagamento);
    const marcar = s.situacoes && s.situacoes.length ? s.situacoes : PADRAO.situacoes;
    $("#rp_situacoes input").each((i, e) => { e.checked = marcar.includes(e.value); });
    $("#rp_texto").val(s.texto || "");
    $("#rp_posicao").val(s.posicao || "");
    $("#rp_agrupamento").val(PADRAO.agrupamento); escolher("#rp_agrupamento", s.agrupamento);
    $("#rp_nome").val(opcoes.nome_exibido || "R"); escolher("#rp_nome", s.nome);
    $("#rp_fora_resultado").prop("checked", !!s.fora_resultado);
    definirFornecedor(s.fornecedor, s.fornecedor_texto);
}

// ---------- Resumo dos filtros ----------

function contarMaisFiltros() {
    const f = lerFiltrosRapidos();
    const ativos = {
        posicao: !!f.posicao, agrupamento: f.agrupamento !== PADRAO.agrupamento,
        fora_resultado: !!f.fora_resultado, nome_trocado: f.nome !== (opcoes.nome_exibido || "R"),
    };
    const qtd = MAIS_FILTROS.filter((k) => ativos[k]).length;
    $(".mf-qtd").text(qtd).toggleClass("d-none", !qtd);
    return qtd;
}

/** Texto dos filtros (resumo da tela e cabeçalho da exportação). */
function textoFiltros() {
    const f = lerFiltrosRapidos();
    const partes = [];
    const opcao = (sel) => $(`${sel} option:selected`).text();
    partes.push(`Situação: ${$("#rp_situacoes input:checked").map((i, e) => $(`label[for=${e.id}]`).text()).get().join(", ").toLowerCase() || "nenhuma"}`);
    if (f.data_inicial || f.data_final) {
        const de = f.data_inicial ? dataBr(f.data_inicial) : "o início";
        partes.push(`${opcao("#rp_tipo_data")}: ${f.data_final ? `${de} a ${dataBr(f.data_final)}` : `a partir de ${de}`}`);
    }
    if (f.filial) partes.push(`Empresa: ${opcao("#rp_filial")}`);
    if (f.tipo_pagamento) partes.push(`Tipo de pagamento: ${opcao("#rp_tipo_pagamento")}`);
    if (f.fornecedor) partes.push(`Fornecedor: ${$("#rp_fornecedor_texto").text()}`);
    if (f.posicao) partes.push(`Posição em ${dataBr(f.posicao)}`);
    if (f.agrupamento !== PADRAO.agrupamento) partes.push(`Títulos agrupados: ${opcao("#rp_agrupamento").toLowerCase()}`);
    if (f.fora_resultado) partes.push("Com os planos fora do resultado");
    return partes;
}

function descreverFiltros(d) {
    const nome = analitico() ? (d.total === 1 ? "título" : "títulos") : (d.total === 1 ? "grupo" : "grupos");
    const partes = [`${inteiro(d.total)} ${nome}${d.agrupar !== "nenhum" ? ` por ${String(d.agrupamento || "").toLowerCase()}` : ""}`];
    partes.push(...textoFiltros().map((t) => t.charAt(0).toLowerCase() + t.slice(1)));
    if ($("#rp_texto").val().trim()) partes.push(`"${$("#rp_texto").val().trim()}"`);
    if (filtroAvancado && filtroAvancado.definicao()) partes.push("filtro avançado");
    $("#rp_resumo").text(partes.join(" · "));
}

// ---------- Quadros e gráfico ----------

function kpi(icone, nome, valor, extra = "", cor = "") {
    return `<div class="kpi">
        <div class="kpi-topo"><span class="kpi-icone" aria-hidden="true"${cor ? ` style="background:${cor}"` : ""}><i class="fas ${icone}"></i></span><span class="kpi-titulo">${nome}</span></div>
        <div class="kpi-valor">${valor}</div>${extra ? `<div class="kpi-var kpi-neutro">${extra}</div>` : ""}
    </div>`;
}

function desenharQuadros(d) {
    if (!d) return $("#rp_kpis").empty();
    const s = d.resumo;
    const ate = d.posicao ? `até ${dataBr(d.posicao)}` : "até hoje";
    $("#rp_kpis").html([
        kpi("fa-file-invoice-dollar", "Títulos", inteiro(s.titulos), `${inteiro(d.grupos_total)} ${d.grupos_total === 1 ? "grupo" : "grupos"}`),
        kpi("fa-dollar-sign", "Valor", brl(s.valor), `desconto ${brl(s.desconto)}`),
        kpi("fa-percentage", "Juros e multa", brl(Number(s.juros || 0) + Number(s.multa || 0)), `juros ${brl(s.juros)} · multa ${brl(s.multa)} (${ate})`, "#b45309"),
        kpi("fa-money-check-alt", "Pago", brl(s.valor_pago), "", "#15803d"),
        kpi("fa-calculator", "Total c/ juros e multa", brl(s.total_atualizado), d.rateio ? "rateios divididos na proporção" : ""),
    ].join(""));
}

function desenharGrafico(d) {
    const barras = (d && d.grafico) || [];
    $("#rp_grafico_titulo").text(barras.length && d.agrupar !== "nenhum"
        ? (d.agrupar === "vencimento" ? "Os maiores totais por vencimento" : `Os ${barras.length} maiores totais por ${String(d.agrupamento).toLowerCase()}`) : "Gráfico");
    if (typeof Chart === "undefined" || $("#rp_grafico_corpo").hasClass("d-none")) return;
    const dados = {
        labels: barras.map((b) => (String(b.nome).length > 28 ? `${String(b.nome).slice(0, 27)}…` : b.nome)),
        datasets: [{ label: "Total c/ juros e multa", data: barras.map((b) => b.total), backgroundColor: "#1e1d3f" }],
    };
    if (grafico) {
        grafico.data = dados;
        grafico.update();
        return;
    }
    grafico = new Chart(document.getElementById("rp_grafico").getContext("2d"), {
        type: "bar",
        data: dados,
        options: {
            responsive: true,
            maintainAspectRatio: false,
            legend: { display: false },
            tooltips: { callbacks: { title: (itens) => (barras[itens[0].index] || {}).nome || "", label: (item) => brl(item.yLabel) } },
            scales: {
                xAxes: [{ ticks: { autoSkip: true, maxRotation: 60, minRotation: 0 }, gridLines: { display: false } }],
                yAxes: [{ ticks: { beginAtZero: true, callback: (v) => Number(v).toLocaleString("pt-BR", { notation: "compact", maximumFractionDigits: 1 }) } }],
            },
        },
    });
}

// ---------- Grid ----------

function numero(valor, casas = 2) {
    return `<span class="grid-numero">${Number(valor).toLocaleString("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas })}</span>`;
}

const vazio = '<span class="grid-subtitulo">—</span>';
const DESENHOS = {
    grupo: (l) => `<div class="grid-titulo">${escapar(l.nome)}</div>${l.sub ? `<div class="grid-subtitulo">${escapar(l.sub)}</div>` : ""}`,
    titulo: (l) => `<div class="grid-titulo grid-numero">${escapar(l.documento || `Título ${l.codigo}`)}</div>`
        + `<div class="grid-subtitulo">${l.parcela ? `Parcela ${escapar(l.parcela)}` : ""}${l.rateio_percentual ? ` · rateio ${numero(l.rateio_percentual)}%` : ""}</div>`,
    fornecedor: (l) => `<div class="grid-titulo">${escapar(l.fornecedor_nome)}</div>${l.fornecedor_sub || l.fornecedor_telefone
        ? `<div class="grid-subtitulo">${escapar([l.fornecedor_sub, l.fornecedor_telefone].filter(Boolean).join(" · "))}</div>` : ""}`,
    situacao_titulo: (l) => { const s = SITUACAO[l.situacao]; return s ? `<span class="badge ${s[1]}">${s[0]}</span>` : vazio; },
    percentual: (l, c) => (l[c.dado] === null || l[c.dado] === undefined ? vazio : `${numero(l[c.dado], 2)}<span class="grid-subtitulo">%</span>`),
    numero: (l, c) => {
        if (c.coluna === "dias_atraso") return Number(l.dias_atraso) > 0 ? `<span class="grid-numero rp-atraso">${inteiro(l.dias_atraso)}</span>` : vazio;
        return formatarValor(c, l[c.dado]);
    },
};

function desenharCelula(c, l) {
    if (DESENHOS[c.tipo]) return DESENHOS[c.tipo](l, { ...c, dado: c.dado || c.coluna });
    return formatarValor(c, l[c.dado || c.coluna]);
}

/** Colunas da grid: fixas no sintético; as escolhidas pelo usuário no analítico. */
function colunasDoTipo() {
    if (!analitico()) return COLUNAS_SINTETICO.map((c) => (c.coluna === "nome" ? { ...c, rotulo: $("#rp_agrupar option:selected").text() || "Grupo" } : c));
    return colunasEscolhidas(colunasGrid);
}

/** Linha de total, célula a célula pelo DataTables (reescrever o <tfoot> desfaria o modo responsivo). */
function desenharTotal(colunas, s) {
    const linha = { ...s, nome: "Total geral", sub: "", documento: "Total geral", codigo: "", fornecedor_nome: "", participacao: 100 };
    colunas.forEach((c, i) => {
        const primeira = i === 0;
        const soma = ["moeda"].includes(c.tipo) || c.coluna === "titulos" || c.coluna === "participacao";
        $(tabela.column(i + 1).footer())
            .toggleClass("text-right text-nowrap", DIREITA.has(c.tipo))
            .html(primeira ? "Total geral" : soma && (linha[c.dado || c.coluna] !== undefined) ? desenharCelula(c, linha) : "");
    });
}

/** Analítico: a linha de cada grupo (nome e subtotal) antes do primeiro título dele na página. */
function desenharGrupos(d) {
    if (!d || d.tipo !== "analitico" || d.agrupar === "nenhum") return;
    const visiveis = tabela.columns(":visible").count();
    let anterior = null;
    tabela.rows({ page: "current" }).every(function () {
        const chave = this.node() && $(this.node()).attr("data-grupo");
        if (chave === undefined || chave === anterior) return;
        anterior = chave;
        const s = (d.subtotais || {})[chave] || {};
        const totais = `${inteiro(s.titulos)} ${s.titulos === 1 ? "título" : "títulos"} · valor ${brl(s.valor)} · juros e multa ${brl(Number(s.juros || 0) + Number(s.multa || 0))}`
            + ` · pago ${brl(s.valor_pago)} · <b>total ${brl(s.total_atualizado)}</b>`;
        $(this.node()).before(`<tr class="rp-grupo"><td colspan="${visiveis}"><div>${escapar(s.nome || $(this.node()).attr("data-grupo-nome"))}`
            + `${s.sub ? ` <span class="grid-subtitulo">${escapar(s.sub)}</span>` : ""}</div><div class="rp-grupo-totais">${totais}</div></td></tr>`);
    });
}

async function consultar(params) {
    const busca = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => { if (v !== undefined && v !== null && v !== "") busca.append(k, v); });
    const resposta = await fetch(`${api_url}/relatorio_pagamentos/?${busca}`, { method: "GET", headers });
    const dados = await resposta.json().catch(() => null);
    return { ok: resposta.ok, status: resposta.status, dados, mensagem: (dados && dados.message) || "" };
}

function montarGrid() {
    const colunas = colunasDoTipo();
    colunasAtuais = colunas;
    if (tabela) tabela.destroy();
    const ultima = colunas.length + 1;
    $("#rp_grid").html(`
        <table id="rp_tabela" class="table grid-padrao w-100">
            <thead><tr><th></th>${colunas.map((c) => `<th${DIREITA.has(c.tipo) ? ' class="text-right"' : ""}>${escapar(c.rotulo)}</th>`).join("")}<th></th></tr></thead>
            <tbody></tbody>
            <tfoot><tr><td></td>${colunas.map(() => "<td></td>").join("")}<td></td></tr></tfoot>
        </table>`);
    ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    linhasCarregadas.clear();
    let dadosPagina = null;

    tabela = $("#rp_tabela").DataTable({
        responsive: true,
        autoWidth: false,
        processing: true,
        serverSide: true,
        searching: false,
        pageLength: 50,
        lengthMenu: [[25, 50, 100, 500], [25, 50, 100, 500]],
        order: [],
        language: { ...IDIOMA_DATATABLE, processing: "Montando o relatório…" },
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        // Coluna 0: caixa de seleção com a chave da linha (soma e exportação das marcadas)
        columnDefs: [
            { targets: 0, orderable: false, checkboxes: { selectRow: true }, responsivePriority: 2, className: "all" },
            ...colunas.map((c, i) => ({
                targets: i + 1,
                orderable: !!c.ordem,
                responsivePriority: prioridadeColuna(PRIORIDADE, c, i),
                className: DIREITA.has(c.tipo) ? "text-right text-nowrap" : ["grupo", "fornecedor"].includes(c.tipo) ? "rp-largo" : "",
            })),
            { targets: ultima, orderable: false, responsivePriority: 4, className: "text-right text-nowrap" },
        ],
        select: { style: "multi", selector: "td:first-child" },
        createdRow: (linha, dados, indice) => {
            const l = dadosPagina && dadosPagina.data[indice];
            if (l && dadosPagina.tipo === "analitico") $(linha).attr({ "data-grupo": l.grupo_chave, "data-grupo-nome": l.grupo_nome });
        },
        drawCallback: () => desenharGrupos(dadosPagina),
        ajax: (data, callback) => {
            const ordem = data.order && data.order[0] ? data.order[0] : null;
            const params = { ...lerFiltros(), offset: data.start, limit: data.length };
            if (analitico()) params.colunas = colunas.map((c) => c.coluna).join(",");
            if (ordem && ordenacao[ordem.column]) Object.assign(params, { ordem: ordenacao[ordem.column], direcao: ordem.dir });
            if (!params.situacoes) {
                toastr["warning"]("Marque ao menos uma situação.");
                callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                return;
            }
            consultar(params)
                .then((r) => {
                    if (!r.ok) {
                        if (!avisouErro || r.status !== 403) avisarErroApi(r, "Não foi possível montar o relatório");
                        avisouErro = true;
                        ultimo = null;
                        dadosPagina = null;
                        desenharQuadros(null);
                        desenharGrafico(null);
                        callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                        return;
                    }
                    const d = r.dados;
                    // Visibilidade (sem empresa liberada, sem 143.07/162.01): a API avisa por que nada aparece
                    if (d.aviso && d.aviso !== avisoMostrado) toastr["warning"](d.aviso);
                    avisoMostrado = d.aviso || "";
                    ultimo = d;
                    dadosPagina = d;
                    desenharQuadros(d);
                    desenharGrafico(d);
                    desenharTotal(colunas, d.resumo);
                    callback({
                        draw: data.draw,
                        recordsTotal: d.total,
                        recordsFiltered: d.total,
                        data: d.data.map((l) => {
                            const chave = d.tipo === "analitico" ? String(l.linha) : String(l.chave);
                            linhasCarregadas.set(chave, l);
                            const menu = itensMenu(l, d.tipo, d.agrupar);
                            return [chave, ...colunas.map((c) => desenharCelula(c, l)), menu ? botaoMaisAcoes(menu) : ""];
                        }),
                    });
                    descreverFiltros(d);
                    resumirSelecionadas();
                })
                .catch(() => {
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    toastr["error"]("Não foi possível carregar o relatório. Tente novamente.");
                });
        },
    });
    // O modo responsivo esconde/mostra colunas: a linha do grupo acompanha a quantidade de colunas visíveis
    tabela.on("responsive-resize", () => $("#rp_tabela tr.rp-grupo td").attr("colspan", tabela.columns(":visible").count()));
}

const selecionadas = () => (tabela ? tabela.column(0).checkboxes.selected().toArray().map(String) : []);

/** Soma das linhas marcadas e a quantidade no menu Exportar (a exportação usa só elas). */
function resumirSelecionadas() {
    const chaves = selecionadas();
    $(".qtd-selecionados").text(chaves.length ? `(${chaves.length})` : "");
    const linhas = chaves.map((k) => linhasCarregadas.get(k)).filter(Boolean);
    if (!linhas.length) return $("#rp_selecao").addClass("d-none").empty();
    const total = linhas.reduce((t, l) => t + Number(l.total_atualizado || 0), 0);
    const valor = linhas.reduce((t, l) => t + Number(l.valor || 0), 0);
    const nome = analitico() ? (linhas.length === 1 ? "marcado" : "marcados") : (linhas.length === 1 ? "marcada" : "marcadas");
    $("#rp_selecao").removeClass("d-none").html(`<b>${linhas.length} ${nome}:</b> valor ${brl(valor)} · total c/ juros e multa ${brl(total)}`
        + ' <button type="button" class="btn btn-link btn-sm p-0 ml-1" id="btnLimparSelecao">limpar seleção</button>');
}

function recarregar({ voltarOrdem = false } = {}) {
    $("#rp_datas").toggleClass("d-none", $("#rp_periodo").val() !== "personalizado");
    contarMaisFiltros();
    guardarFiltros();
    if (!tabela) return;
    // Filtros novos: as linhas mudam, então a seleção começa de novo
    tabela.column(0).checkboxes.deselectAll();
    linhasCarregadas.clear();
    resumirSelecionadas();
    if (voltarOrdem) tabela.order([]);
    tabela.ajax.reload();
}

/** Tipo ou agrupamento mudou: as colunas mudam, então a grid é montada de novo. */
function remontar() {
    guardarFiltros();
    contarMaisFiltros();
    montarGrid();
}

// ---------- Início ----------

$(async function () {
    opcoes = (await api_get("/relatorio_pagamentos/opcoes").catch(() => null)) || {};
    if (typeof opcoes === "string" || !opcoes.agrupamentos) {
        avisarErroApi({ status: Number(String(opcoes || "").replace(/\D/g, "")) || 0, dados: null, mensagem: "" }, "Não foi possível abrir o relatório");
        opcoes = {};
    }
    (opcoes.agrupamentos || [{ valor: "fornecedor", texto: "Fornecedor" }]).forEach((a) => $("#rp_agrupar").append(new Option(a.texto, a.valor)));
    (opcoes.tipos_data || [{ valor: "vencimento", texto: "Vencimento" }]).forEach((t) => $("#rp_tipo_data").append(new Option(t.texto, t.valor)));
    (opcoes.empresas || []).forEach((e) => $("#rp_filial").append(new Option(e.texto, e.valor)));
    (opcoes.tipos_pagamento || []).forEach((t) => $("#rp_tipo_pagamento").append(new Option(t.texto, t.valor)));

    // Filtro avançado: condições sobre os títulos e o fornecedor, salvas por usuário ou para todos
    filtroAvancado = criarFiltroAvancado({
        tela: TELA,
        catalogo: "/relatorio_pagamentos/filtros",
        nomeSingular: "título",
        nomePlural: "títulos",
        painel: "#painel_filtro_avancado",
        botao: "#btnFiltroAvancado",
        menuSalvos: "#menu_filtros_salvos",
        etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => api_get("/relatorio_pagamentos/", { ...lerFiltrosRapidos(), tipo: "analitico", avancado: JSON.stringify(definicao), somente_total: 1 })
            .then((r) => (r && r.total !== undefined ? Number(r.total) : null)),
        aoAplicar: () => recarregar(),
    });
    [, colunasGrid] = await Promise.all([filtroAvancado.restaurar(lerSalvo(CHAVE_AVANCADO)), carregarColunasGrid(TELA)]);
    aplicarEstado(lerSalvo(CHAVE_FILTROS) || {});
    $("#rp_datas").toggleClass("d-none", $("#rp_periodo").val() !== "personalizado");
    if (contarMaisFiltros()) {
        $("#painel_mais_filtros").removeClass("d-none");
        $("#btnMaisFiltros").attr("aria-expanded", "true").addClass("active");
    }
    if (lerSalvo(CHAVE_GRAFICO)) alternarGrafico(false);
    montarGrid();

    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({
        tela: TELA,
        estado: colunasGrid,
        textos: { titulo: "Colunas dos títulos (relatório analítico)", ajuda: "Marque as colunas dos títulos no relatório analítico e use as setas para mudar a ordem. O sintético tem as colunas fixas dos totais. A escolha vale só para você." },
        aoAplicar: () => {
            if (analitico()) montarGrid();
            else toastr["info"]("As colunas escolhidas aparecem no relatório analítico.");
            resumirSelecionadas();
        },
    }));

    // Seleção: soma das linhas marcadas
    $("#rp_grid").on("change", "input[type=checkbox]", () => setTimeout(resumirSelecionadas));
    $("#rp_grid").on("select.dt deselect.dt", "table", () => setTimeout(resumirSelecionadas));
    $(document).on("click", "#btnLimparSelecao", () => { tabela.column(0).checkboxes.deselectAll(); resumirSelecionadas(); });

    // Ações da linha
    $("#rp_grid").on("click", "[data-acao-relatorio]", function (e) {
        e.preventDefault();
        executar($(this).data("acao-relatorio"), $(this).data("codigo"), lerFiltrosRapidos());
    });

    // Filtros
    $("#rp_tipo, #rp_agrupar").on("change", remontar);
    $("#rp_periodo").on("change", () => {
        if ($("#rp_periodo").val() === "personalizado") {
            const hoje = new Date();
            if (!$("#rp_data_inicial").val()) $("#rp_data_inicial").val(iso(new Date(hoje.getFullYear(), hoje.getMonth(), 1)));
            if (!$("#rp_data_final").val()) $("#rp_data_final").val(iso(new Date(hoje.getFullYear(), hoje.getMonth() + 1, 0)));
        }
        recarregar();
    });
    $("#rp_situacoes").on("change", "input", () => recarregar());
    $("#rp_tipo_data, #rp_data_inicial, #rp_data_final, #rp_filial, #rp_tipo_pagamento, #rp_posicao, #rp_agrupamento, #rp_nome, #rp_fora_resultado")
        .on("change", () => recarregar());

    let temporizador = null;
    $("#rp_texto").on("input", () => { clearTimeout(temporizador); temporizador = setTimeout(() => recarregar(), 400); });

    const abrirBuscaFornecedor = () => buscarFornecedor({
        titulo: "Filtrar pelo fornecedor",
        params: {},
        aoSelecionar: (r) => { definirFornecedor(r.codigo, textoFornecedor(r)); recarregar(); },
        aoLimpar: () => { definirFornecedor("", ""); recarregar(); },
        temValor: () => !!$("#rp_fornecedor").val(),
    });
    $("#rp_fornecedor_buscar, #rp_fornecedor_texto").on("click", abrirBuscaFornecedor);
    $("#rp_fornecedor_texto").on("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); abrirBuscaFornecedor(); } });

    $("#btnMaisFiltros").on("click", function () {
        const aberto = $("#painel_mais_filtros").toggleClass("d-none").is(":visible");
        $(this).attr("aria-expanded", aberto ? "true" : "false").toggleClass("active", aberto);
    });

    function alternarGrafico(abrir) {
        $("#rp_grafico_corpo").toggleClass("d-none", !abrir);
        $("#btnGrafico").attr("aria-expanded", abrir ? "true" : "false").find("i").toggleClass("fa-chevron-up", abrir).toggleClass("fa-chevron-down", !abrir);
        try { sessionStorage.setItem(CHAVE_GRAFICO, abrir ? "false" : "true"); } catch (e) { /* armazenamento indisponível */ }
        if (abrir && ultimo) desenharGrafico(ultimo);
    }
    $("#btnGrafico").on("click", () => alternarGrafico($("#rp_grafico_corpo").hasClass("d-none")));

    $("#btnLimparFiltros").on("click", () => {
        filtroAvancado.limpar();
        const tipoAntes = $("#rp_tipo").val();
        const agruparAntes = $("#rp_agrupar").val();
        aplicarEstado({});
        if (tipoAntes !== $("#rp_tipo").val() || agruparAntes !== $("#rp_agrupar").val()) remontar();
        else recarregar({ voltarOrdem: true });
    });

    // Exporta todas as linhas (ou só as marcadas) com os filtros e a ordem atuais
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const filtros = lerFiltros();
        if (!filtros.situacoes) return toastr["warning"]("Marque ao menos uma situação.");
        const extras = { descricao: textoFiltros().join(" · ") };
        if (analitico()) extras.colunas = colunasAtuais.map((c) => c.coluna).join(",");
        const ordem = tabela.order()[0];
        if (ordem && ordenacao[ordem[0]]) Object.assign(extras, { ordem: ordenacao[ordem[0]], direcao: ordem[1] });
        if (filtros.avancado) extras.avancado_texto = filtroAvancado.descricao();
        const marcadas = selecionadas();
        if (marcadas.length) extras.selecionados = marcadas.join("|");
        const params = new URLSearchParams({ ...filtros, ...extras });
        const url = `${window.base_url || ""}/financial/payments_report/exportar/${formato}?${params}`;
        abrirExportacao({ url, formato, tabela, titulo: "Relatório de pagamentos" });
    });
});

import { api_get } from "../../helpers/api/get.js";
import { avisarErroApi } from "../../helpers/api/requisicao.js";
import { IDIOMA_DATATABLE } from "../../helpers/datatable_idioma.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas, formatarValor, prioridadeColuna } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { botaoMaisAcoes } from "../../helpers/acoes_registro.js";
import { buscarCliente, textoCliente } from "../../helpers/buscas/cliente.js";
import { itensMenu, executar } from "./utils/acoes.js";

/*
 * Financeiro > Relatórios gerenciais > Relatório de recebimentos (relatório 375 do desktop). A API
 * (/relatorio_recebimentos) filtra os títulos do contas a receber, calcula juros e multa e totaliza pelo que o usuário
 * escolhe: no sintético, uma linha por grupo; no analítico, os títulos (com as colunas escolhidas) e a linha de cada
 * grupo com o subtotal. Esta tela monta os filtros, a grid, os quadros, o gráfico e a exportação.
 */

const TELA = "relatorio_recebimentos";
const CHAVE_FILTROS = "rr_filtros";
const CHAVE_AVANCADO = "rr_filtro_avancado";
const CHAVE_GRAFICO = "rr_grafico_fechado";
const PADRAO = { tipo: "sintetico", agrupar: "cliente", situacoes: ["pendentes"], tipo_data: "vencimento", periodo: "", agrupamento: "gerados", vencidos: "" };
const DIREITA = new Set(["moeda", "quantidade", "numero", "percentual"]);
const PRIORIDADE = { titulo: 1, total_atualizado: 2, cliente: 3 };
// Filtros do painel "Mais filtros" (contam no selo do botão e abrem o painel ao voltar à tela)
const MAIS_FILTROS = ["posicao", "agrupamento", "vencidos", "cartorio_pendente", "fora_resultado", "nome_trocado"];
// Colunas fixas do sintético
const COLUNAS_SINTETICO = [
    { coluna: "nome", rotulo: "Grupo", tipo: "grupo", ordem: "nome" },
    { coluna: "titulos", rotulo: "Títulos", tipo: "numero", ordem: "titulos" },
    { coluna: "valor", rotulo: "Valor", tipo: "moeda", ordem: "valor" },
    { coluna: "desconto", rotulo: "Desconto", tipo: "moeda", ordem: "desconto" },
    { coluna: "juros", rotulo: "Juros", tipo: "moeda", ordem: "juros" },
    { coluna: "multa", rotulo: "Multa", tipo: "moeda", ordem: "multa" },
    { coluna: "valor_pago", rotulo: "Recebido", tipo: "moeda", ordem: "valor_pago" },
    { coluna: "total_atualizado", rotulo: "Total c/ juros e multa", tipo: "moeda", ordem: "total_atualizado" },
    { coluna: "participacao", rotulo: "% do total", tipo: "percentual", ordem: "participacao" },
];
const SITUACAO = {
    recebido: ["Recebido", "badge-success"], pendente: ["Pendente", "badge-warning"], perdido: ["Perdido", "badge-danger"],
    caucao: ["Em caução", "badge-info"], cartorio: ["Em cartório", "badge-secondary"],
};

let filtroAvancado = null;
let colunasGrid = null;
let tabela = null;
let ordenacao = {};
let ultimo = null;
let grafico = null;
let opcoes = {};
let avisouErro = false;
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
const analitico = () => $("#rr_tipo").val() === "analitico";
const situacoesMarcadas = () => $("#rr_situacoes input:checked").map((i, e) => e.value).get();

// ---------- Filtros ----------

function periodo() {
    const hoje = new Date();
    switch ($("#rr_periodo").val()) {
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
            return { ini: $("#rr_data_inicial").val() || "", fim: $("#rr_data_final").val() || "" };
        default:
            return { ini: "", fim: "" };
    }
}

/** Filtros da tela sem o avançado (os mesmos da exportação). */
function lerFiltrosRapidos() {
    const { ini, fim } = periodo();
    const f = {
        tipo: $("#rr_tipo").val() || PADRAO.tipo,
        agrupar: $("#rr_agrupar").val() || PADRAO.agrupar,
        situacoes: situacoesMarcadas().join(","),
        tipo_data: $("#rr_tipo_data").val() || PADRAO.tipo_data,
        agrupamento: $("#rr_agrupamento").val() || PADRAO.agrupamento,
        nome: $("#rr_nome").val() || "R",
    };
    if (ini) f.data_inicial = ini;
    if (fim) f.data_final = fim;
    ["filial", "cliente", "posicao", "vencidos"].forEach((k) => { const v = String($(`#rr_${k}`).val() || "").trim(); if (v) f[k] = v; });
    if ($("#rr_cartorio_pendente").is(":checked")) f.cartorio_pendente = "S";
    if ($("#rr_fora_resultado").is(":checked")) f.fora_resultado = "S";
    const texto = $("#rr_texto").val().trim();
    if (texto) f.texto = texto;
    return f;
}

function lerFiltros() {
    const f = lerFiltrosRapidos();
    const avancado = filtroAvancado && filtroAvancado.definicao();
    if (avancado) f.avancado = JSON.stringify(avancado);
    return f;
}

/** Estado completo da tela (com o texto do cliente) para o sessionStorage. */
function estadoTela() {
    return {
        tipo: $("#rr_tipo").val(), agrupar: $("#rr_agrupar").val(), situacoes: situacoesMarcadas(), tipo_data: $("#rr_tipo_data").val(),
        periodo: $("#rr_periodo").val(), ini: $("#rr_data_inicial").val(), fim: $("#rr_data_final").val(), filial: $("#rr_filial").val(),
        texto: $("#rr_texto").val(), posicao: $("#rr_posicao").val(), agrupamento: $("#rr_agrupamento").val(), vencidos: $("#rr_vencidos").val(),
        nome: $("#rr_nome").val(), cartorio_pendente: $("#rr_cartorio_pendente").is(":checked"), fora_resultado: $("#rr_fora_resultado").is(":checked"),
        cliente: $("#rr_cliente").val(), cliente_texto: $("#rr_cliente").val() ? $("#rr_cliente_texto").text() : "",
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

function definirCliente(codigo, texto) {
    $("#rr_cliente").val(codigo || "");
    $("#rr_cliente_texto").text(codigo ? texto : "Todos").toggleClass("text-muted", !codigo);
}

/** Aplica um estado (padrão ou salvo) aos campos da tela. */
function aplicarEstado(s) {
    $("#rr_tipo").val(PADRAO.tipo); escolher("#rr_tipo", s.tipo);
    $("#rr_agrupar").val(PADRAO.agrupar); escolher("#rr_agrupar", s.agrupar);
    $("#rr_tipo_data").val(PADRAO.tipo_data); escolher("#rr_tipo_data", s.tipo_data);
    $("#rr_periodo").val(PADRAO.periodo); escolher("#rr_periodo", s.periodo);
    $("#rr_data_inicial").val(s.ini || "");
    $("#rr_data_final").val(s.fim || "");
    $("#rr_filial").val(""); escolher("#rr_filial", s.filial);
    const marcar = s.situacoes && s.situacoes.length ? s.situacoes : PADRAO.situacoes;
    $("#rr_situacoes input").each((i, e) => { e.checked = marcar.includes(e.value); });
    $("#rr_texto").val(s.texto || "");
    $("#rr_posicao").val(s.posicao || "");
    $("#rr_agrupamento").val(PADRAO.agrupamento); escolher("#rr_agrupamento", s.agrupamento);
    $("#rr_vencidos").val(PADRAO.vencidos); escolher("#rr_vencidos", s.vencidos);
    $("#rr_nome").val(opcoes.nome_exibido || "R"); escolher("#rr_nome", s.nome);
    $("#rr_cartorio_pendente").prop("checked", !!s.cartorio_pendente);
    $("#rr_fora_resultado").prop("checked", !!s.fora_resultado);
    definirCliente(s.cliente, s.cliente_texto);
}

// ---------- Resumo dos filtros ----------

function contarMaisFiltros() {
    const f = lerFiltrosRapidos();
    const ativos = {
        posicao: !!f.posicao, agrupamento: f.agrupamento !== PADRAO.agrupamento, vencidos: !!f.vencidos,
        cartorio_pendente: !!f.cartorio_pendente, fora_resultado: !!f.fora_resultado, nome_trocado: f.nome !== (opcoes.nome_exibido || "R"),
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
    partes.push(`Situação: ${$("#rr_situacoes input:checked").map((i, e) => $(`label[for=${e.id}]`).text()).get().join(", ").toLowerCase() || "nenhuma"}`);
    if (f.data_inicial || f.data_final) {
        const de = f.data_inicial ? dataBr(f.data_inicial) : "o início";
        partes.push(`${opcao("#rr_tipo_data")}: ${f.data_final ? `${de} a ${dataBr(f.data_final)}` : `a partir de ${de}`}`);
    }
    if (f.filial) partes.push(`Empresa: ${opcao("#rr_filial")}`);
    if (f.cliente) partes.push(`Cliente: ${$("#rr_cliente_texto").text()}`);
    if (f.posicao) partes.push(`Posição em ${dataBr(f.posicao)}`);
    if (f.agrupamento !== PADRAO.agrupamento) partes.push(`Títulos agrupados: ${opcao("#rr_agrupamento").toLowerCase()}`);
    if (f.vencidos) partes.push(opcao("#rr_vencidos"));
    if (f.cartorio_pendente) partes.push("Em cartório: só os não recebidos");
    if (f.fora_resultado) partes.push("Com os planos fora do resultado");
    return partes;
}

function descreverFiltros(d) {
    const nome = analitico() ? (d.total === 1 ? "título" : "títulos") : (d.total === 1 ? "grupo" : "grupos");
    const partes = [`${inteiro(d.total)} ${nome}${d.agrupar !== "nenhum" ? ` por ${String(d.agrupamento || "").toLowerCase()}` : ""}`];
    partes.push(...textoFiltros().map((t) => t.charAt(0).toLowerCase() + t.slice(1)));
    if ($("#rr_texto").val().trim()) partes.push(`"${$("#rr_texto").val().trim()}"`);
    if (filtroAvancado && filtroAvancado.definicao()) partes.push("filtro avançado");
    $("#rr_resumo").text(partes.join(" · "));
}

// ---------- Quadros e gráfico ----------

function kpi(icone, nome, valor, extra = "", cor = "") {
    return `<div class="kpi">
        <div class="kpi-topo"><span class="kpi-icone" aria-hidden="true"${cor ? ` style="background:${cor}"` : ""}><i class="fas ${icone}"></i></span><span class="kpi-titulo">${nome}</span></div>
        <div class="kpi-valor">${valor}</div>${extra ? `<div class="kpi-var kpi-neutro">${extra}</div>` : ""}
    </div>`;
}

function desenharQuadros(d) {
    if (!d) return $("#rr_kpis").empty();
    const s = d.resumo;
    const ate = d.posicao ? `até ${dataBr(d.posicao)}` : "até hoje";
    $("#rr_kpis").html([
        kpi("fa-file-invoice-dollar", "Títulos", inteiro(s.titulos), `${inteiro(d.grupos_total)} ${d.grupos_total === 1 ? "grupo" : "grupos"}`),
        kpi("fa-dollar-sign", "Valor", brl(s.valor), `desconto ${brl(s.desconto)}${Number(s.acrescimo) ? ` · acréscimo ${brl(s.acrescimo)}` : ""}`),
        kpi("fa-percentage", "Juros e multa", brl(Number(s.juros || 0) + Number(s.multa || 0)), `juros ${brl(s.juros)} · multa ${brl(s.multa)} (${ate})`, "#b45309"),
        kpi("fa-hand-holding-usd", "Recebido", brl(s.valor_pago), "", "#15803d"),
        kpi("fa-calculator", "Total c/ juros e multa", brl(s.total_atualizado), d.rateio ? "rateios divididos na proporção" : ""),
    ].join(""));
}

function desenharGrafico(d) {
    const barras = (d && d.grafico) || [];
    $("#rr_grafico_titulo").text(barras.length && d.agrupar !== "nenhum"
        ? (d.agrupar === "vencimento" ? "Os maiores totais por vencimento" : `Os ${barras.length} maiores totais por ${String(d.agrupamento).toLowerCase()}`) : "Gráfico");
    if (typeof Chart === "undefined" || $("#rr_grafico_corpo").hasClass("d-none")) return;
    const dados = {
        labels: barras.map((b) => (String(b.nome).length > 28 ? `${String(b.nome).slice(0, 27)}…` : b.nome)),
        datasets: [{ label: "Total c/ juros e multa", data: barras.map((b) => b.total), backgroundColor: "#1e1d3f" }],
    };
    if (grafico) {
        grafico.data = dados;
        grafico.update();
        return;
    }
    grafico = new Chart(document.getElementById("rr_grafico").getContext("2d"), {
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
    cliente: (l) => `<div class="grid-titulo">${escapar(l.cliente_nome)}</div>${l.cliente_sub || l.cliente_telefone
        ? `<div class="grid-subtitulo">${escapar([l.cliente_sub, l.cliente_telefone].filter(Boolean).join(" · "))}</div>` : ""}`,
    situacao_titulo: (l) => { const s = SITUACAO[l.situacao]; return s ? `<span class="badge ${s[1]}">${s[0]}</span>` : vazio; },
    percentual: (l, c) => (l[c.dado] === null || l[c.dado] === undefined ? vazio : `${numero(l[c.dado], 2)}<span class="grid-subtitulo">%</span>`),
    numero: (l, c) => {
        if (c.coluna === "dias_atraso") return Number(l.dias_atraso) > 0 ? `<span class="grid-numero rr-atraso">${inteiro(l.dias_atraso)}</span>` : vazio;
        return formatarValor(c, l[c.dado]);
    },
};

function desenharCelula(c, l) {
    if (DESENHOS[c.tipo]) return DESENHOS[c.tipo](l, { ...c, dado: c.dado || c.coluna });
    return formatarValor(c, l[c.dado || c.coluna]);
}

/** Colunas da grid: fixas no sintético; as escolhidas pelo usuário no analítico. */
function colunasDoTipo() {
    if (!analitico()) return COLUNAS_SINTETICO.map((c) => (c.coluna === "nome" ? { ...c, rotulo: $("#rr_agrupar option:selected").text() || "Grupo" } : c));
    return colunasEscolhidas(colunasGrid);
}

/** Linha de total, célula a célula pelo DataTables (reescrever o <tfoot> desfaria o modo responsivo). */
function desenharTotal(colunas, s) {
    const linha = { ...s, nome: "Total geral", sub: "", documento: "Total geral", codigo: "", cliente_nome: "", participacao: 100 };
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
            + ` · recebido ${brl(s.valor_pago)} · <b>total ${brl(s.total_atualizado)}</b>`;
        $(this.node()).before(`<tr class="rr-grupo"><td colspan="${visiveis}"><div>${escapar(s.nome || $(this.node()).attr("data-grupo-nome"))}`
            + `${s.sub ? ` <span class="grid-subtitulo">${escapar(s.sub)}</span>` : ""}</div><div class="rr-grupo-totais">${totais}</div></td></tr>`);
    });
}

async function consultar(params) {
    const busca = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => { if (v !== undefined && v !== null && v !== "") busca.append(k, v); });
    const resposta = await fetch(`${api_url}/relatorio_recebimentos/?${busca}`, { method: "GET", headers });
    const dados = await resposta.json().catch(() => null);
    return { ok: resposta.ok, status: resposta.status, dados, mensagem: (dados && dados.message) || "" };
}

function montarGrid() {
    const colunas = colunasDoTipo();
    colunasAtuais = colunas;
    if (tabela) tabela.destroy();
    const ultima = colunas.length + 1;
    $("#rr_grid").html(`
        <table id="rr_tabela" class="table grid-padrao w-100">
            <thead><tr><th></th>${colunas.map((c) => `<th${DIREITA.has(c.tipo) ? ' class="text-right"' : ""}>${escapar(c.rotulo)}</th>`).join("")}<th></th></tr></thead>
            <tbody></tbody>
            <tfoot><tr><td></td>${colunas.map(() => "<td></td>").join("")}<td></td></tr></tfoot>
        </table>`);
    ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    linhasCarregadas.clear();
    let dadosPagina = null;

    tabela = $("#rr_tabela").DataTable({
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
                className: DIREITA.has(c.tipo) ? "text-right text-nowrap" : ["grupo", "cliente"].includes(c.tipo) ? "rr-largo" : "",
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
    tabela.on("responsive-resize", () => $("#rr_tabela tr.rr-grupo td").attr("colspan", tabela.columns(":visible").count()));
}

const selecionadas = () => (tabela ? tabela.column(0).checkboxes.selected().toArray().map(String) : []);

/** Soma das linhas marcadas e a quantidade no menu Exportar (a exportação usa só elas). */
function resumirSelecionadas() {
    const chaves = selecionadas();
    $(".qtd-selecionados").text(chaves.length ? `(${chaves.length})` : "");
    const linhas = chaves.map((k) => linhasCarregadas.get(k)).filter(Boolean);
    if (!linhas.length) return $("#rr_selecao").addClass("d-none").empty();
    const total = linhas.reduce((t, l) => t + Number(l.total_atualizado || 0), 0);
    const valor = linhas.reduce((t, l) => t + Number(l.valor || 0), 0);
    const nome = analitico() ? (linhas.length === 1 ? "marcado" : "marcados") : (linhas.length === 1 ? "marcada" : "marcadas");
    $("#rr_selecao").removeClass("d-none").html(`<b>${linhas.length} ${nome}:</b> valor ${brl(valor)} · total c/ juros e multa ${brl(total)}`
        + ' <button type="button" class="btn btn-link btn-sm p-0 ml-1" id="btnLimparSelecao">limpar seleção</button>');
}

function recarregar({ voltarOrdem = false } = {}) {
    $("#rr_datas").toggleClass("d-none", $("#rr_periodo").val() !== "personalizado");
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
    opcoes = (await api_get("/relatorio_recebimentos/opcoes").catch(() => null)) || {};
    if (typeof opcoes === "string" || !opcoes.agrupamentos) {
        avisarErroApi({ status: Number(String(opcoes || "").replace(/\D/g, "")) || 0, dados: null, mensagem: "" }, "Não foi possível abrir o relatório");
        opcoes = {};
    }
    (opcoes.agrupamentos || [{ valor: "cliente", texto: "Cliente" }]).forEach((a) => $("#rr_agrupar").append(new Option(a.texto, a.valor)));
    (opcoes.tipos_data || [{ valor: "vencimento", texto: "Vencimento" }]).forEach((t) => $("#rr_tipo_data").append(new Option(t.texto, t.valor)));
    (opcoes.empresas || []).forEach((e) => $("#rr_filial").append(new Option(e.texto, e.valor)));

    // Filtro avançado: condições sobre os títulos e o cliente, salvas por usuário ou para todos
    filtroAvancado = criarFiltroAvancado({
        tela: TELA,
        catalogo: "/relatorio_recebimentos/filtros",
        nomeSingular: "título",
        nomePlural: "títulos",
        painel: "#painel_filtro_avancado",
        botao: "#btnFiltroAvancado",
        menuSalvos: "#menu_filtros_salvos",
        etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => api_get("/relatorio_recebimentos/", { ...lerFiltrosRapidos(), tipo: "analitico", avancado: JSON.stringify(definicao), somente_total: 1 })
            .then((r) => (r && r.total !== undefined ? Number(r.total) : null)),
        aoAplicar: () => recarregar(),
    });
    [, colunasGrid] = await Promise.all([filtroAvancado.restaurar(lerSalvo(CHAVE_AVANCADO)), carregarColunasGrid(TELA)]);
    aplicarEstado(lerSalvo(CHAVE_FILTROS) || {});
    $("#rr_datas").toggleClass("d-none", $("#rr_periodo").val() !== "personalizado");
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
    $("#rr_grid").on("change", "input[type=checkbox]", () => setTimeout(resumirSelecionadas));
    $("#rr_grid").on("select.dt deselect.dt", "table", () => setTimeout(resumirSelecionadas));
    $(document).on("click", "#btnLimparSelecao", () => { tabela.column(0).checkboxes.deselectAll(); resumirSelecionadas(); });

    // Ações da linha
    $("#rr_grid").on("click", "[data-acao-relatorio]", function (e) {
        e.preventDefault();
        executar($(this).data("acao-relatorio"), $(this).data("codigo"), lerFiltrosRapidos());
    });

    // Filtros
    $("#rr_tipo, #rr_agrupar").on("change", remontar);
    $("#rr_periodo").on("change", () => {
        if ($("#rr_periodo").val() === "personalizado") {
            const hoje = new Date();
            if (!$("#rr_data_inicial").val()) $("#rr_data_inicial").val(iso(new Date(hoje.getFullYear(), hoje.getMonth(), 1)));
            if (!$("#rr_data_final").val()) $("#rr_data_final").val(iso(new Date(hoje.getFullYear(), hoje.getMonth() + 1, 0)));
        }
        recarregar();
    });
    $("#rr_situacoes").on("change", "input", () => recarregar());
    $("#rr_tipo_data, #rr_data_inicial, #rr_data_final, #rr_filial, #rr_posicao, #rr_agrupamento, #rr_vencidos, #rr_nome, #rr_cartorio_pendente, #rr_fora_resultado")
        .on("change", () => recarregar());

    let temporizador = null;
    $("#rr_texto").on("input", () => { clearTimeout(temporizador); temporizador = setTimeout(() => recarregar(), 400); });

    const abrirBuscaCliente = () => buscarCliente({
        titulo: "Filtrar pelo cliente",
        params: {},
        aoSelecionar: (r) => { definirCliente(r.codigo, textoCliente(r)); recarregar(); },
        aoLimpar: () => { definirCliente("", ""); recarregar(); },
        temValor: () => !!$("#rr_cliente").val(),
    });
    $("#rr_cliente_buscar, #rr_cliente_texto").on("click", abrirBuscaCliente);
    $("#rr_cliente_texto").on("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); abrirBuscaCliente(); } });

    $("#btnMaisFiltros").on("click", function () {
        const aberto = $("#painel_mais_filtros").toggleClass("d-none").is(":visible");
        $(this).attr("aria-expanded", aberto ? "true" : "false").toggleClass("active", aberto);
    });

    function alternarGrafico(abrir) {
        $("#rr_grafico_corpo").toggleClass("d-none", !abrir);
        $("#btnGrafico").attr("aria-expanded", abrir ? "true" : "false").find("i").toggleClass("fa-chevron-up", abrir).toggleClass("fa-chevron-down", !abrir);
        try { sessionStorage.setItem(CHAVE_GRAFICO, abrir ? "false" : "true"); } catch (e) { /* armazenamento indisponível */ }
        if (abrir && ultimo) desenharGrafico(ultimo);
    }
    $("#btnGrafico").on("click", () => alternarGrafico($("#rr_grafico_corpo").hasClass("d-none")));

    $("#btnLimparFiltros").on("click", () => {
        filtroAvancado.limpar();
        const tipoAntes = $("#rr_tipo").val();
        const agruparAntes = $("#rr_agrupar").val();
        aplicarEstado({});
        if (tipoAntes !== $("#rr_tipo").val() || agruparAntes !== $("#rr_agrupar").val()) remontar();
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
        const url = `${window.base_url || ""}/financial/receipts_report/exportar/${formato}?${params}`;
        abrirExportacao({ url, formato, tabela, titulo: "Relatório de recebimentos" });
    });
});

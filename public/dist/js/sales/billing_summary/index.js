import { api_get } from "../../helpers/api/get.js";
import { avisarErroApi } from "../../helpers/api/requisicao.js";
import { IDIOMA_DATATABLE } from "../../helpers/datatable_idioma.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas, formatarValor, prioridadeColuna } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { botaoMaisAcoes } from "../../helpers/acoes_registro.js";
import { buscarCliente, textoCliente } from "../../helpers/buscas/cliente.js";
import { buscarFornecedor, textoFornecedor } from "../../helpers/buscas/fornecedor.js";
import { buscarColaborador, textoColaborador } from "../../helpers/buscas/colaborador.js";
import { buscarProduto, textoProduto } from "../../helpers/buscas/produto.js";
import { itensMenu, executar } from "./utils/acoes.js";

/*
 * Vendas > Relatórios gerenciais > Resumo de faturamentos (relatório 342 do desktop). A API (/resumo_faturamentos)
 * agrupa as notas do período pelo que o usuário escolhe e devolve as linhas, o total geral (quadros e rodapé da grid)
 * e as barras do gráfico; esta tela monta os filtros, a grid com as colunas escolhidas, o gráfico e a exportação.
 */

const TELA = "resumo_faturamentos";
const CHAVE_FILTROS = "rf_filtros";
const CHAVE_AVANCADO = "rf_filtro_avancado";
const CHAVE_GRAFICO = "rf_grafico_fechado";
const NFE = ["A", "N", "D", "R"];
const PADRAO = { agrupar: "vendedor", periodo: "mes", situacao: "normais" };
const DIREITA = new Set(["moeda", "quantidade", "numero", "percentual"]);
// Colunas que ficam por último no "+" do celular (o agrupamento sempre visível; depois o total)
const PRIORIDADE = { nome: 1, total: 2, participacao: 3 };
// Filtros do painel "Mais filtros" (contam no selo do botão e abrem o painel ao voltar à tela)
const MAIS_FILTROS = ["transacoes", "series", "centros", "fornecedor", "forma_pagamento", "pessoa", "produto", "grupo", "so_bi", "com_sem_estoque", "primeiros", "nfe_alterado"];
const BUSCAS = { cliente: "Todos", vendedor: "Todos", fornecedor: "Todos", produto: "Todos" };
// Colunas que só têm valor nos agrupamentos por item (produto, grupo e marca) ou só no de produto: fora deles somem
const SO_ITEM = new Set(["quantidade", "quantidade_nota"]);
const SO_PRODUTO = new Set(["unidade"]);
// Serviços não existem nos itens de produto: nos agrupamentos por item essas colunas sempre dariam zero
const SO_NOTA = new Set(["servicos", "desc_serv"]);

let filtroAvancado = null;
let colunasGrid = null;
let tabela = null;
let ordenacao = {};
let ultimo = null;
let grafico = null;
let opcoes = {};
let avisouErro = false;
// Linhas já carregadas (chave -> valores), para somar as marcadas de qualquer página
const linhasCarregadas = new Map();

const escapar = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const p2 = (x) => String(x).padStart(2, "0");
const iso = (d) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
const brl = (v) => Number(v || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const pct = (v) => (v === null || v === undefined ? "—" : `${Number(v).toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`);
const inteiro = (v) => Number(v || 0).toLocaleString("pt-BR");
const dataBr = (v) => String(v || "").split("-").reverse().join("/");
const valores = (sel) => ($(sel).val() || []).map(String).filter(Boolean);

// ---------- Filtros ----------

function periodo() {
    const hoje = new Date();
    switch ($("#rf_periodo").val()) {
        case "mes_anterior":
            return { ini: iso(new Date(hoje.getFullYear(), hoje.getMonth() - 1, 1)), fim: iso(new Date(hoje.getFullYear(), hoje.getMonth(), 0)) };
        case "ano":
            return { ini: `${hoje.getFullYear()}-01-01`, fim: iso(hoje) };
        case "12meses":
            return { ini: iso(new Date(hoje.getFullYear(), hoje.getMonth() - 11, 1)), fim: iso(hoje) };
        case "personalizado":
            if ($("#rf_data_inicial").val() && $("#rf_data_final").val()) return { ini: $("#rf_data_inicial").val(), fim: $("#rf_data_final").val() };
        // falls through
        default:
            return { ini: iso(new Date(hoje.getFullYear(), hoje.getMonth(), 1)), fim: iso(hoje) };
    }
}

const nfeMarcadas = () => NFE.filter((s) => $(`#rf_nfe_${s}`).is(":checked"));

/** Filtros da tela sem o avançado (os mesmos da exportação). */
function lerFiltrosRapidos() {
    const { ini, fim } = periodo();
    const f = {
        data_inicial: ini,
        data_final: fim,
        agrupar: $("#rf_agrupar").val() || PADRAO.agrupar,
        situacao: $("#rf_situacao").val() || PADRAO.situacao,
    };
    const simples = { filial: "#rf_filial", tipo_transacao: "#rf_tipo_transacao", ent_sai: "#rf_ent_sai", cliente: "#rf_cliente", vendedor: "#rf_vendedor",
        fornecedor: "#rf_fornecedor", forma_pagamento: "#rf_forma_pagamento", pessoa: "#rf_pessoa", produto: "#rf_produto", grupo: "#rf_grupo" };
    Object.entries(simples).forEach(([k, sel]) => { const v = String($(sel).val() || "").trim(); if (v) f[k] = v; });
    [["transacoes", "#rf_transacoes"], ["series", "#rf_series"], ["centros", "#rf_centros"]].forEach(([k, sel]) => { const v = valores(sel); if (v.length) f[k] = v.join(","); });
    if ($("#rf_so_bi").is(":checked")) f.so_bi = "S";
    if ($("#rf_com_sem_estoque").is(":checked")) f.com_sem_estoque = "S";
    const marcadas = nfeMarcadas();
    if (marcadas.length !== NFE.length) f.nfe = marcadas.length ? marcadas.join(",") : "-";
    const primeiros = parseInt($("#rf_primeiros").val(), 10);
    if (primeiros > 0) f.primeiros = String(primeiros);
    const texto = $("#rf_texto").val().trim();
    if (texto) f.texto = texto;
    return f;
}

function lerFiltros() {
    const f = lerFiltrosRapidos();
    const avancado = filtroAvancado && filtroAvancado.definicao();
    if (avancado) f.avancado = JSON.stringify(avancado);
    return f;
}

/** Estado completo da tela (com os textos das buscas) para o sessionStorage. */
function estadoTela() {
    const e = {
        agrupar: $("#rf_agrupar").val(), periodo: $("#rf_periodo").val(), ini: $("#rf_data_inicial").val(), fim: $("#rf_data_final").val(),
        filial: $("#rf_filial").val(), tipo_transacao: $("#rf_tipo_transacao").val(), ent_sai: $("#rf_ent_sai").val(), situacao: $("#rf_situacao").val(),
        texto: $("#rf_texto").val(), transacoes: valores("#rf_transacoes"), series: valores("#rf_series"), centros: valores("#rf_centros"),
        forma_pagamento: $("#rf_forma_pagamento").val(), pessoa: $("#rf_pessoa").val(), grupo: $("#rf_grupo").val(), so_bi: $("#rf_so_bi").is(":checked"),
        com_sem_estoque: $("#rf_com_sem_estoque").is(":checked"), primeiros: $("#rf_primeiros").val(), nfe: nfeMarcadas(),
    };
    Object.keys(BUSCAS).forEach((k) => { e[k] = $(`#rf_${k}`).val(); e[`${k}_texto`] = $(`#rf_${k}`).val() ? $(`#rf_${k}_texto`).text() : ""; });
    return e;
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

function definirEscolha(campo, codigo, texto) {
    $(`#rf_${campo}`).val(codigo || "");
    $(`#rf_${campo}_texto`).text(codigo ? texto : BUSCAS[campo]).toggleClass("text-muted", !codigo);
}

/** Aplica um estado (padrão ou salvo) aos campos da tela. */
function aplicarEstado(s) {
    $("#rf_agrupar").val(PADRAO.agrupar); escolher("#rf_agrupar", s.agrupar);
    $("#rf_periodo").val(PADRAO.periodo); escolher("#rf_periodo", s.periodo);
    $("#rf_data_inicial").val(s.ini || "");
    $("#rf_data_final").val(s.fim || "");
    ["filial", "tipo_transacao", "ent_sai", "forma_pagamento", "pessoa", "grupo"].forEach((k) => { $(`#rf_${k}`).val(""); escolher(`#rf_${k}`, s[k]); });
    $("#rf_situacao").val(PADRAO.situacao); escolher("#rf_situacao", s.situacao);
    $("#rf_texto").val(s.texto || "");
    $("#rf_transacoes").val(s.transacoes || []).trigger("change.select2");
    atualizarSeries();
    $("#rf_series").val(s.series || []).trigger("change.select2");
    $("#rf_centros").val(s.centros || []).trigger("change.select2");
    $("#rf_so_bi").prop("checked", !!s.so_bi);
    $("#rf_com_sem_estoque").prop("checked", !!s.com_sem_estoque);
    $("#rf_primeiros").val(s.primeiros || "");
    NFE.forEach((x) => $(`#rf_nfe_${x}`).prop("checked", !s.nfe || s.nfe.includes(x)));
    Object.keys(BUSCAS).forEach((k) => definirEscolha(k, s[k], s[`${k}_texto`]));
}

// ---------- Listas ----------

const multipla = (sel, placeholder) => $(sel).select2({ theme: "bootstrap4", width: "100%", placeholder, allowClear: true, closeOnSelect: false, language: "pt-BR" });

/** Séries das transações marcadas (como o desktop); sem transação marcada, todas as séries das empresas liberadas. */
function atualizarSeries() {
    const marcadas = valores("#rf_transacoes");
    const atuais = valores("#rf_series");
    let lista = opcoes.series || [];
    if (marcadas.length) {
        const permitidas = new Set();
        (opcoes.transacoes || []).filter((t) => marcadas.includes(String(t.valor))).forEach((t) => String(t.series || "").split(",").filter(Boolean).forEach((s) => permitidas.add(s)));
        lista = lista.filter((s) => permitidas.has(String(s.valor)));
    }
    $("#rf_series").html(lista.map((s) => `<option value="${escapar(s.valor)}">${escapar(s.texto)}</option>`).join(""));
    $("#rf_series").val(atuais.filter((v) => lista.some((s) => String(s.valor) === v))).trigger("change.select2");
}

/** Transações conforme a empresa e o tipo escolhidos (como o desktop); "Gerar BI" marca só as de vendas BI. */
function atualizarTransacoes() {
    const filial = $("#rf_filial").val();
    const tipo = $("#rf_tipo_transacao").val();
    const entSai = $("#rf_ent_sai").val();
    const atuais = valores("#rf_transacoes");
    const lista = (opcoes.transacoes || []).filter((t) => (!filial || String(t.filial) === filial) && (!tipo || t.tipo === tipo) && (!entSai || t.ent_sai === entSai));
    $("#rf_transacoes").html(lista.map((t) => `<option value="${escapar(t.valor)}">${escapar(t.texto)}${t.gerar_bi === "S" ? " (BI)" : ""}</option>`).join(""));
    $("#rf_transacoes").val(atuais.filter((v) => lista.some((t) => String(t.valor) === v))).trigger("change.select2");
    atualizarSeries();
}

// ---------- Resumo dos filtros ----------

function contarMaisFiltros() {
    const f = lerFiltrosRapidos();
    const qtd = MAIS_FILTROS.filter((k) => (k === "nfe_alterado" ? f.nfe : f[k])).length;
    $(".mf-qtd").text(qtd).toggleClass("d-none", !qtd);
    return qtd;
}

/** Texto dos filtros (resumo da tela e cabeçalho da exportação). */
function textoFiltros() {
    const f = lerFiltrosRapidos();
    const partes = [];
    const opcao = (sel) => $(`${sel} option:selected`).text();
    if (f.filial) partes.push(`Empresa: ${opcao("#rf_filial")}`);
    if (f.tipo_transacao) partes.push(`Tipo: ${opcao("#rf_tipo_transacao")}`);
    if (f.ent_sai) partes.push(f.ent_sai === "S" ? "Só saídas" : "Só entradas");
    if (f.cliente) partes.push(`Cliente: ${$("#rf_cliente_texto").text()}`);
    if (f.vendedor) partes.push(`Vendedor: ${$("#rf_vendedor_texto").text()}`);
    if (f.fornecedor) partes.push(`Fornecedor: ${$("#rf_fornecedor_texto").text()}`);
    if (f.transacoes) partes.push(`${f.transacoes.split(",").length} transações`);
    if (f.so_bi) partes.push("Só vendas BI");
    if (f.series) partes.push(`${f.series.split(",").length} séries`);
    if (f.centros) partes.push(`Centro de custo: ${$("#rf_centros option:selected").map((i, o) => $(o).text()).get().join(", ")}`);
    if (f.forma_pagamento) partes.push(`Forma de pagamento: ${opcao("#rf_forma_pagamento")}`);
    if (f.pessoa) partes.push(`Pessoa ${f.pessoa === "F" ? "física" : "jurídica"}`);
    if (f.nfe) partes.push(`Situação da NF-e: ${nfeMarcadas().map((s) => $(`label[for=rf_nfe_${s}]`).text().toLowerCase()).join(", ") || "só as em transmissão"}`);
    if (f.produto) partes.push(`Produto: ${$("#rf_produto_texto").text()}`);
    if (f.grupo) partes.push(`Grupo: ${opcao("#rf_grupo")}`);
    if (f.com_sem_estoque) partes.push("Com a quantidade dos itens que não movimentam estoque");
    return partes;
}

function descreverFiltros(d) {
    const { ini, fim } = periodo();
    const partes = [`${inteiro(d.total)} ${d.total === 1 ? "linha" : "linhas"}${d.primeiros && d.total_linhas > d.total ? ` de ${inteiro(d.total_linhas)}` : ""} por ${$("#rf_agrupar option:selected").text().toLowerCase()}`,
        `${dataBr(ini)} a ${dataBr(fim)}`];
    if ($("#rf_situacao").val() === "canceladas") partes.push("canceladas");
    partes.push(...textoFiltros().map((t) => t.charAt(0).toLowerCase() + t.slice(1)));
    if ($("#rf_texto").val().trim()) partes.push(`"${$("#rf_texto").val().trim()}"`);
    if (filtroAvancado && filtroAvancado.definicao()) partes.push("filtro avançado");
    $("#rf_resumo").text(partes.join(" · "));
}

// ---------- Quadros e gráfico ----------

function kpi(icone, nome, valor, extra = "", cor = "") {
    return `<div class="kpi">
        <div class="kpi-topo"><span class="kpi-icone" aria-hidden="true"${cor ? ` style="background:${cor}"` : ""}><i class="fas ${icone}"></i></span><span class="kpi-titulo">${nome}</span></div>
        <div class="kpi-valor">${valor}</div>${extra ? `<div class="kpi-var kpi-neutro">${extra}</div>` : ""}
    </div>`;
}

function desenharQuadros(d) {
    if (!d) return $("#rf_kpis").empty();
    const s = d.resumo;
    const notas = s.notas !== null && s.notas !== undefined ? `${inteiro(s.notas)} notas` : "";
    const sinal = d.sinal === "so_entradas" ? "só entradas: valores positivos" : "saídas − entradas";
    const quadros = [
        kpi("fa-dollar-sign", "Total com desconto", brl(s.total), sinal, s.total < 0 ? "#b91c1c" : ""),
        kpi("fa-box", "Produtos", brl(s.produtos), `desconto ${brl(s.desc_prod)}`),
    ];
    if (!d.item) quadros.push(kpi("fa-tools", "Serviços", brl(s.servicos), `desconto ${brl(s.desc_serv)}`));
    quadros.push(
        kpi("fa-receipt", "IPI e ICMS ST", brl(Number(s.ipi || 0) + Number(s.icms_st || 0)), `IPI ${brl(s.ipi)} · ST ${brl(s.icms_st)}`),
        kpi("fa-file-invoice", "Notas", notas ? inteiro(s.notas) : "—", s.ticket !== null && s.ticket !== undefined ? `ticket médio ${brl(s.ticket)}` : ""),
        kpi("fa-exchange-alt", "Saídas e entradas", brl(s.saidas), `entradas ${brl(s.entradas)}`),
    );
    if (d.mostrados) quadros.push(kpi("fa-list-ol", `Os ${inteiro(d.primeiros)} primeiros`, brl(d.mostrados.total), `${pct(d.mostrados.participacao)} do total geral`));
    $("#rf_kpis").html(quadros.join(""));
}

function desenharGrafico(d) {
    const barras = (d && d.grafico) || [];
    const periodo = ["dia", "mes", "ano", "prazo_medio"].includes(d && d.agrupar);
    $("#rf_grafico_titulo").text(barras.length ? (periodo ? `Total com desconto por ${String(d.agrupamento).toLowerCase()}` : `Os ${barras.length} maiores totais por ${String(d.agrupamento).toLowerCase()}`) : "Gráfico");
    if (typeof Chart === "undefined" || $("#rf_grafico_corpo").hasClass("d-none")) return;
    const cores = barras.map((b) => (Number(b.total) < 0 ? "#b91c1c" : "#375265"));
    const dados = { labels: barras.map((b) => (String(b.nome).length > 28 ? `${String(b.nome).slice(0, 27)}…` : b.nome)), datasets: [{ label: "Total com desconto", data: barras.map((b) => b.total), backgroundColor: cores }] };
    if (grafico) {
        grafico.data = dados;
        grafico.update();
        return;
    }
    grafico = new Chart(document.getElementById("rf_grafico").getContext("2d"), {
        type: "bar",
        data: dados,
        options: {
            responsive: true,
            maintainAspectRatio: false,
            legend: { display: false },
            tooltips: { callbacks: { title: (itens) => (barras[itens[0].index] || {}).nome || "", label: (item) => brl(item.yLabel) } },
            scales: {
                xAxes: [{ ticks: { autoSkip: true, maxRotation: 60, minRotation: 0 }, gridLines: { display: false } }],
                // Sempre a partir do zero: sem isso o Chart.js corta o eixo e exagera a diferença entre as barras
                yAxes: [{ ticks: { beginAtZero: true, callback: (v) => Number(v).toLocaleString("pt-BR", { notation: "compact", maximumFractionDigits: 1 }) } }],
            },
        },
    });
}

// ---------- Grid ----------

const agrupamentoItem = () => !!((opcoes.agrupamentos || []).find((a) => a.valor === $("#rf_agrupar").val()) || {}).item;

/** Colunas escolhidas pelo usuário que valem no agrupamento atual. */
function colunasDoAgrupamento() {
    const item = agrupamentoItem();
    const produto = $("#rf_agrupar").val() === "produto";
    return colunasEscolhidas(colunasGrid).filter((c) => (!SO_ITEM.has(c.coluna) || item) && (!SO_PRODUTO.has(c.coluna) || produto) && (!SO_NOTA.has(c.coluna) || !item));
}

function numero(valor, casas = 2) {
    const texto = Number(valor).toLocaleString("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas });
    return `<span class="grid-numero${Number(valor) < 0 ? " rf-negativo" : ""}">${texto}</span>`;
}

const vazio = '<span class="grid-subtitulo">—</span>';
const DESENHOS = {
    agrupamento: (l) => {
        const codigo = l.codigo !== "" && l.codigo !== l.nome && l.codigo !== "0" ? `<span class="grid-numero text-muted mr-1">${escapar(l.codigo)}</span>` : "";
        return `<div class="grid-titulo">${codigo}${escapar(l.nome)}</div>${l.sub ? `<div class="grid-subtitulo">${escapar(l.sub)}</div>` : ""}`;
    },
    percentual: (l, c) => (l[c.dado] === null || l[c.dado] === undefined ? vazio : `${numero(l[c.dado], 2)}<span class="grid-subtitulo">%</span>`),
    moeda: (l, c) => (l[c.dado] === null || l[c.dado] === undefined ? vazio : numero(l[c.dado], 2)),
    quantidade: (l, c) => (l[c.dado] === null || l[c.dado] === undefined ? vazio : `${numero(l[c.dado], 3).replace(/,?0+<\/span>$/, "</span>")}${c.coluna === "quantidade" && l.unidade ? ` <span class="grid-subtitulo">${escapar(l.unidade)}</span>` : ""}`),
};

function desenharCelula(c, l) {
    if (DESENHOS[c.tipo]) return DESENHOS[c.tipo](l, c);
    return formatarValor(c, l[c.dado]);
}

/** Linha de total, célula a célula pelo DataTables (reescrever o <tfoot> desfaria o modo responsivo). */
function desenharTotal(colunas, s, nome) {
    const linha = { ...s, nome, codigo: "", sub: "", unidade: "" };
    colunas.forEach((c, i) => {
        $(tabela.column(i + 1).footer())
            .toggleClass("text-right text-nowrap", DIREITA.has(c.tipo))
            .html(c.tipo === "agrupamento" ? escapar(nome) : desenharCelula(c, linha));
    });
}

async function consultar(params) {
    const busca = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => { if (v !== undefined && v !== null && v !== "") busca.append(k, v); });
    const resposta = await fetch(`${api_url}/resumo_faturamentos/?${busca}`, { method: "GET", headers });
    const dados = await resposta.json().catch(() => null);
    return { ok: resposta.ok, status: resposta.status, dados, mensagem: (dados && dados.message) || "" };
}

let colunasMontadas = "";
function montarGrid() {
    const colunas = colunasDoAgrupamento();
    colunasMontadas = colunas.map((c) => c.coluna).join(",");
    if (tabela) tabela.destroy();
    const ultima = colunas.length + 1;
    $("#rf_grid").html(`
        <table id="rf_tabela" class="table grid-padrao w-100">
            <thead><tr><th></th>${colunas.map((c) => `<th${DIREITA.has(c.tipo) ? ' class="text-right"' : ""}>${escapar(c.rotulo)}</th>`).join("")}<th></th></tr></thead>
            <tbody></tbody>
            <tfoot><tr><td></td>${colunas.map(() => "<td></td>").join("")}<td></td></tr></tfoot>
        </table>`);
    ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    linhasCarregadas.clear();

    tabela = $("#rf_tabela").DataTable({
        responsive: true,
        autoWidth: false,
        processing: true,
        serverSide: true,
        searching: false,
        pageLength: 25,
        lengthMenu: [[25, 50, 100, 500], [25, 50, 100, 500]],
        order: [],
        language: { ...IDIOMA_DATATABLE, processing: "Montando o resumo…" },
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        // Coluna 0: caixa de seleção com a chave da linha (soma e exportação das marcadas)
        columnDefs: [
            { targets: 0, orderable: false, checkboxes: { selectRow: true }, responsivePriority: 2, className: "all" },
            ...colunas.map((c, i) => ({
                targets: i + 1,
                orderable: !!c.ordem,
                responsivePriority: prioridadeColuna(PRIORIDADE, c, i),
                className: DIREITA.has(c.tipo) ? "text-right text-nowrap" : c.tipo === "agrupamento" ? "rf-largo" : "",
            })),
            { targets: ultima, orderable: false, responsivePriority: 4, className: "text-right text-nowrap" },
        ],
        select: { style: "multi", selector: "td:first-child" },
        ajax: (data, callback) => {
            const ordem = data.order && data.order[0] ? data.order[0] : null;
            const params = { ...lerFiltros(), colunas: colunas.map((c) => c.coluna).join(","), offset: data.start, limit: data.length };
            if (ordem && ordenacao[ordem.column]) Object.assign(params, { ordem: ordenacao[ordem.column], direcao: ordem.dir });
            consultar(params)
                .then((r) => {
                    if (!r.ok) {
                        if (!avisouErro || r.status !== 403) avisarErroApi(r, "Não foi possível montar o resumo");
                        avisouErro = true;
                        ultimo = null;
                        desenharQuadros(null);
                        desenharGrafico(null);
                        callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                        return;
                    }
                    const d = r.dados;
                    ultimo = d;
                    desenharQuadros(d);
                    desenharGrafico(d);
                    desenharTotal(colunas, d.resumo, "Total geral");
                    if (d.limitado) toastr["warning"]("O agrupamento passou de 50.000 linhas: só as primeiras entraram. Use um período menor ou outro agrupamento.");
                    callback({
                        draw: data.draw,
                        recordsTotal: d.total,
                        recordsFiltered: d.total,
                        data: d.data.map((l) => {
                            linhasCarregadas.set(String(l.chave), l);
                            const menu = itensMenu(l, d.agrupar);
                            return [String(l.chave), ...colunas.map((c) => desenharCelula(c, l)), menu ? botaoMaisAcoes(menu) : ""];
                        }),
                    });
                    descreverFiltros(d);
                    resumirSelecionadas();
                })
                .catch(() => {
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    toastr["error"]("Não foi possível carregar o resumo. Tente novamente.");
                });
        },
    });
}

const selecionadas = () => (tabela ? tabela.column(0).checkboxes.selected().toArray().map(String) : []);

/** Soma das linhas marcadas e a quantidade no menu Exportar (a exportação usa só elas). */
function resumirSelecionadas() {
    const chaves = selecionadas();
    $(".qtd-selecionados").text(chaves.length ? `(${chaves.length})` : "");
    const linhas = chaves.map((k) => linhasCarregadas.get(k)).filter(Boolean);
    if (!linhas.length) return $("#rf_selecao").addClass("d-none").empty();
    const total = linhas.reduce((t, l) => t + Number(l.total || 0), 0);
    const notas = linhas.reduce((t, l) => t + Number(l.notas || 0), 0);
    const participacao = ultimo && ultimo.resumo && ultimo.resumo.total ? (total / ultimo.resumo.total) * 100 : null;
    $("#rf_selecao").removeClass("d-none").html(`<b>${linhas.length} ${linhas.length === 1 ? "marcada" : "marcadas"}:</b> total com desconto ${brl(total)}`
        + `${participacao !== null ? ` (${pct(participacao)} do total)` : ""} · ${inteiro(notas)} notas`
        + ' <button type="button" class="btn btn-link btn-sm p-0 ml-1" id="btnLimparSelecao">limpar seleção</button>');
}

function recarregar({ voltarOrdem = false } = {}) {
    $("#rf_datas").toggleClass("d-none", $("#rf_periodo").val() !== "personalizado");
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

// ---------- Início ----------

$(async function () {
    opcoes = (await api_get("/resumo_faturamentos/opcoes").catch(() => null)) || {};
    if (typeof opcoes === "string" || !opcoes.agrupamentos) {
        avisarErroApi({ status: Number(String(opcoes || "").replace(/\D/g, "")) || 0, dados: null, mensagem: "" }, "Não foi possível abrir o relatório");
        opcoes = {};
    }
    const assuntos = {};
    (opcoes.agrupamentos || [{ valor: "vendedor", texto: "Vendedor / comprador principal", assunto: "Vendedor" }]).forEach((a) => {
        (assuntos[a.assunto] = assuntos[a.assunto] || []).push(a);
    });
    $("#rf_agrupar").html(Object.entries(assuntos).map(([assunto, lista]) =>
        `<optgroup label="${escapar(assunto)}">${lista.map((a) => `<option value="${escapar(a.valor)}">${escapar(a.texto)}</option>`).join("")}</optgroup>`).join(""));
    (opcoes.empresas || []).forEach((e) => $("#rf_filial").append(new Option(e.texto, e.valor)));
    (opcoes.tipos_transacao || []).forEach((t) => $("#rf_tipo_transacao").append(new Option(t.texto, t.valor)));
    (opcoes.formas || []).forEach((f) => $("#rf_forma_pagamento").append(new Option(f.texto, f.valor)));
    (opcoes.grupos || []).forEach((g) => $("#rf_grupo").append(new Option(g.texto, g.valor)));
    $("#rf_centros").html([{ valor: 0, texto: "(Sem centro de custo)" }, ...(opcoes.centros || [])].map((c) => `<option value="${escapar(c.valor)}">${escapar(c.texto)}</option>`).join(""));
    $("#rf_nfe").html((opcoes.situacoes_nfe || NFE.map((valor) => ({ valor, texto: valor }))).map((s) => `
        <div class="custom-control custom-checkbox">
            <input type="checkbox" class="custom-control-input" id="rf_nfe_${escapar(s.valor)}" checked>
            <label class="custom-control-label" for="rf_nfe_${escapar(s.valor)}">${escapar(s.texto)}</label>
        </div>`).join(""));
    multipla("#rf_transacoes", "Todas");
    multipla("#rf_series", "Todas");
    multipla("#rf_centros", "Todos");
    atualizarTransacoes();

    // Filtro avançado: condições sobre as notas, salvas por usuário ou para todos
    filtroAvancado = criarFiltroAvancado({
        tela: TELA,
        catalogo: "/resumo_faturamentos/filtros",
        nomeSingular: "linha",
        nomePlural: "linhas",
        painel: "#painel_filtro_avancado",
        botao: "#btnFiltroAvancado",
        menuSalvos: "#menu_filtros_salvos",
        etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => api_get("/resumo_faturamentos/", { ...lerFiltrosRapidos(), avancado: JSON.stringify(definicao), somente_total: 1 })
            .then((r) => (r && r.total !== undefined ? Number(r.total) : null)),
        aoAplicar: () => recarregar(),
    });
    [, colunasGrid] = await Promise.all([filtroAvancado.restaurar(lerSalvo(CHAVE_AVANCADO)), carregarColunasGrid(TELA)]);
    aplicarEstado(lerSalvo(CHAVE_FILTROS) || {});
    atualizarTransacoes();
    $("#rf_datas").toggleClass("d-none", $("#rf_periodo").val() !== "personalizado");
    if (contarMaisFiltros()) {
        $("#painel_mais_filtros").removeClass("d-none");
        $("#btnMaisFiltros").attr("aria-expanded", "true").addClass("active");
        $("#rf_transacoes, #rf_series, #rf_centros").trigger("change.select2");
    }
    if (lerSalvo(CHAVE_GRAFICO)) alternarGrafico(false);
    montarGrid();

    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: TELA, estado: colunasGrid, aoAplicar: () => { montarGrid(); resumirSelecionadas(); } }));

    // Seleção: soma das linhas marcadas
    $("#rf_grid").on("change", "input[type=checkbox]", () => setTimeout(resumirSelecionadas));
    $("#rf_grid").on("select.dt deselect.dt", "table", () => setTimeout(resumirSelecionadas));
    $(document).on("click", "#btnLimparSelecao", () => { tabela.column(0).checkboxes.deselectAll(); resumirSelecionadas(); });

    // Mais ações da linha
    $("#rf_grid").on("click", "[data-acao-resumo]", function (e) {
        e.preventDefault();
        executar($(this).data("acao-resumo"), $(this).data("codigo"), lerFiltrosRapidos());
    });

    // Filtros
    // Trocar entre agrupamento por nota e por item muda as colunas: a grid é montada de novo
    $("#rf_agrupar").on("change", () => {
        if (colunasDoAgrupamento().map((c) => c.coluna).join(",") !== colunasMontadas) {
            guardarFiltros();
            contarMaisFiltros();
            montarGrid();
        } else recarregar({ voltarOrdem: true });
    });
    $("#rf_periodo").on("change", () => {
        if ($("#rf_periodo").val() === "personalizado") {
            const { ini, fim } = periodo();
            if (!$("#rf_data_inicial").val()) $("#rf_data_inicial").val(ini);
            if (!$("#rf_data_final").val()) $("#rf_data_final").val(fim);
        }
        recarregar();
    });
    $("#rf_filial, #rf_tipo_transacao, #rf_ent_sai").on("change", () => { atualizarTransacoes(); recarregar(); });
    $("#rf_transacoes").on("change", () => { atualizarSeries(); recarregar(); });
    $("#rf_so_bi").on("change", function () {
        // Como o desktop: marca só as transações de vendas BI (com série); desmarcando, limpa a escolha
        const bi = (opcoes.transacoes || []).filter((t) => t.gerar_bi === "S" && t.series).map((t) => String(t.valor));
        $("#rf_transacoes").val($(this).is(":checked") ? bi.filter((v) => $(`#rf_transacoes option[value="${v}"]`).length) : []).trigger("change.select2");
        atualizarSeries();
        recarregar();
    });
    $("#rf_data_inicial, #rf_data_final, #rf_situacao, #rf_series, #rf_centros, #rf_forma_pagamento, #rf_pessoa, #rf_grupo, #rf_com_sem_estoque").on("change", () => recarregar());
    $("#rf_nfe").on("change", "input", () => recarregar());

    let temporizador = null;
    const comPausa = () => { clearTimeout(temporizador); temporizador = setTimeout(() => recarregar(), 400); };
    $("#rf_texto, #rf_primeiros").on("input", comPausa);

    const ligarBusca = (campo, abrir) => {
        $(`#rf_${campo}_buscar, #rf_${campo}_texto`).on("click", abrir);
        $(`#rf_${campo}_texto`).on("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); abrir(); } });
    };
    const busca = (campo) => ({
        aoSelecionar: (r, texto) => { definirEscolha(campo, r.codigo, texto); recarregar(); },
        aoLimpar: () => { definirEscolha(campo, "", ""); recarregar(); },
        temValor: () => !!$(`#rf_${campo}`).val(),
    });
    const comTexto = (campo, textoDe) => { const b = busca(campo); return { ...b, aoSelecionar: (r) => b.aoSelecionar(r, textoDe(r)) }; };
    ligarBusca("cliente", () => buscarCliente({ titulo: "Filtrar pelo cliente", params: {}, ...comTexto("cliente", textoCliente) }));
    ligarBusca("fornecedor", () => buscarFornecedor({ titulo: "Filtrar pelo fornecedor", params: {}, ...comTexto("fornecedor", textoFornecedor) }));
    ligarBusca("vendedor", () => buscarColaborador({ titulo: "Filtrar pelo vendedor / comprador", params: {}, ...comTexto("vendedor", textoColaborador) }));
    ligarBusca("produto", () => buscarProduto({ titulo: "Filtrar pelo produto", params: {}, ...comTexto("produto", textoProduto) }));

    // As listas (select2) montadas com o painel fechado ficam com o campo de busca sem largura: recalcula ao abrir
    const ajustarListas = () => $("#rf_transacoes, #rf_series, #rf_centros").trigger("change.select2");
    $("#btnMaisFiltros").on("click", function () {
        const aberto = $("#painel_mais_filtros").toggleClass("d-none").is(":visible");
        $(this).attr("aria-expanded", aberto ? "true" : "false").toggleClass("active", aberto);
        if (aberto) ajustarListas();
    });

    function alternarGrafico(abrir) {
        $("#rf_grafico_corpo").toggleClass("d-none", !abrir);
        $("#btnGrafico").attr("aria-expanded", abrir ? "true" : "false").find("i").toggleClass("fa-chevron-up", abrir).toggleClass("fa-chevron-down", !abrir);
        try { sessionStorage.setItem(CHAVE_GRAFICO, abrir ? "false" : "true"); } catch (e) { /* armazenamento indisponível */ }
        if (abrir && ultimo) desenharGrafico(ultimo);
    }
    $("#btnGrafico").on("click", () => alternarGrafico($("#rf_grafico_corpo").hasClass("d-none")));

    $("#btnLimparFiltros").on("click", () => {
        filtroAvancado.limpar();
        aplicarEstado({});
        atualizarTransacoes();
        recarregar({ voltarOrdem: true });
    });

    // Exporta todas as linhas (ou só as marcadas) com os filtros, o agrupamento e a ordem atuais
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const filtros = lerFiltros();
        const extras = { colunas: colunasDoAgrupamento().map((c) => c.coluna).join(","), descricao: textoFiltros().join(" · ") };
        const ordem = tabela.order()[0];
        if (ordem && ordenacao[ordem[0]]) Object.assign(extras, { ordem: ordenacao[ordem[0]], direcao: ordem[1] });
        if (filtros.avancado) extras.avancado_texto = filtroAvancado.descricao();
        const marcadas = selecionadas();
        if (marcadas.length) extras.selecionados = marcadas.join("|");
        const params = new URLSearchParams({ ...filtros, ...extras });
        const url = `${window.base_url || ""}/sales/billing_summary/exportar/${formato}?${params}`;
        abrirExportacao({ url, formato, tabela, titulo: "Resumo de faturamentos" });
    });
});

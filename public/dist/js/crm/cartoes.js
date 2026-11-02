import { api_get } from "../helpers/api/get.js";
import { abrirExportacao } from "../helpers/exportacao.js";

/*
 * CRM e BI > Financeiro > Cartões (GET /analise_cartoes e /analise_cartoes/lancamentos).
 * Lançamentos de cartão pela data de lançamento ou de crédito: indicadores comparados com o mês anterior, mês a mês,
 * por cartão (clique filtra), crédito × débito, agenda das próximas 8 semanas, atrasados por faixa, por conta e a
 * lista dos lançamentos com "Carregar mais".
 */

const CHAVE = "analise_cartoes_filtros";
const base = () => window.base_url || "";
const escapar = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const moeda = (v) => Number(v || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const brl = (v) => "R$ " + moeda(v);
const brlCurto = (v) => {
    const n = Number(v || 0);
    if (Math.abs(n) >= 1e6) return "R$ " + (n / 1e6).toLocaleString("pt-BR", { maximumFractionDigits: 1 }) + " mi";
    if (Math.abs(n) >= 1e3) return "R$ " + (n / 1e3).toLocaleString("pt-BR", { maximumFractionDigits: 1 }) + " mil";
    return brl(n);
};
const pct = (v) => `${Number(v || 0).toLocaleString("pt-BR", { maximumFractionDigits: 2 })}%`;
const p2 = (n) => String(n).padStart(2, "0");
const iso = (d) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
const dataBr = (v) => (v ? String(v).slice(0, 10).split("-").reverse().join("/") : "");
const diaMes = (v) => (v ? `${v.slice(8, 10)}/${v.slice(5, 7)}` : "");
const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const COR = { bruto: "#3d5170", liquido: "#15803d", taxas: "#ea580c", aberto: "#f59e0b", atraso: "#b91c1c" };
const CORES_ATRASO = { "1_7": "#facc15", "8_30": "#f59e0b", "31_90": "#dc2626", "91": "#7f1d1d" };
const SITUACOES = { recebido: ["Recebido", "badge-success"], a_receber: ["A receber", "badge-info"], atrasado: ["Atrasado", "badge-danger"] };
const POR_PAGINA = 50;

let dados = null;
const graficos = {};

// ---------- Filtros ----------

function periodo() {
    const hoje = new Date();
    const fimDoMes = (a, m) => iso(new Date(a, m + 1, 0));
    switch ($("#ca_periodo").val()) {
        case "mes_anterior":
            return { ini: iso(new Date(hoje.getFullYear(), hoje.getMonth() - 1, 1)), fim: fimDoMes(hoje.getFullYear(), hoje.getMonth() - 1) };
        case "proximo_mes":
            return { ini: iso(new Date(hoje.getFullYear(), hoje.getMonth() + 1, 1)), fim: fimDoMes(hoje.getFullYear(), hoje.getMonth() + 1) };
        case "ano":
            return { ini: `${hoje.getFullYear()}-01-01`, fim: `${hoje.getFullYear()}-12-31` };
        case "12meses":
            return { ini: iso(new Date(hoje.getFullYear(), hoje.getMonth() - 11, 1)), fim: fimDoMes(hoje.getFullYear(), hoje.getMonth()) };
        case "personalizado":
            if ($("#ca_data_inicial").val() && $("#ca_data_final").val()) return { ini: $("#ca_data_inicial").val(), fim: $("#ca_data_final").val() };
        // falls through
        default:
            return { ini: iso(new Date(hoje.getFullYear(), hoje.getMonth(), 1)), fim: fimDoMes(hoje.getFullYear(), hoje.getMonth()) };
    }
}

function parametros() {
    const { ini, fim } = periodo();
    const p = { data_inicial: ini, data_final: fim, data_base: $("#ca_data_base").val() };
    for (const [campo, id] of [["filial", "#ca_filial"], ["conta", "#ca_conta"], ["cartao", "#ca_cartao"]]) {
        if ($(id).val()) p[campo] = $(id).val();
    }
    return p;
}

function guardar() {
    try {
        sessionStorage.setItem(CHAVE, JSON.stringify({
            periodo: $("#ca_periodo").val(), ini: $("#ca_data_inicial").val(), fim: $("#ca_data_final").val(), data_base: $("#ca_data_base").val(),
            filial: $("#ca_filial").val(), conta: $("#ca_conta").val(), cartao: $("#ca_cartao").val(), situacao: $("#ca_situacao").val(),
        }));
    } catch (e) { /* armazenamento indisponível */ }
}

function lerSalvos() {
    try { return JSON.parse(sessionStorage.getItem(CHAVE) || "null") || {}; } catch (e) { return {}; }
}

function descreverFiltros() {
    return [["Empresa", "#ca_filial"], ["Conta", "#ca_conta"], ["Cartão", "#ca_cartao"]]
        .filter(([, id]) => $(id).val()).map(([rotulo, id]) => `${rotulo}: ${$(`${id} option:selected`).text()}`);
}

// Contas e cartões dos filtros vêm da API (só os das empresas liberadas); mantém a escolha se ainda existir
function preencherOpcoes(opcoes, salvos = {}) {
    const conta = salvos.conta ?? $("#ca_conta").val();
    const cartao = salvos.cartao ?? $("#ca_cartao").val();
    const filial = $("#ca_filial").val();
    const contas = opcoes.contas.filter((c) => !filial || String(c.filial) === filial);
    $("#ca_conta").html('<option value="">Todas</option>' + contas.map((c) => `<option value="${c.codigo}">${escapar(c.nome)}</option>`).join(""));
    if (conta && $(`#ca_conta option[value="${conta}"]`).length) $("#ca_conta").val(conta);
    $("#ca_cartao").html('<option value="">Todos</option>' + opcoes.cartoes.map((c) => `<option value="${escapar(c)}">${escapar(c)}</option>`).join(""));
    if (cartao) $("#ca_cartao").val(cartao);
    if ($("#ca_cartao").val() === null) $("#ca_cartao").val("");
}

// ---------- Desenho ----------

function grafico(id, config) {
    if (graficos[id]) graficos[id].destroy();
    graficos[id] = new Chart(document.getElementById(id).getContext("2d"), config);
}

// sentido: "bom" (subir é melhor), "ruim" (subir é pior) ou "neutro" (só informa)
function variacao(v, sentido = "neutro") {
    if (v === null || v === undefined) return '<span class="kpi-neutro">sem base no mês anterior</span>';
    let classe = "kpi-neutro";
    if (v !== 0 && sentido !== "neutro") classe = (sentido === "bom" ? v > 0 : v < 0) ? "kpi-sobe" : "kpi-desce";
    return `<span class="${classe}">${v > 0 ? "▲" : v < 0 ? "▼" : "■"} ${Math.abs(v).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}% vs. mês anterior</span>`;
}

function kpi(icone, nome, valor, extra = "", cor = "") {
    return `<div class="kpi">
        <div class="kpi-topo"><span class="kpi-icone" aria-hidden="true"${cor ? ` style="background:${cor}"` : ""}><i class="fas ${icone}"></i></span><span class="kpi-titulo">${nome}</span></div>
        <div class="kpi-valor">${valor}</div>${extra ? `<div class="kpi-var">${extra}</div>` : ""}
    </div>`;
}

function desenharKpis(d) {
    const r = d.resumo;
    const linha = (texto) => `<div class="kpi-neutro">${texto}</div>`;
    const anterior = (i) => linha(`mês anterior: ${brl(i.anterior)}`);
    $("#ca_kpis").html([
        kpi("fa-credit-card", "Valor bruto", brl(r.bruto.valor), variacao(r.bruto.variacao, "bom") + anterior(r.bruto) + linha(`${r.lancamentos.toLocaleString("pt-BR")} lançamento(s)`)),
        kpi("fa-percentage", "Taxas", brl(r.taxas.valor), variacao(r.taxas.variacao, "ruim") + linha(`taxa média: ${r.taxa_media === null ? "—" : pct(r.taxa_media)}`), COR.taxas),
        kpi("fa-wallet", "Valor líquido", brl(r.liquido.valor), variacao(r.liquido.variacao, "bom") + anterior(r.liquido), COR.liquido),
        kpi("fa-check-circle", "Recebido", brl(r.recebido.valor), variacao(r.recebido.variacao) + anterior(r.recebido), COR.liquido),
        kpi("fa-calendar-alt", "A receber", brl(r.a_receber.valor), variacao(r.a_receber.variacao) + linha(`prazo médio: ${r.prazo_medio === null ? "—" : `${r.prazo_medio.toLocaleString("pt-BR")} dia(s)`}`)),
        kpi("fa-exclamation-triangle", "Atrasado", brl(r.atrasado.valor), variacao(r.atrasado.variacao, "ruim") + linha("crédito previsto sem baixa"), COR.atraso),
    ].join(""));
}

function desenharMensal(d) {
    const m = d.mensal;
    grafico("ca_grafico_mensal", {
        type: "bar",
        data: {
            labels: m.map((x) => `${MESES[Number(x.mes.slice(5, 7)) - 1]}/${x.mes.slice(2, 4)}`),
            datasets: [
                { type: "line", label: "Taxas", data: m.map((x) => x.taxas), borderColor: COR.taxas, backgroundColor: COR.taxas, fill: false, lineTension: 0.2, pointRadius: 3, yAxisID: "taxas" },
                { label: "Valor bruto", data: m.map((x) => x.bruto), backgroundColor: COR.bruto, yAxisID: "valores" },
                { label: "Recebido", data: m.map((x) => x.recebido), backgroundColor: COR.liquido, yAxisID: "valores" },
            ],
        },
        options: {
            maintainAspectRatio: false,
            legend: { position: "top", align: "start" },
            tooltips: { mode: "index", intersect: false, callbacks: {
                label: (t, dd) => `${dd.datasets[t.datasetIndex].label}: ${brl(t.yLabel)}`,
                footer: (t) => {
                    const x = m[t[0].index];
                    const linhas = [`Líquido: ${brl(x.liquido)}`];
                    if (x.bruto) linhas.push(`Taxa média: ${pct((x.taxas / x.bruto) * 100)}`);
                    const i = t[0].index;
                    if (i && m[i - 1].bruto) {
                        const v = ((x.bruto - m[i - 1].bruto) / Math.abs(m[i - 1].bruto)) * 100;
                        linhas.push(`Bruto vs. mês anterior: ${v > 0 ? "+" : ""}${v.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`);
                    }
                    return linhas;
                },
            } },
            scales: {
                xAxes: [{ ticks: { autoSkip: true, maxRotation: 0, autoSkipPadding: 12 } }],
                yAxes: [
                    { id: "valores", position: "left", ticks: { beginAtZero: true, maxTicksLimit: 7, callback: (v) => brlCurto(v) } },
                    { id: "taxas", position: "right", gridLines: { drawOnChartArea: false }, ticks: { beginAtZero: true, maxTicksLimit: 7, callback: (v) => brlCurto(v) } },
                ],
            },
        },
    });
}

// Barras horizontais empilhadas: líquido + taxas = bruto; clique filtra pelo cartão
function desenharCartoes(d) {
    const lista = d.cartoes;
    const itens = lista.length ? lista : [{ nome: "Sem lançamentos no período", bruto: 0, liquido: 0, taxas: 0, taxa_media: null, pendente: 0, lancamentos: 0 }];
    grafico("ca_grafico_cartoes", {
        type: "horizontalBar",
        data: {
            labels: itens.map((x) => (x.nome.length > 28 ? x.nome.slice(0, 27) + "…" : x.nome)),
            datasets: [
                { label: "Líquido", data: itens.map((x) => x.liquido), backgroundColor: COR.liquido },
                { label: "Taxas", data: itens.map((x) => x.taxas), backgroundColor: COR.taxas },
            ],
        },
        options: {
            maintainAspectRatio: false,
            legend: { position: "top", align: "start" },
            onClick: (e, elementos) => {
                if (!elementos.length || !lista.length) return;
                const nome = lista[elementos[0]._index].nome;
                if (!$(`#ca_cartao option`).filter((_, o) => o.value === nome).length) return;
                $("#ca_cartao").val($("#ca_cartao").val() === nome ? "" : nome);
                carregar();
            },
            hover: { onHover: (e, el) => { e.target.style.cursor = el.length && lista.length ? "pointer" : "default"; } },
            tooltips: { mode: "index", intersect: false, callbacks: {
                title: (t) => `${itens[t[0].index].nome} · bruto ${brl(itens[t[0].index].bruto)}`,
                label: (t, dd) => `${dd.datasets[t.datasetIndex].label}: ${brl(t.xLabel)}`,
                footer: (t) => {
                    const x = itens[t[0].index];
                    return [`Taxa média: ${x.taxa_media === null ? "—" : pct(x.taxa_media)}`, `A receber: ${brl(x.pendente)}`, `${x.lancamentos} lançamento(s)`];
                },
            } },
            scales: { xAxes: [{ stacked: true, ticks: { beginAtZero: true, maxTicksLimit: 6, callback: (v) => brlCurto(v) } }], yAxes: [{ stacked: true, ticks: { fontSize: 11 } }] },
        },
    });
}

function desenharTipos(d) {
    const t = d.tipos;
    const total = t.reduce((s, x) => s + x.bruto, 0);
    grafico("ca_grafico_tipos", {
        type: "doughnut",
        data: { labels: t.map((x) => x.nome), datasets: [{ data: t.map((x) => x.bruto), backgroundColor: [COR.bruto, "#60a5fa"] }] },
        options: {
            maintainAspectRatio: false,
            legend: { position: "bottom" },
            tooltips: { callbacks: { label: (i) => `${t[i.index].nome}: ${brl(t[i.index].bruto)} · ${total ? pct((t[i.index].bruto / total) * 100) : "—"}` } },
        },
    });
}

function desenharSemanas(d) {
    const s = d.proximas_semanas;
    grafico("ca_grafico_semanas", {
        type: "bar",
        data: { labels: s.map((x) => [diaMes(x.inicio), `a ${diaMes(x.fim)}`]), datasets: [{ data: s.map((x) => x.valor), backgroundColor: COR.bruto }] },
        options: {
            maintainAspectRatio: false,
            legend: { display: false },
            tooltips: { callbacks: { title: (t) => `${dataBr(s[t[0].index].inicio)} a ${dataBr(s[t[0].index].fim)}`, label: (t) => `${brl(t.yLabel)} · ${s[t.index].lancamentos} lançamento(s)` } },
            scales: { xAxes: [{ ticks: { maxRotation: 0, autoSkip: false, fontSize: 11 } }], yAxes: [{ ticks: { beginAtZero: true, maxTicksLimit: 6, callback: (v) => brlCurto(v) } }] },
        },
    });
}

function desenharAtrasados(d) {
    const a = d.atrasados;
    grafico("ca_grafico_atrasados", {
        type: "bar",
        data: { labels: a.map((x) => x.nome), datasets: [{ data: a.map((x) => x.valor), backgroundColor: a.map((x) => CORES_ATRASO[x.chave] || COR.atraso) }] },
        options: {
            maintainAspectRatio: false,
            legend: { display: false },
            tooltips: { callbacks: { label: (t) => `${brl(t.yLabel)} · ${a[t.index].lancamentos} lançamento(s)` } },
            scales: { xAxes: [{ ticks: { maxRotation: 0, autoSkip: false, fontSize: 11 } }], yAxes: [{ ticks: { beginAtZero: true, maxTicksLimit: 6, callback: (v) => brlCurto(v) } }] },
        },
    });
}

function desenharContas(d) {
    $("#ca_contas").html(`<table class="table table-sm mb-0 grid-padrao ca-tabela"><thead><tr><th>Conta</th><th class="text-right">Bruto</th><th class="text-right">Taxas</th><th class="text-right">Taxa média</th><th class="text-right">Líquido</th><th class="text-right">A receber</th><th class="text-right">Lançamentos</th></tr></thead>
        <tbody>${d.contas.map((x) => `<tr><td><div class="grid-titulo">${escapar(x.nome)}</div><div class="grid-subtitulo">cód. ${x.id}</div></td>
            <td class="text-right grid-numero">${moeda(x.bruto)}</td><td class="text-right grid-numero">${moeda(x.taxas)}</td>
            <td class="text-right grid-numero">${x.taxa_media === null ? "—" : pct(x.taxa_media)}</td><td class="text-right grid-numero">${moeda(x.liquido)}</td>
            <td class="text-right grid-numero">${moeda(x.pendente)}</td><td class="text-right grid-numero">${x.lancamentos.toLocaleString("pt-BR")}</td></tr>`).join("")
            || '<tr><td colspan="7" class="text-muted">Nenhum lançamento no período.</td></tr>'}</tbody></table>`);
}

function desenharAviso(d) {
    const avisos = [];
    if (d.sem_empresa) avisos.push("Nenhuma empresa está liberada para você, então não há lançamentos para mostrar (peça a liberação em Parâmetros > Colaboradores > Liberação de filial).");
    $("#ca_aviso").toggleClass("d-none", !avisos.length).html(avisos.map(escapar).join("<br>"));
}

// ---------- Lançamentos ----------

let offsetLista = 0;
let totalLista = 0;
let pedidoLista = 0;

function parametrosLista() {
    const p = parametros();
    if ($("#ca_situacao").val()) p.situacao = $("#ca_situacao").val();
    return p;
}

function linhaLancamento(l) {
    const [rotulo, classe] = SITUACOES[l.situacao] || ["", "badge-light"];
    const atraso = l.situacao === "atrasado";
    return `<tr><td class="grid-numero">${dataBr(l.lancamento)}</td><td class="grid-numero ${atraso ? "ca-atraso" : ""}">${dataBr(l.credito)}</td>
        <td><div class="grid-titulo">${escapar(l.cartao || "Cartão não cadastrado")}</div><div class="grid-subtitulo">${escapar(l.conta_nome)}${l.tipo ? ` · ${l.tipo}` : ""}</div></td>
        <td class="grid-numero">${escapar(l.nsu || "—")}${l.autorizacao ? `<div class="grid-subtitulo">aut. ${escapar(l.autorizacao)}</div>` : ""}</td>
        <td class="text-right grid-numero">${l.parcela}</td><td class="text-right grid-numero">${moeda(l.bruto)}</td>
        <td class="text-right grid-numero">${moeda(l.taxas)}<div class="grid-subtitulo">${pct(l.taxa)}</div></td><td class="text-right grid-numero">${moeda(l.liquido)}</td>
        <td><span class="badge ${classe}">${rotulo}</span></td></tr>`;
}

async function carregarLista(reiniciar) {
    if (reiniciar) offsetLista = 0;
    const meu = ++pedidoLista;
    const params = new URLSearchParams({ ...parametrosLista(), limit: POR_PAGINA, offset: offsetLista });
    let r;
    try {
        const resposta = await fetch(`${window.api_url}/analise_cartoes/lancamentos?${params}`, { headers: window.headers });
        r = resposta.ok ? await resposta.json() : null;
    } catch (e) { r = null; }
    if (meu !== pedidoLista) return;
    if (!r) {
        if (reiniciar) $("#ca_lancamentos").html('<p class="text-muted p-3 mb-0">Não foi possível carregar os lançamentos agora.</p>');
        return;
    }
    totalLista = r.total;
    const linhas = r.data.map(linhaLancamento).join("");
    if (!offsetLista) {
        $("#ca_lancamentos").html(r.data.length ? `<table class="table table-sm mb-0 grid-padrao ca-tabela"><thead><tr><th>Lançamento</th><th>Crédito</th><th>Cartão / conta</th><th>NSU</th><th class="text-right">Parcela</th><th class="text-right">Bruto</th><th class="text-right">Taxas</th><th class="text-right">Líquido</th><th>Situação</th></tr></thead><tbody>${linhas}</tbody></table>`
            : '<p class="text-muted p-3 mb-0">Nenhum lançamento nestes filtros.</p>');
    } else {
        $("#ca_lancamentos tbody").append(linhas);
    }
    offsetLista += r.data.length;
    $("#ca_lista_total").text(`· ${r.total.toLocaleString("pt-BR")} lançamento(s) · bruto ${brl(r.bruto)} · líquido ${brl(r.liquido)}`);
    $("#ca_mais").toggleClass("d-none", offsetLista >= r.total);
}

// ---------- Carregar ----------

let pedido = 0;
async function carregar() {
    guardar();
    const params = new URLSearchParams(parametros());
    const meu = ++pedido;
    $("#ca_resumo").html('<i class="fas fa-spinner fa-spin mr-1"></i> Calculando…');
    let r;
    try {
        const resposta = await fetch(`${window.api_url}/analise_cartoes?${params}`, { headers: window.headers });
        r = { ok: resposta.ok, status: resposta.status, dados: await resposta.json().catch(() => null) };
    } catch (e) {
        r = { ok: false, status: 0, dados: null };
    }
    if (meu !== pedido) return;
    if (!r.ok) {
        const mensagem = (r.dados && r.dados.message) || "";
        $("#ca_resumo").text("");
        if (r.status === 403) {
            $("#ca_painel, #ca_aviso").addClass("d-none");
            $("#ca_sem_acesso").removeClass("d-none").html(mensagem);
        } else if (r.status === 422) {
            Swal.fire({ icon: "warning", title: "Revise o período", text: mensagem });
        } else {
            toastr["error"]("Não foi possível montar a análise de cartões. Tente novamente.");
        }
        return;
    }
    dados = r.dados;
    preencherOpcoes(dados.opcoes);
    $("#ca_sem_acesso").addClass("d-none");
    $("#ca_painel").removeClass("d-none");
    desenharAviso(dados);
    desenharKpis(dados);
    desenharMensal(dados);
    desenharCartoes(dados);
    desenharTipos(dados);
    desenharSemanas(dados);
    desenharAtrasados(dados);
    desenharContas(dados);
    carregarLista(true);
    $("#ca_resumo").text([`${dados.data_base === "credito" ? "Crédito previsto" : "Lançamento"} de ${dataBr(dados.data_inicial)} a ${dataBr(dados.data_final)}`,
        `comparado com ${dataBr(dados.comparado_com.data_inicial)} a ${dataBr(dados.comparado_com.data_final)}`, ...descreverFiltros()].join(" · "));
}

$(async function () {
    const salvos = lerSalvos();
    for (const [id, campo] of [["#ca_periodo", "periodo"], ["#ca_data_inicial", "ini"], ["#ca_data_final", "fim"], ["#ca_data_base", "data_base"], ["#ca_situacao", "situacao"]]) {
        if (salvos[campo]) $(id).val(salvos[campo]);
    }
    $("#ca_datas").toggleClass("d-none", $("#ca_periodo").val() !== "personalizado");
    // Conta e cartão salvos entram como opção provisória até a API devolver as listas
    if (salvos.conta) $("#ca_conta").append(`<option value="${escapar(salvos.conta)}">${escapar(salvos.conta)}</option>`).val(salvos.conta);
    if (salvos.cartao) $("#ca_cartao").append(`<option value="${escapar(salvos.cartao)}">${escapar(salvos.cartao)}</option>`).val(salvos.cartao);

    // /empresa/ já devolve só as empresas liberadas para o usuário (supervisor vê todas)
    try {
        const empresas = await api_get("/empresa/", { situacao: "A" });
        const lista = Array.isArray(empresas) ? empresas : (empresas && empresas.data) || [];
        $("#ca_filial").append(lista.map((e) => `<option value="${e.codigo}">${e.codigo} - ${escapar(e.nome_fantasia || e.nome_reduz || e.razao_social || "")}</option>`).join(""));
        if (salvos.filial && $(`#ca_filial option[value="${salvos.filial}"]`).length) $("#ca_filial").val(salvos.filial);
    } catch (e) { /* segue com "Todas as minhas" */ }

    $("#ca_periodo").on("change", () => {
        $("#ca_datas").toggleClass("d-none", $("#ca_periodo").val() !== "personalizado");
        if ($("#ca_periodo").val() !== "personalizado") carregar();
    });
    $("#ca_data_inicial, #ca_data_final, #ca_data_base, #ca_cartao").on("change", carregar);
    $("#ca_filial").on("change", () => { $("#ca_conta").val(""); carregar(); });
    $("#ca_conta").on("change", () => { $("#ca_cartao").val(""); carregar(); });
    $("#ca_situacao").on("change", () => { guardar(); carregarLista(true); });
    $("#ca_mais").on("click", () => carregarLista(false));
    $("#ca_limpar").on("click", () => {
        $("#ca_periodo").val("mes");
        $("#ca_datas").addClass("d-none");
        $("#ca_data_base").val("lancamento");
        $("#ca_filial, #ca_conta, #ca_cartao, #ca_situacao").val("");
        carregar();
    });
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const params = new URLSearchParams({ ...parametros(), filtros_texto: descreverFiltros().join(" · ") });
        const url = `${base()}/crm/cards/exportar/${$(this).data("formato")}?${params}`;
        if ($(this).data("formato") === "pdf") window.open(url, "_blank");
        else location.href = url;
    });
    $(".btn-exportar-lancamentos").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const params = new URLSearchParams({ ...parametrosLista(), filtros_texto: descreverFiltros().join(" · ") });
        abrirExportacao({ url: `${base()}/crm/cards/lancamentos/exportar/${formato}?${params}`, formato, total: totalLista, titulo: "Lançamentos de cartão" });
    });

    carregar();
});

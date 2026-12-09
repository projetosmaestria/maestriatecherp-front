import { api_get } from "../helpers/api/get.js";

/*
 * CRM e BI > Financeiro > Fluxo de caixa realizado (GET /fluxo_caixa_realizado).
 * Recebido e pago por dia, semana ou mês, saldo conciliado no fim de cada período, contas, composição e os planos
 * financeiros que mais receberam e pagaram.
 */

const CHAVE = "fluxo_caixa_realizado_filtros";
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
const p2 = (n) => String(n).padStart(2, "0");
const iso = (d) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
const dataBr = (v) => (v ? String(v).slice(0, 10).split("-").reverse().join("/") : "");
const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const NOMES_AGRUPAR = { dia: "por dia", semana: "por semana", mes: "por mês" };

let agrupar = "";
let dados = null;
const graficos = {};

function rotulo(periodo, tipo) {
    if (tipo === "mes") return `${MESES[Number(periodo.slice(5, 7)) - 1]}/${periodo.slice(2, 4)}`;
    return `${periodo.slice(8, 10)}/${periodo.slice(5, 7)}`;
}

// ---------- Filtros ----------

function periodo() {
    const hoje = new Date();
    switch ($("#fc_periodo").val()) {
        case "mes_anterior":
            return { ini: iso(new Date(hoje.getFullYear(), hoje.getMonth() - 1, 1)), fim: iso(new Date(hoje.getFullYear(), hoje.getMonth(), 0)) };
        case "ano":
            return { ini: `${hoje.getFullYear()}-01-01`, fim: iso(hoje) };
        case "12meses":
            return { ini: iso(new Date(hoje.getFullYear(), hoje.getMonth() - 11, 1)), fim: iso(hoje) };
        case "personalizado":
            if ($("#fc_data_inicial").val() && $("#fc_data_final").val()) return { ini: $("#fc_data_inicial").val(), fim: $("#fc_data_final").val() };
        // falls through
        default:
            return { ini: iso(new Date(hoje.getFullYear(), hoje.getMonth(), 1)), fim: iso(hoje) };
    }
}

function parametros() {
    const { ini, fim } = periodo();
    const p = { data_inicial: ini, data_final: fim };
    if ($("#fc_filial").val()) p.filial = $("#fc_filial").val();
    const contas = $("#fc_contas").val() || [];
    if (contas.length) p.contas = contas.join(",");
    if (agrupar) p.agrupar = agrupar;
    return p;
}

function guardar() {
    try {
        sessionStorage.setItem(CHAVE, JSON.stringify({
            periodo: $("#fc_periodo").val(), ini: $("#fc_data_inicial").val(), fim: $("#fc_data_final").val(), filial: $("#fc_filial").val(),
            contas: $("#fc_contas").val() || [], agrupar,
        }));
    } catch (e) { /* armazenamento indisponível */ }
}

function lerSalvos() {
    try { return JSON.parse(sessionStorage.getItem(CHAVE) || "null") || {}; } catch (e) { return {}; }
}

function descreverFiltros() {
    const partes = [];
    if ($("#fc_filial").val()) partes.push(`Empresa: ${$("#fc_filial option:selected").text()}`);
    const contas = $("#fc_contas option:selected").map((_, o) => $(o).text()).get();
    if (contas.length) partes.push(`Contas: ${contas.join(", ")}`);
    return partes;
}

function marcarAgrupar() {
    $(".fc-agrupar").each(function () {
        const ativo = String($(this).data("agrupar")) === agrupar;
        $(this).attr("aria-pressed", ativo).toggleClass("btn-secondary", ativo).toggleClass("btn-outline-secondary", !ativo);
    });
}

// ---------- Desenho ----------

function grafico(id, config) {
    if (graficos[id]) graficos[id].destroy();
    graficos[id] = new Chart(document.getElementById(id).getContext("2d"), config);
}

function kpi(icone, nome, valor, extra = "", cor = "") {
    return `<div class="kpi">
        <div class="kpi-topo"><span class="kpi-icone" aria-hidden="true"${cor ? ` style="background:${cor}"` : ""}><i class="fas ${icone}"></i></span><span class="kpi-titulo">${nome}</span></div>
        <div class="kpi-valor${Number(String(valor).replace(/[^\d,-]/g, "").replace(",", ".")) < 0 ? " fc-negativo" : ""}">${valor}</div>${extra ? `<div class="kpi-var kpi-neutro">${extra}</div>` : ""}
    </div>`;
}

function desenharKpis(d) {
    const r = d.resumo;
    $("#fc_kpis").html([
        kpi("fa-arrow-down", "Valor recebido", brl(r.recebido), "", "#15803d"),
        kpi("fa-arrow-up", "Valor pago", brl(r.pago), "", "#b91c1c"),
        kpi("fa-balance-scale", "Resultado do período", brl(r.resultado), "recebido − pago", r.resultado < 0 ? "#b91c1c" : "#15803d"),
        kpi("fa-university", "Saldo conciliado", brl(r.saldo_final), `no início: ${brl(r.saldo_inicial)}`),
    ].join(""));
}

function desenharFluxo(d) {
    const s = d.serie;
    $("#fc_sub_agrupar").text(`· ${NOMES_AGRUPAR[d.agrupar]}`);
    grafico("fc_grafico_fluxo", {
        type: "bar",
        data: {
            labels: s.map((x) => rotulo(x.periodo, d.agrupar)),
            datasets: [
                { type: "line", label: "Resultado", data: s.map((x) => x.resultado), borderColor: "#d97706", backgroundColor: "#d97706", fill: false, lineTension: 0.2, pointRadius: s.length > 60 ? 0 : 2 },
                { label: "Recebido", data: s.map((x) => x.recebido), backgroundColor: "#15803d" },
                { label: "Pago", data: s.map((x) => x.pago), backgroundColor: "#b91c1c" },
            ],
        },
        options: {
            maintainAspectRatio: false,
            legend: { position: "top", align: "start" },
            tooltips: { mode: "index", intersect: false, callbacks: { title: (t) => (d.agrupar === "semana" ? `Semana de ${dataBr(s[t[0].index].periodo)}` : d.agrupar === "dia" ? dataBr(s[t[0].index].periodo) : t[0].xLabel), label: (t, dd) => `${dd.datasets[t.datasetIndex].label}: ${brl(t.yLabel)}` } },
            scales: { xAxes: [{ ticks: { autoSkip: true, maxRotation: 0, maxTicksLimit: 16, autoSkipPadding: 12 } }], yAxes: [{ ticks: { beginAtZero: true, maxTicksLimit: 7, callback: (v) => brlCurto(v) } }] },
        },
    });
}

function desenharSaldo(d) {
    const s = d.serie;
    grafico("fc_grafico_saldo", {
        type: "bar",
        data: {
            labels: s.map((x) => rotulo(x.periodo, d.agrupar)),
            datasets: [{ label: "Saldo conciliado", data: s.map((x) => x.saldo_conciliado), backgroundColor: s.map((x) => (x.saldo_conciliado < 0 ? "#b91c1c" : "#3d5170")) }],
        },
        options: {
            maintainAspectRatio: false,
            legend: { display: false },
            tooltips: { callbacks: { title: (t) => (d.agrupar === "mes" ? t[0].xLabel : dataBr(s[t[0].index].periodo)), label: (t) => `Saldo: ${brl(t.yLabel)}` } },
            scales: { xAxes: [{ ticks: { autoSkip: true, maxRotation: 0, maxTicksLimit: 16, autoSkipPadding: 12 } }], yAxes: [{ ticks: { beginAtZero: true, maxTicksLimit: 7, callback: (v) => brlCurto(v) } }] },
        },
    });
}

function valorCelula(v) {
    return `<td class="text-right grid-numero${v < 0 ? " fc-negativo" : ""}">${moeda(v)}</td>`;
}

function desenharContas(d) {
    const c = d.contas;
    const total = c.reduce((t, x) => ({ inicial: t.inicial + x.saldo_inicial, creditos: t.creditos + x.creditos, debitos: t.debitos + x.debitos, final: t.final + x.saldo_final }), { inicial: 0, creditos: 0, debitos: 0, final: 0 });
    $("#fc_contas_tabela").html(`<table class="table table-sm mb-0 grid-padrao fc-tabela"><thead><tr><th>Conta</th><th class="text-right">Saldo inicial</th><th class="text-right">Créditos</th><th class="text-right">Débitos</th><th class="text-right">Saldo final</th></tr></thead>
        <tbody>${c.map((x) => `<tr><td><div class="grid-titulo">${escapar(x.nome)}</div><div class="grid-subtitulo">${escapar([x.tipo, `cód. ${x.codigo}`, x.ativa === "N" ? "inativa" : ""].filter(Boolean).join(" · "))}</div></td>
            ${valorCelula(x.saldo_inicial)}${valorCelula(x.creditos)}${valorCelula(x.debitos)}${valorCelula(x.saldo_final)}</tr>`).join("") || '<tr><td colspan="5" class="text-muted">Nenhuma conta nestes filtros.</td></tr>'}</tbody>
        <tfoot><tr class="font-weight-bold"><td>Total</td>${valorCelula(total.inicial)}${valorCelula(total.creditos)}${valorCelula(total.debitos)}${valorCelula(total.final)}</tr></tfoot></table>`);
}

function desenharComposicao(d) {
    const c = d.resumo.composicao;
    const item = (rotuloTexto, valor) => `<div><dt>${rotuloTexto}</dt><dd>${brl(valor)}</dd></div>`;
    $("#fc_composicao").html([
        item("Títulos recebidos", c.recebimentos), item("Cartões creditados", c.cartoes), item("Títulos pagos", c.pagamentos),
        item("Cheques recebidos compensados", c.cheques_recebidos), item("Cheques emitidos compensados", c.cheques_emitidos),
    ].join("") + '<p class="text-muted small mb-0 mt-2" style="grid-column: 1 / -1">Os cheques compensados são informativos: o título pago com cheque já está em títulos recebidos ou pagos.</p>');
}

function desenharPlanos(id, lista, cor) {
    grafico(id, {
        type: "horizontalBar",
        data: { labels: lista.map((x) => (x.nome.length > 30 ? x.nome.slice(0, 29) + "…" : x.nome)), datasets: [{ data: lista.map((x) => x.valor), backgroundColor: cor }] },
        options: {
            maintainAspectRatio: false,
            legend: { display: false },
            tooltips: { callbacks: { title: (t) => lista[t[0].index].nome, label: (t) => brl(t.xLabel) } },
            scales: { xAxes: [{ ticks: { beginAtZero: true, maxTicksLimit: 6, callback: (v) => brlCurto(v) } }], yAxes: [{ ticks: { fontSize: 11 } }] },
        },
    });
}

function preencherContas(d) {
    const escolhidas = ($("#fc_contas").val() || []).map(String);
    $("#fc_contas").html(d.contas_disponiveis.map((c) => `<option value="${c.codigo}">${escapar(c.nome)}${c.ativa === "N" ? " (inativa)" : ""}</option>`).join(""));
    $("#fc_contas").val(escolhidas.filter((c) => d.contas_disponiveis.some((x) => String(x.codigo) === c))).trigger("change.select2");
}

// ---------- Carregar ----------

let pedido = 0;
async function carregar() {
    guardar();
    const params = new URLSearchParams(parametros());
    const meu = ++pedido;
    $("#fc_resumo").html('<i class="fas fa-spinner fa-spin mr-1"></i> Calculando…');
    let r;
    try {
        const resposta = await fetch(`${window.api_url}/fluxo_caixa_realizado?${params}`, { headers: window.headers });
        r = { ok: resposta.ok, status: resposta.status, dados: await resposta.json().catch(() => null) };
    } catch (e) {
        r = { ok: false, status: 0, dados: null };
    }
    if (meu !== pedido) return;
    if (!r.ok) {
        const mensagem = (r.dados && r.dados.message) || "";
        $("#fc_resumo").text("");
        if (r.status === 403) {
            $("#fc_painel").addClass("d-none");
            $("#fc_sem_acesso").removeClass("d-none").html(mensagem);
        } else if (r.status === 422) {
            Swal.fire({ icon: "warning", title: "Revise o período", text: mensagem });
        } else {
            toastr["error"]("Não foi possível montar o fluxo de caixa. Tente novamente.");
        }
        return;
    }
    dados = r.dados;
    $("#fc_sem_acesso").addClass("d-none");
    $("#fc_painel").removeClass("d-none");
    preencherContas(dados);
    marcarAgrupar();
    desenharKpis(dados);
    desenharFluxo(dados);
    desenharSaldo(dados);
    desenharContas(dados);
    desenharComposicao(dados);
    desenharPlanos("fc_grafico_planos_recebidos", dados.planos_recebidos, "#15803d");
    desenharPlanos("fc_grafico_planos_pagos", dados.planos_pagos, "#b91c1c");
    $("#fc_resumo").text([`${dataBr(dados.data_inicial)} a ${dataBr(dados.data_final)}`, NOMES_AGRUPAR[dados.agrupar], ...descreverFiltros()].join(" · "));
}

$(async function () {
    const salvos = lerSalvos();
    for (const [id, campo] of [["#fc_periodo", "periodo"], ["#fc_data_inicial", "ini"], ["#fc_data_final", "fim"]]) {
        if (salvos[campo]) $(id).val(salvos[campo]);
    }
    agrupar = ["dia", "semana", "mes"].includes(salvos.agrupar) ? salvos.agrupar : "";
    if (Array.isArray(salvos.contas) && salvos.contas.length) {
        $("#fc_contas").html(salvos.contas.map((c) => `<option value="${escapar(c)}" selected>${escapar(c)}</option>`).join(""));
    }
    $("#fc_contas").select2({ theme: "bootstrap4", width: "100%", placeholder: "Todas as contas", language: { noResults: () => "Nenhuma conta encontrada" } });
    $("#fc_datas").toggleClass("d-none", $("#fc_periodo").val() !== "personalizado");

    try {
        const empresas = await api_get("/empresa/", { situacao: "A" });
        const lista = Array.isArray(empresas) ? empresas : (empresas && empresas.data) || [];
        $("#fc_filial").append(lista.map((e) => `<option value="${e.codigo}">${e.codigo} - ${escapar(e.nome_fantasia || e.nome_reduz || e.razao_social || "")}</option>`).join(""));
        if (salvos.filial) $("#fc_filial").val(salvos.filial);
    } catch (e) { /* segue com "Todas as minhas" */ }

    $("#fc_periodo").on("change", () => {
        $("#fc_datas").toggleClass("d-none", $("#fc_periodo").val() !== "personalizado");
        if ($("#fc_periodo").val() !== "personalizado") carregar();
    });
    $("#fc_data_inicial, #fc_data_final").on("change", carregar);
    $("#fc_filial").on("change", () => { $("#fc_contas").val([]).trigger("change.select2"); carregar(); });
    $("#fc_contas").on("select2:select select2:unselect", carregar);
    $(".fc-agrupar").on("click", function () { agrupar = String($(this).data("agrupar")); carregar(); });
    $("#fc_limpar").on("click", () => {
        $("#fc_periodo").val("mes");
        $("#fc_datas").addClass("d-none");
        $("#fc_filial").val("");
        $("#fc_contas").val([]).trigger("change.select2");
        agrupar = "";
        carregar();
    });
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const params = new URLSearchParams({ ...parametros(), filtros_texto: descreverFiltros().join(" · ") });
        const url = `${base()}/crm/cash_flow/exportar/${$(this).data("formato")}?${params}`;
        if ($(this).data("formato") === "pdf") window.open(url, "_blank");
        else location.href = url;
    });

    carregar();
});

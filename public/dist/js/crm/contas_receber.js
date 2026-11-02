import { api_get } from "../helpers/api/get.js";

/*
 * CRM e BI > Financeiro > Contas a receber (GET /analise_contas_receber).
 * Títulos pelo vencimento: indicadores comparados com o mês anterior, mês a mês, por plano, forma e tipo de
 * recebimento, posição de hoje por faixa de atraso e maiores devedores.
 */

const CHAVE = "analise_contas_receber_filtros";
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
const pct = (v) => `${Number(v || 0).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`;
const p2 = (n) => String(n).padStart(2, "0");
const iso = (d) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
const dataBr = (v) => (v ? String(v).slice(0, 10).split("-").reverse().join("/") : "");
const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const ROTULOS_POSICAO = { a_vencer: ["A", "vencer"], "1_30": ["1–30", "dias"], "31_60": ["31–60", "dias"], "61_90": ["61–90", "dias"], "91_180": ["91–180", "dias"], "181": ["+180", "dias"] };
const CORES_POSICAO = { a_vencer: "#15803d", "1_30": "#facc15", "31_60": "#f59e0b", "61_90": "#ea580c", "91_180": "#dc2626", "181": "#7f1d1d" };

let dados = null;
const graficos = {};

// ---------- Filtros ----------

function periodo() {
    const hoje = new Date();
    const fimDoMes = (a, m) => iso(new Date(a, m + 1, 0));
    switch ($("#cr_periodo").val()) {
        case "mes_anterior":
            return { ini: iso(new Date(hoje.getFullYear(), hoje.getMonth() - 1, 1)), fim: fimDoMes(hoje.getFullYear(), hoje.getMonth() - 1) };
        case "ano":
            return { ini: `${hoje.getFullYear()}-01-01`, fim: `${hoje.getFullYear()}-12-31` };
        case "12meses":
            return { ini: iso(new Date(hoje.getFullYear(), hoje.getMonth() - 11, 1)), fim: fimDoMes(hoje.getFullYear(), hoje.getMonth()) };
        case "personalizado":
            if ($("#cr_data_inicial").val() && $("#cr_data_final").val()) return { ini: $("#cr_data_inicial").val(), fim: $("#cr_data_final").val() };
        // falls through
        default:
            return { ini: iso(new Date(hoje.getFullYear(), hoje.getMonth(), 1)), fim: fimDoMes(hoje.getFullYear(), hoje.getMonth()) };
    }
}

function parametros() {
    const { ini, fim } = periodo();
    const p = { data_inicial: ini, data_final: fim };
    if ($("#cr_filial").val()) p.filial = $("#cr_filial").val();
    return p;
}

function guardar() {
    try {
        sessionStorage.setItem(CHAVE, JSON.stringify({
            periodo: $("#cr_periodo").val(), ini: $("#cr_data_inicial").val(), fim: $("#cr_data_final").val(), filial: $("#cr_filial").val(),
        }));
    } catch (e) { /* armazenamento indisponível */ }
}

function lerSalvos() {
    try { return JSON.parse(sessionStorage.getItem(CHAVE) || "null") || {}; } catch (e) { return {}; }
}

function descreverFiltros() {
    return $("#cr_filial").val() ? [`Empresa: ${$("#cr_filial option:selected").text()}`] : [];
}

// ---------- Desenho ----------

function grafico(id, config) {
    if (graficos[id]) graficos[id].destroy();
    graficos[id] = new Chart(document.getElementById(id).getContext("2d"), config);
}

// ruimSeSobe: em vencido e inadimplência, subir é piora (vermelho)
function variacao(v, ruimSeSobe = false) {
    if (v === null || v === undefined) return '<span class="kpi-neutro">sem base no mês anterior</span>';
    const bom = ruimSeSobe ? v < 0 : v > 0;
    const classe = v === 0 ? "kpi-neutro" : bom ? "kpi-sobe" : "kpi-desce";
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
    $("#cr_kpis").html([
        kpi("fa-file-invoice-dollar", "Valor a receber", brl(r.a_receber.valor), variacao(r.a_receber.variacao) + linha(`${r.titulos.toLocaleString("pt-BR")} título(s)`)),
        kpi("fa-hand-holding-usd", "Valor recebido", brl(r.recebido.valor), variacao(r.recebido.variacao)
            + linha(`${r.percentual_recebido === null ? "—" : pct(r.percentual_recebido)} do valor · ${r.percentual_em_dia === null ? "—" : pct(r.percentual_em_dia)} em dia`), "#15803d"),
        kpi("fa-calendar-alt", "A vencer", brl(r.a_vencer.valor), variacao(r.a_vencer.variacao)),
        kpi("fa-exclamation-triangle", "Vencido", brl(r.vencido.valor), variacao(r.vencido.variacao, true) + linha(`${r.clientes_vencidos} cliente(s)`), "#b91c1c"),
        kpi("fa-hourglass-half", "Provisão", brl(r.provisao.valor), variacao(r.provisao.variacao)),
        kpi("fa-user-times", "Inadimplência", brl(r.inadimplencia.valor), variacao(r.inadimplencia.variacao, true), "#7f1d1d"),
        kpi("fa-stopwatch", "Atraso médio", r.atraso_medio === null ? "—" : `${r.atraso_medio.toLocaleString("pt-BR", { maximumFractionDigits: 1 })} dia(s)`, linha("nos recebidos, ponderado pelo valor")),
    ].join(""));
}

function desenharMensal(d) {
    const m = d.mensal;
    grafico("cr_grafico_mensal", {
        type: "bar",
        data: {
            labels: m.map((x) => `${MESES[Number(x.mes.slice(5, 7)) - 1]}/${x.mes.slice(2, 4)}`),
            datasets: [
                { type: "line", label: "Vencido em aberto", data: m.map((x) => x.vencido), borderColor: "#b91c1c", backgroundColor: "#b91c1c", fill: false, lineTension: 0.2, pointRadius: 3 },
                { label: "A receber", data: m.map((x) => x.a_receber), backgroundColor: "#3d5170" },
                { label: "Recebido", data: m.map((x) => x.recebido), backgroundColor: "#15803d" },
            ],
        },
        options: {
            maintainAspectRatio: false,
            legend: { position: "top", align: "start" },
            tooltips: { mode: "index", intersect: false, callbacks: { label: (t, dd) => `${dd.datasets[t.datasetIndex].label}: ${brl(t.yLabel)}` } },
            scales: { xAxes: [{ ticks: { autoSkip: true, maxRotation: 0, autoSkipPadding: 12 } }], yAxes: [{ ticks: { beginAtZero: true, maxTicksLimit: 7, callback: (v) => brlCurto(v) } }] },
        },
    });
}

// Barras horizontais empilhadas: recebido (valor − pendente) + pendente
function desenharGrupo(id, lista) {
    const vazio = !lista.length;
    const itens = vazio ? [{ nome: "Sem títulos no período", valor: 0, pendente: 0 }] : lista;
    grafico(id, {
        type: "horizontalBar",
        data: {
            labels: itens.map((x) => (x.nome.length > 28 ? x.nome.slice(0, 27) + "…" : x.nome)),
            datasets: [
                { label: "Recebido", data: itens.map((x) => Math.max(x.valor - x.pendente, 0)), backgroundColor: "#15803d" },
                { label: "Em aberto", data: itens.map((x) => x.pendente), backgroundColor: "#f59e0b" },
            ],
        },
        options: {
            maintainAspectRatio: false,
            legend: { position: "top", align: "start" },
            tooltips: { mode: "index", intersect: false, callbacks: {
                title: (t) => `${itens[t[0].index].nome} · ${brl(itens[t[0].index].valor)}`,
                label: (t, dd) => `${dd.datasets[t.datasetIndex].label}: ${brl(t.xLabel)}`,
            } },
            scales: { xAxes: [{ stacked: true, ticks: { beginAtZero: true, maxTicksLimit: 6, callback: (v) => brlCurto(v) } }], yAxes: [{ stacked: true, ticks: { fontSize: 11 } }] },
        },
    });
}

function desenharPosicao(d) {
    const p = d.posicao_hoje;
    grafico("cr_grafico_posicao", {
        type: "bar",
        data: { labels: p.map((x) => ROTULOS_POSICAO[x.chave] || x.nome), datasets: [{ data: p.map((x) => x.valor), backgroundColor: p.map((x) => CORES_POSICAO[x.chave] || "#3d5170") }] },
        options: {
            maintainAspectRatio: false,
            legend: { display: false },
            tooltips: { callbacks: { title: (t) => p[t[0].index].nome, label: (t) => `${brl(t.yLabel)} · ${p[t.index].titulos} título(s)` } },
            scales: { xAxes: [{ ticks: { maxRotation: 0, autoSkip: false, fontSize: 11 } }], yAxes: [{ ticks: { beginAtZero: true, maxTicksLimit: 6, callback: (v) => brlCurto(v) } }] },
        },
    });
}

function desenharDevedores(d) {
    const lista = d.devedores;
    $("#cr_devedores").html(`<table class="table table-sm mb-0 grid-padrao cr-tabela"><thead><tr><th>Cliente</th><th class="text-right">Vencido</th><th class="text-right">Títulos</th><th class="text-right">Maior atraso</th></tr></thead>
        <tbody>${lista.map((x) => `<tr><td><div class="grid-titulo">${escapar(x.nome)}</div><div class="grid-subtitulo">${escapar([x.razao && x.razao !== x.nome ? x.razao : "", `cód. ${x.cliente}`].filter(Boolean).join(" · "))}</div></td>
            <td class="text-right grid-numero">${moeda(x.valor)}</td><td class="text-right grid-numero">${x.titulos}</td><td class="text-right grid-numero cr-atraso">${x.maior_atraso} dia(s)</td></tr>`).join("")
            || '<tr><td colspan="4" class="text-muted">Nenhum título vencido em aberto.</td></tr>'}</tbody></table>`);
}

function desenharAviso(d) {
    const avisos = [];
    if (d.restrito_ao_proprio) avisos.push("Você vê só os títulos em que é o vendedor (para ver os dos outros vendedores, peça a permissão 102.14 - Ver recebimentos de outros vend.).");
    if (d.ocultar_baixados) avisos.push("Os títulos baixados não entram nos números (permissão 142.04 - não visualizar baixados).");
    $("#cr_aviso").toggleClass("d-none", !avisos.length).html(avisos.map(escapar).join("<br>"));
}

// ---------- Carregar ----------

let pedido = 0;
async function carregar() {
    guardar();
    const params = new URLSearchParams(parametros());
    const meu = ++pedido;
    $("#cr_resumo").html('<i class="fas fa-spinner fa-spin mr-1"></i> Calculando…');
    let r;
    try {
        const resposta = await fetch(`${window.api_url}/analise_contas_receber?${params}`, { headers: window.headers });
        r = { ok: resposta.ok, status: resposta.status, dados: await resposta.json().catch(() => null) };
    } catch (e) {
        r = { ok: false, status: 0, dados: null };
    }
    if (meu !== pedido) return;
    if (!r.ok) {
        const mensagem = (r.dados && r.dados.message) || "";
        $("#cr_resumo").text("");
        if (r.status === 403) {
            $("#cr_painel, #cr_aviso").addClass("d-none");
            $("#cr_sem_acesso").removeClass("d-none").html(mensagem);
        } else if (r.status === 422) {
            Swal.fire({ icon: "warning", title: "Revise o período", text: mensagem });
        } else {
            toastr["error"]("Não foi possível montar a análise do contas a receber. Tente novamente.");
        }
        return;
    }
    dados = r.dados;
    $("#cr_sem_acesso").addClass("d-none");
    $("#cr_painel").removeClass("d-none");
    desenharAviso(dados);
    desenharKpis(dados);
    desenharMensal(dados);
    desenharGrupo("cr_grafico_planos", dados.planos);
    desenharGrupo("cr_grafico_formas", dados.formas);
    desenharGrupo("cr_grafico_tipos", dados.tipos);
    desenharPosicao(dados);
    desenharDevedores(dados);
    $("#cr_resumo").text([`Vencimento de ${dataBr(dados.data_inicial)} a ${dataBr(dados.data_final)}`,
        `comparado com ${dataBr(dados.comparado_com.data_inicial)} a ${dataBr(dados.comparado_com.data_final)}`, ...descreverFiltros()].join(" · "));
}

$(async function () {
    const salvos = lerSalvos();
    for (const [id, campo] of [["#cr_periodo", "periodo"], ["#cr_data_inicial", "ini"], ["#cr_data_final", "fim"]]) {
        if (salvos[campo]) $(id).val(salvos[campo]);
    }
    $("#cr_datas").toggleClass("d-none", $("#cr_periodo").val() !== "personalizado");

    try {
        const empresas = await api_get("/empresa/", { situacao: "A" });
        const lista = Array.isArray(empresas) ? empresas : (empresas && empresas.data) || [];
        $("#cr_filial").append(lista.map((e) => `<option value="${e.codigo}">${e.codigo} - ${escapar(e.nome_fantasia || e.nome_reduz || e.razao_social || "")}</option>`).join(""));
        if (salvos.filial) $("#cr_filial").val(salvos.filial);
    } catch (e) { /* segue com "Todas as minhas" */ }

    $("#cr_periodo").on("change", () => {
        $("#cr_datas").toggleClass("d-none", $("#cr_periodo").val() !== "personalizado");
        if ($("#cr_periodo").val() !== "personalizado") carregar();
    });
    $("#cr_data_inicial, #cr_data_final").on("change", carregar);
    $("#cr_filial").on("change", carregar);
    $("#cr_limpar").on("click", () => {
        $("#cr_periodo").val("mes");
        $("#cr_datas").addClass("d-none");
        $("#cr_filial").val("");
        carregar();
    });
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const params = new URLSearchParams({ ...parametros(), filtros_texto: descreverFiltros().join(" · ") });
        const url = `${base()}/crm/receivables/exportar/${$(this).data("formato")}?${params}`;
        if ($(this).data("formato") === "pdf") window.open(url, "_blank");
        else location.href = url;
    });

    carregar();
});

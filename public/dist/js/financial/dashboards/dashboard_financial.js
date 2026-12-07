import { api_get } from "../../helpers/api/get.js";
import { abrirBusca } from "../../helpers/modal_busca.js";
import { configBuscaProjeto, textoProjeto } from "../../helpers/buscas/financeiro.js";

/*
 * Financeiro > Dashboards > Dashboard Financeiro (GET /painel_financeiro). A API só junta os cálculos que o sistema já
 * usa (saldo conciliado de Contas movimento e o Fluxo de caixa realizado e previsto); aqui só desenha.
 */

const CHAVE = "dashboard_financeiro_filtros";
const base = () => (window.base_url || "").replace(/\/$/, "");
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
const VERDE = "#15803d", VERMELHO = "#b91c1c", VERDE_CLARO = "rgba(21,128,61,.35)", VERMELHO_CLARO = "rgba(185,28,28,.35)";

const graficos = {};
let pedido = 0;

// ---------- Filtros ----------

function periodo() {
    const hoje = new Date();
    const a = hoje.getFullYear(), m = hoje.getMonth();
    switch ($("#df_periodo").val()) {
        case "mes_anterior": return { ini: iso(new Date(a, m - 1, 1)), fim: iso(new Date(a, m, 0)) };
        case "proximo_mes": return { ini: iso(new Date(a, m + 1, 1)), fim: iso(new Date(a, m + 2, 0)) };
        case "30dias": return { ini: iso(hoje), fim: iso(new Date(a, m, hoje.getDate() + 29)) };
        case "ano": return { ini: `${a}-01-01`, fim: `${a}-12-31` };
        case "personalizado":
            if ($("#df_data_inicial").val() && $("#df_data_final").val()) return { ini: $("#df_data_inicial").val(), fim: $("#df_data_final").val() };
        // falls through
        default: return { ini: iso(new Date(a, m, 1)), fim: iso(new Date(a, m + 1, 0)) };
    }
}

function parametros() {
    const { ini, fim } = periodo();
    const p = { data_inicial: ini, data_final: fim, tipo_conta: $("#df_tipo_conta").val() };
    if ($("#df_filial").val()) p.filial = $("#df_filial").val();
    if ($("#df_projeto").val()) p.projeto = $("#df_projeto").val();
    return p;
}

function descreverFiltros() {
    const partes = [];
    if ($("#df_filial").val()) partes.push(`Empresa: ${$("#df_filial option:selected").text()}`);
    if ($("#df_projeto").val()) partes.push(`Projeto: ${$("#df_projeto_texto").val()}`);
    return partes;
}

function guardar() {
    try {
        sessionStorage.setItem(CHAVE, JSON.stringify({
            periodo: $("#df_periodo").val(), ini: $("#df_data_inicial").val(), fim: $("#df_data_final").val(),
            filial: $("#df_filial").val(), projeto: $("#df_projeto").val(), projeto_texto: $("#df_projeto_texto").val(), tipo_conta: $("#df_tipo_conta").val(),
        }));
    } catch (e) { /* armazenamento indisponível */ }
}

function lerSalvos() {
    try { return JSON.parse(sessionStorage.getItem(CHAVE) || "null") || {}; } catch (e) { return {}; }
}

// ---------- Desenho ----------

function grafico(id, config) {
    if (graficos[id]) graficos[id].destroy();
    graficos[id] = new Chart(document.getElementById(id).getContext("2d"), config);
}

function kpi(icone, nome, valor, extra = "", cor = "") {
    return `<div class="kpi">
        <div class="kpi-topo"><span class="kpi-icone" aria-hidden="true"${cor ? ` style="background:${cor}"` : ""}><i class="fas ${icone}"></i></span><span class="kpi-titulo">${nome}</span></div>
        <div class="kpi-valor${valor < 0 ? " df-negativo" : ""}">${brl(valor)}</div>${extra ? `<div class="kpi-var kpi-neutro">${extra}</div>` : ""}
    </div>`;
}

function desenharKpis(d) {
    const r = d.resumo;
    const c = r.composicao;
    $("#df_kpis_realizado").html([
        kpi("fa-piggy-bank", "Saldo no início", r.saldo_inicial, `conciliado em ${dataBr(d.data_inicial)}, antes do movimento do dia`),
        kpi("fa-arrow-down", "Recebido", r.recebido, `títulos ${brl(c.titulos_recebidos)} · cartões ${brl(c.cartoes_creditados)}`, VERDE),
        kpi("fa-arrow-up", "Pago", r.pago, c.cheques_emitidos_compensados ? `cheques compensados ${brl(c.cheques_emitidos_compensados)} já estão no pago` : "títulos pagos", VERMELHO),
        kpi("fa-university", "Saldo no fim", r.saldo_final, `entradas ${brl(r.entradas_contas)} · saídas ${brl(r.saidas_contas)} nas contas`, r.saldo_final < 0 ? VERMELHO : ""),
    ].join(""));

    if (!d.previsto) {
        $("#df_titulo_previsto").text("Previsto");
        $("#df_kpis_previsto").html(`<div class="text-muted small">O período já terminou: não há o que receber ou pagar até ${dataBr(d.data_final)}. Escolha um período que chegue até hoje ou depois para ver o previsto.</div>`);
        return;
    }
    $("#df_titulo_previsto").text(`Previsto de ${dataBr(d.previsto.de)} a ${dataBr(d.previsto.ate)}, com os vencidos`);
    $("#df_kpis_previsto").html([
        kpi("fa-hand-holding-usd", "A receber", r.a_receber, r.vencidos_receber ? `${brl(r.vencidos_receber)} vencidos` : "nenhum vencido", VERDE),
        kpi("fa-file-invoice-dollar", "A pagar", r.a_pagar, r.vencidos_pagar ? `${brl(r.vencidos_pagar)} vencidos` : "nenhum vencido", VERMELHO),
        kpi("fa-chart-line", "Previsão de saldo", r.previsao_saldo, "saldo no fim + a receber − a pagar", r.previsao_saldo < 0 ? VERMELHO : ""),
    ].join(""));
}

/** Junta a série diária por semana ou mês quando o período é longo. */
function agrupar(serie, ini, fim) {
    const dias = Math.round((new Date(`${fim}T12:00:00`) - new Date(`${ini}T12:00:00`)) / 86400000) + 1;
    const tipo = dias <= 62 ? "dia" : dias <= 190 ? "semana" : "mes";
    const chave = (data) => {
        if (tipo === "mes") return data.slice(0, 7);
        if (tipo === "semana") {
            const d = new Date(`${data}T12:00:00`);
            d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
            return iso(d);
        }
        return data;
    };
    const mapa = new Map();
    for (const s of serie) {
        const k = chave(s.data);
        const atual = mapa.get(k) || { periodo: k, recebido: 0, pago: 0, a_receber: 0, a_pagar: 0 };
        for (const c of ["recebido", "pago", "a_receber", "a_pagar"]) atual[c] += Number(s[c] || 0);
        mapa.set(k, atual);
    }
    return { tipo, linhas: [...mapa.values()].sort((a, b) => a.periodo.localeCompare(b.periodo)) };
}

function rotulo(periodoTexto, tipo) {
    if (tipo === "mes") return `${MESES[Number(periodoTexto.slice(5, 7)) - 1]}/${periodoTexto.slice(2, 4)}`;
    return `${periodoTexto.slice(8, 10)}/${periodoTexto.slice(5, 7)}`;
}

function desenharFluxo(d) {
    const { tipo, linhas } = agrupar(d.serie, d.data_inicial, d.data_final);
    $("#df_sub_grafico").text(`· ${{ dia: "por dia", semana: "por semana", mes: "por mês" }[tipo]}${d.previsto ? "; claro = previsto" : ""}`);
    const datasets = [
        { label: "Recebido", data: linhas.map((x) => x.recebido), backgroundColor: VERDE, stack: "entra" },
        { label: "Pago", data: linhas.map((x) => x.pago), backgroundColor: VERMELHO, stack: "sai" },
    ];
    if (d.previsto) {
        datasets.push(
            { label: "A receber", data: linhas.map((x) => x.a_receber), backgroundColor: VERDE_CLARO, stack: "entra" },
            { label: "A pagar", data: linhas.map((x) => x.a_pagar), backgroundColor: VERMELHO_CLARO, stack: "sai" },
        );
    }
    grafico("df_grafico_fluxo", {
        type: "bar",
        data: { labels: linhas.map((x) => rotulo(x.periodo, tipo)), datasets },
        options: {
            maintainAspectRatio: false,
            legend: { position: "top", align: "start" },
            tooltips: {
                mode: "index", intersect: false,
                callbacks: {
                    title: (t) => (tipo === "semana" ? `Semana de ${dataBr(linhas[t[0].index].periodo)}` : tipo === "dia" ? dataBr(linhas[t[0].index].periodo) : t[0].xLabel),
                    label: (t, dd) => `${dd.datasets[t.datasetIndex].label}: ${brl(t.yLabel)}`,
                },
            },
            scales: {
                xAxes: [{ stacked: true, ticks: { autoSkip: true, maxRotation: 0, maxTicksLimit: 16, autoSkipPadding: 12 } }],
                yAxes: [{ stacked: true, ticks: { beginAtZero: true, maxTicksLimit: 7, callback: (v) => brlCurto(v) } }],
            },
        },
    });
}

const celula = (v, classe = "") => `<td class="text-right grid-numero${v < 0 ? " df-negativo" : ""}${classe ? " " + classe : ""}">${moeda(v)}</td>`;
const MEDIO = "d-none d-md-table-cell"; // entradas e saídas: no celular vão para a linha de baixo da conta

function desenharContas(d) {
    const c = d.contas;
    const total = c.reduce((t, x) => ({ a: t.a + x.saldo_anterior, e: t.e + x.entradas, s: t.s + x.saidas, f: t.f + x.saldo }), { a: 0, e: 0, s: 0, f: 0 });
    const sub = (x) => [x.tipo_nome, `cód. ${x.codigo}`, x.banco ? `banco ${x.banco}` : "", x.agencia ? `ag. ${x.agencia}` : "", x.numero ? `conta ${x.numero}` : ""].filter(Boolean).join(" · ");
    $("#df_contas").html(`<table class="table table-sm mb-0 grid-padrao df-tabela">
        <thead><tr><th>Conta</th><th class="text-right">Saldo anterior</th><th class="text-right ${MEDIO}">Entradas</th><th class="text-right ${MEDIO}">Saídas</th><th class="text-right">Saldo final</th></tr></thead>
        <tbody>${c.map((x) => `<tr><td><div class="grid-titulo">${escapar(x.nome)}</div><div class="grid-subtitulo d-none d-md-block">${escapar(sub(x))}</div>
            <div class="grid-subtitulo d-md-none">${escapar(`${x.tipo_nome} · cód. ${x.codigo}`)} · entradas ${moeda(x.entradas)} · saídas ${moeda(x.saidas)}</div></td>
            ${celula(x.saldo_anterior)}${celula(x.entradas, MEDIO)}${celula(x.saidas, MEDIO)}${celula(x.saldo)}</tr>`).join("") || '<tr><td colspan="5" class="text-muted">Nenhuma conta nestes filtros.</td></tr>'}</tbody>
        <tfoot><tr class="font-weight-bold"><td>Total</td>${celula(total.a)}${celula(total.e, MEDIO)}${celula(total.s, MEDIO)}${celula(total.f)}</tr></tfoot></table>`);
}

function desenharLista(alvo, rodape, bloco, previsto, tipo) {
    if (!previsto) {
        $(alvo).html(`<p class="text-muted small m-3">O período já terminou: nada ${tipo === "receber" ? "a receber" : "a pagar"} até a data final.</p>`);
        $(rodape).html("");
        return;
    }
    const linhas = bloco.linhas;
    const selo = (l) => (l.atrasado ? ' <span class="badge badge-danger">Vencido</span>' : "");
    $(alvo).html(`<table class="table table-sm mb-0 grid-padrao df-tabela">
        <thead><tr><th>${tipo === "receber" ? "Cliente / origem" : "Fornecedor / origem"}</th><th class="d-none d-sm-table-cell">Previsão</th><th class="text-right">Valor</th></tr></thead>
        <tbody>${linhas.map((l) => `<tr>
            <td><div class="grid-titulo">${escapar(l.pessoa || "—")}</div><div class="grid-subtitulo">${escapar([l.origem, l.documento, l.detalhe].filter(Boolean).join(" · "))}</div>
                <div class="grid-subtitulo d-sm-none">${dataBr(l.data)}${selo(l)}</div></td>
            <td class="grid-numero d-none d-sm-table-cell">${dataBr(l.data)}${selo(l)}${l.vencimento && l.vencimento !== l.data ? `<div class="grid-subtitulo">vence ${dataBr(l.vencimento)}</div>` : ""}</td>
            <td class="text-right grid-numero">${moeda(l.valor)}</td></tr>`).join("") || '<tr><td colspan="3" class="text-muted">Nada no período.</td></tr>'}</tbody></table>`);
    const mostrando = bloco.quantidade > linhas.length ? `mostrando os ${linhas.length} primeiros de ${bloco.quantidade.toLocaleString("pt-BR")} — a lista completa sai em Exportar` : `${bloco.quantidade.toLocaleString("pt-BR")} registro${bloco.quantidade === 1 ? "" : "s"}`;
    $(rodape).html(`<span>${mostrando}</span><span><b>Total ${brl(bloco.valor)}</b>${bloco.vencidos ? ` · vencidos ${brl(bloco.vencidos)}` : ""}</span>`);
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

// ---------- Carregar ----------

async function carregar() {
    guardar();
    const meu = ++pedido;
    $("#df_resumo").html('<i class="fas fa-spinner fa-spin mr-1"></i> Calculando…');
    let r;
    try {
        const resposta = await fetch(`${window.api_url}/painel_financeiro?${new URLSearchParams(parametros())}`, { headers: window.headers });
        r = { ok: resposta.ok, status: resposta.status, dados: await resposta.json().catch(() => null) };
    } catch (e) {
        r = { ok: false, status: 0, dados: null };
    }
    if (meu !== pedido) return;
    if (!r.ok) {
        const mensagem = (r.dados && r.dados.message) || "";
        $("#df_resumo").text("");
        if (r.status === 403) {
            $("#df_painel").addClass("d-none");
            $("#df_sem_acesso").removeClass("d-none").html(mensagem);
        } else if (r.status === 422) {
            Swal.fire({ icon: "warning", title: "Revise o período", html: mensagem });
        } else {
            toastr["error"]("Não foi possível montar o Dashboard Financeiro. Tente novamente.");
        }
        return;
    }
    const d = r.dados;
    $("#df_sem_acesso").addClass("d-none");
    $("#df_painel").removeClass("d-none");
    desenharKpis(d);
    desenharFluxo(d);
    desenharContas(d);
    desenharLista("#df_lista_receber", "#df_rodape_receber", d.a_receber, d.previsto, "receber");
    desenharLista("#df_lista_pagar", "#df_rodape_pagar", d.a_pagar, d.previsto, "pagar");
    desenharPlanos("df_grafico_planos_recebidos", d.planos_recebidos, VERDE);
    desenharPlanos("df_grafico_planos_pagos", d.planos_pagos, VERMELHO);
    const contas = d.tipo_conta === "B" ? "contas bancárias" : "contas bancárias e financeiras";
    $("#df_resumo").text([`${dataBr(d.data_inicial)} a ${dataBr(d.data_final)}`, `${d.contas.length} ${contas}`, ...descreverFiltros()].join(" · "));
}

$(async function () {
    const salvos = lerSalvos();
    for (const [id, campo] of [["#df_periodo", "periodo"], ["#df_data_inicial", "ini"], ["#df_data_final", "fim"]]) {
        if (salvos[campo]) $(id).val(salvos[campo]);
    }
    if (salvos.tipo_conta !== undefined) $("#df_tipo_conta").val(salvos.tipo_conta); // o seletor segmentado acompanha o .val()
    if (salvos.projeto) {
        $("#df_projeto").val(salvos.projeto);
        $("#df_projeto_texto").val(salvos.projeto_texto || salvos.projeto);
    }
    $("#df_datas").toggleClass("d-none", $("#df_periodo").val() !== "personalizado");

    try {
        const empresas = await api_get("/empresa/", { situacao: "A" });
        const lista = Array.isArray(empresas) ? empresas : (empresas && empresas.data) || [];
        $("#df_filial").append(lista.sort((a, b) => a.codigo - b.codigo)
            .map((e) => `<option value="${e.codigo}">${e.codigo} - ${escapar(e.nome_fantasia || e.nome_reduz || e.razao_social || "")}</option>`).join(""));
        if (salvos.filial) $("#df_filial").val(salvos.filial);
    } catch (e) { /* segue com "Todas as minhas" */ }

    $("#df_periodo").on("change", () => {
        $("#df_datas").toggleClass("d-none", $("#df_periodo").val() !== "personalizado");
        if ($("#df_periodo").val() !== "personalizado") carregar();
    });
    $("#df_data_inicial, #df_data_final").on("change", () => {
        if ($("#df_data_inicial").val() && $("#df_data_final").val()) carregar();
    });
    $("#df_filial").on("change", carregar);
    $("#df_tipo_conta").on("change", carregar);
    $("#df_buscar_projeto").on("click", () => abrirBusca({
        ...configBuscaProjeto({ titulo: "Projeto" }),
        aoSelecionar: (p) => { $("#df_projeto").val(p.id_projeto); $("#df_projeto_texto").val(textoProjeto(p)); carregar(); },
        aoLimpar: () => { $("#df_projeto, #df_projeto_texto").val(""); carregar(); },
        temValor: () => !!$("#df_projeto").val(),
    }));
    $("#df_limpar_projeto").on("click", () => {
        if (!$("#df_projeto").val()) return;
        $("#df_projeto, #df_projeto_texto").val("");
        carregar();
    });
    $("#df_limpar").on("click", () => {
        $("#df_periodo").val("mes");
        $("#df_datas").addClass("d-none");
        $("#df_data_inicial, #df_data_final").val("");
        $("#df_filial").val("");
        $("#df_projeto, #df_projeto_texto").val("");
        $("#df_tipo_conta").val("B");
        carregar();
    });
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const params = new URLSearchParams({ ...parametros(), filtros_texto: descreverFiltros().join(" · ") });
        const url = `${base()}/financial/dashboard_financial/exportar/${$(this).data("formato")}?${params}`;
        if ($(this).data("formato") === "pdf") window.open(url, "_blank");
        else location.href = url;
    });

    carregar();
});

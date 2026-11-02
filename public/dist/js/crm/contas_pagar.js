import { api_get } from "../helpers/api/get.js";

/*
 * CRM e BI > Financeiro > Contas a pagar (GET /analise_contas_pagar).
 * Títulos pelo vencimento: indicadores comparados com o mês anterior, mês a mês, por plano financeiro, forma de
 * pagamento, centro de custo e tipo de pagamento, posição de hoje por faixa de atraso, próximas 8 semanas e
 * maiores fornecedores em aberto.
 */

const CHAVE = "analise_contas_pagar_filtros";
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
const diaMes = (v) => (v ? `${v.slice(8, 10)}/${v.slice(5, 7)}` : "");
const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const ROTULOS_POSICAO = { a_vencer: ["A", "vencer"], "1_30": ["1–30", "dias"], "31_60": ["31–60", "dias"], "61_90": ["61–90", "dias"], "91_180": ["91–180", "dias"], "181": ["+180", "dias"] };
const CORES_POSICAO = { a_vencer: "#15803d", "1_30": "#facc15", "31_60": "#f59e0b", "61_90": "#ea580c", "91_180": "#dc2626", "181": "#7f1d1d" };

let dados = null;
const graficos = {};

// ---------- Filtros ----------

function periodo() {
    const hoje = new Date();
    const fimDoMes = (a, m) => iso(new Date(a, m + 1, 0));
    switch ($("#cp_periodo").val()) {
        case "mes_anterior":
            return { ini: iso(new Date(hoje.getFullYear(), hoje.getMonth() - 1, 1)), fim: fimDoMes(hoje.getFullYear(), hoje.getMonth() - 1) };
        case "proximo_mes":
            return { ini: iso(new Date(hoje.getFullYear(), hoje.getMonth() + 1, 1)), fim: fimDoMes(hoje.getFullYear(), hoje.getMonth() + 1) };
        case "ano":
            return { ini: `${hoje.getFullYear()}-01-01`, fim: `${hoje.getFullYear()}-12-31` };
        case "12meses":
            return { ini: iso(new Date(hoje.getFullYear(), hoje.getMonth() - 11, 1)), fim: fimDoMes(hoje.getFullYear(), hoje.getMonth()) };
        case "personalizado":
            if ($("#cp_data_inicial").val() && $("#cp_data_final").val()) return { ini: $("#cp_data_inicial").val(), fim: $("#cp_data_final").val() };
        // falls through
        default:
            return { ini: iso(new Date(hoje.getFullYear(), hoje.getMonth(), 1)), fim: fimDoMes(hoje.getFullYear(), hoje.getMonth()) };
    }
}

function parametros() {
    const { ini, fim } = periodo();
    const p = { data_inicial: ini, data_final: fim };
    if ($("#cp_filial").val()) p.filial = $("#cp_filial").val();
    return p;
}

function guardar() {
    try {
        sessionStorage.setItem(CHAVE, JSON.stringify({
            periodo: $("#cp_periodo").val(), ini: $("#cp_data_inicial").val(), fim: $("#cp_data_final").val(), filial: $("#cp_filial").val(),
        }));
    } catch (e) { /* armazenamento indisponível */ }
}

function lerSalvos() {
    try { return JSON.parse(sessionStorage.getItem(CHAVE) || "null") || {}; } catch (e) { return {}; }
}

function descreverFiltros() {
    return $("#cp_filial").val() ? [`Empresa: ${$("#cp_filial option:selected").text()}`] : [];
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
    $("#cp_kpis").html([
        kpi("fa-file-invoice-dollar", "Valor a pagar", brl(r.a_pagar.valor), variacao(r.a_pagar.variacao) + anterior(r.a_pagar) + linha(`${r.titulos.toLocaleString("pt-BR")} título(s)`)),
        kpi("fa-money-check-alt", "Valor pago", brl(r.pago.valor), variacao(r.pago.variacao) + anterior(r.pago)
            + linha(`${r.percentual_pago === null ? "—" : pct(r.percentual_pago)} do valor · ${r.percentual_em_dia === null ? "—" : pct(r.percentual_em_dia)} em dia`), "#15803d"),
        kpi("fa-calendar-alt", "A vencer", brl(r.a_vencer.valor), variacao(r.a_vencer.variacao) + anterior(r.a_vencer)),
        kpi("fa-hourglass-half", "Provisão", brl(r.provisao.valor), variacao(r.provisao.variacao) + anterior(r.provisao)),
        kpi("fa-exclamation-triangle", "Vencido", brl(r.vencido.valor), variacao(r.vencido.variacao, "ruim") + anterior(r.vencido) + linha(`${r.fornecedores_vencidos} fornecedor(es)`), "#b91c1c"),
        kpi("fa-percentage", "Juros pagos", brl(r.juros.valor), variacao(r.juros.variacao, "ruim") + linha(`descontos obtidos: ${brl(r.descontos.valor)}`), "#ea580c"),
        kpi("fa-stopwatch", "Atraso médio", r.atraso_medio === null ? "—" : `${r.atraso_medio.toLocaleString("pt-BR", { maximumFractionDigits: 1 })} dia(s)`, linha("nos pagos, ponderado pelo valor")),
    ].join(""));
}

function desenharMensal(d) {
    const m = d.mensal;
    grafico("cp_grafico_mensal", {
        type: "bar",
        data: {
            labels: m.map((x) => `${MESES[Number(x.mes.slice(5, 7)) - 1]}/${x.mes.slice(2, 4)}`),
            datasets: [
                { type: "line", label: "Vencido em aberto", data: m.map((x) => x.vencido), borderColor: "#b91c1c", backgroundColor: "#b91c1c", fill: false, lineTension: 0.2, pointRadius: 3 },
                { label: "A pagar", data: m.map((x) => x.a_pagar), backgroundColor: "#3d5170" },
                { label: "Pago", data: m.map((x) => x.pago), backgroundColor: "#15803d" },
            ],
        },
        options: {
            maintainAspectRatio: false,
            legend: { position: "top", align: "start" },
            tooltips: { mode: "index", intersect: false, callbacks: {
                label: (t, dd) => `${dd.datasets[t.datasetIndex].label}: ${brl(t.yLabel)}`,
                // A pagar comparado com o mês anterior (como o "Pagar x Pagar LM")
                footer: (t) => {
                    const i = t[0].index;
                    if (!i || !m[i - 1].a_pagar) return "";
                    const v = ((m[i].a_pagar - m[i - 1].a_pagar) / Math.abs(m[i - 1].a_pagar)) * 100;
                    return `A pagar vs. mês anterior: ${v > 0 ? "+" : ""}${v.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`;
                },
            } },
            scales: { xAxes: [{ ticks: { autoSkip: true, maxRotation: 0, autoSkipPadding: 12 } }], yAxes: [{ ticks: { beginAtZero: true, maxTicksLimit: 7, callback: (v) => brlCurto(v) } }] },
        },
    });
}

// Barras horizontais empilhadas: pago (valor − pendente) + em aberto
function desenharGrupo(id, lista) {
    const vazio = !lista.length;
    const itens = vazio ? [{ nome: "Sem títulos no período", valor: 0, pendente: 0 }] : lista;
    grafico(id, {
        type: "horizontalBar",
        data: {
            labels: itens.map((x) => (x.nome.length > 28 ? x.nome.slice(0, 27) + "…" : x.nome)),
            datasets: [
                { label: "Pago", data: itens.map((x) => Math.max(x.valor - x.pendente, 0)), backgroundColor: "#15803d" },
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
    grafico("cp_grafico_posicao", {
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

function desenharSemanas(d) {
    const s = d.proximas_semanas;
    grafico("cp_grafico_semanas", {
        type: "bar",
        data: { labels: s.map((x) => [diaMes(x.inicio), `a ${diaMes(x.fim)}`]), datasets: [{ data: s.map((x) => x.valor), backgroundColor: "#3d5170" }] },
        options: {
            maintainAspectRatio: false,
            legend: { display: false },
            tooltips: { callbacks: { title: (t) => `${dataBr(s[t[0].index].inicio)} a ${dataBr(s[t[0].index].fim)}`, label: (t) => `${brl(t.yLabel)} · ${s[t.index].titulos} título(s)` } },
            scales: { xAxes: [{ ticks: { maxRotation: 0, autoSkip: false, fontSize: 11 } }], yAxes: [{ ticks: { beginAtZero: true, maxTicksLimit: 6, callback: (v) => brlCurto(v) } }] },
        },
    });
}

function desenharFornecedores(d) {
    const lista = d.fornecedores;
    $("#cp_fornecedores").html(`<table class="table table-sm mb-0 grid-padrao cp-tabela"><thead><tr><th>Fornecedor</th><th class="text-right">Em aberto</th><th class="text-right">Vencido</th><th class="text-right">Títulos</th><th class="text-right">Maior atraso</th><th class="text-right">Próximo vencimento</th></tr></thead>
        <tbody>${lista.map((x) => `<tr><td><div class="grid-titulo">${escapar(x.nome)}</div><div class="grid-subtitulo">${escapar([x.razao && x.razao !== x.nome ? x.razao : "", `cód. ${x.fornecedor}`].filter(Boolean).join(" · "))}</div></td>
            <td class="text-right grid-numero">${moeda(x.valor)}</td>
            <td class="text-right grid-numero ${x.vencido > 0 ? "cp-atraso" : ""}">${x.vencido > 0 ? moeda(x.vencido) : "—"}</td>
            <td class="text-right grid-numero">${x.titulos}</td>
            <td class="text-right grid-numero ${x.maior_atraso > 0 ? "cp-atraso" : ""}">${x.maior_atraso > 0 ? `${x.maior_atraso} dia(s)` : "—"}</td>
            <td class="text-right grid-numero">${x.proximo_vencimento ? dataBr(x.proximo_vencimento) : "—"}</td></tr>`).join("")
            || '<tr><td colspan="6" class="text-muted">Nenhum título em aberto.</td></tr>'}</tbody></table>`);
}

function desenharAviso(d) {
    const avisos = [];
    if (d.sem_empresa) avisos.push("Nenhuma empresa está liberada para você, então não há títulos para mostrar (peça a liberação em Parâmetros > Colaboradores > Liberação de filial).");
    if (d.somente_aprovados) avisos.push("Você vê só os títulos já aprovados para pagamento (para ver os demais, peça a permissão 115.23 - Visualizar pagamento sem aprovação).");
    $("#cp_aviso").toggleClass("d-none", !avisos.length).html(avisos.map(escapar).join("<br>"));
}

// ---------- Carregar ----------

let pedido = 0;
async function carregar() {
    guardar();
    const params = new URLSearchParams(parametros());
    const meu = ++pedido;
    $("#cp_resumo").html('<i class="fas fa-spinner fa-spin mr-1"></i> Calculando…');
    let r;
    try {
        const resposta = await fetch(`${window.api_url}/analise_contas_pagar?${params}`, { headers: window.headers });
        r = { ok: resposta.ok, status: resposta.status, dados: await resposta.json().catch(() => null) };
    } catch (e) {
        r = { ok: false, status: 0, dados: null };
    }
    if (meu !== pedido) return;
    if (!r.ok) {
        const mensagem = (r.dados && r.dados.message) || "";
        $("#cp_resumo").text("");
        if (r.status === 403) {
            $("#cp_painel, #cp_aviso").addClass("d-none");
            $("#cp_sem_acesso").removeClass("d-none").html(mensagem);
        } else if (r.status === 422) {
            Swal.fire({ icon: "warning", title: "Revise o período", text: mensagem });
        } else {
            toastr["error"]("Não foi possível montar a análise do contas a pagar. Tente novamente.");
        }
        return;
    }
    dados = r.dados;
    $("#cp_sem_acesso").addClass("d-none");
    $("#cp_painel").removeClass("d-none");
    desenharAviso(dados);
    desenharKpis(dados);
    desenharMensal(dados);
    desenharGrupo("cp_grafico_planos", dados.planos);
    desenharGrupo("cp_grafico_formas", dados.formas);
    desenharGrupo("cp_grafico_centros", dados.centros);
    desenharGrupo("cp_grafico_tipos", dados.tipos);
    desenharPosicao(dados);
    desenharSemanas(dados);
    desenharFornecedores(dados);
    $("#cp_resumo").text([`Vencimento de ${dataBr(dados.data_inicial)} a ${dataBr(dados.data_final)}`,
        `comparado com ${dataBr(dados.comparado_com.data_inicial)} a ${dataBr(dados.comparado_com.data_final)}`, ...descreverFiltros()].join(" · "));
}

$(async function () {
    const salvos = lerSalvos();
    for (const [id, campo] of [["#cp_periodo", "periodo"], ["#cp_data_inicial", "ini"], ["#cp_data_final", "fim"]]) {
        if (salvos[campo]) $(id).val(salvos[campo]);
    }
    $("#cp_datas").toggleClass("d-none", $("#cp_periodo").val() !== "personalizado");

    // /empresa/ já devolve só as empresas liberadas para o usuário (supervisor vê todas)
    try {
        const empresas = await api_get("/empresa/", { situacao: "A" });
        const lista = Array.isArray(empresas) ? empresas : (empresas && empresas.data) || [];
        $("#cp_filial").append(lista.map((e) => `<option value="${e.codigo}">${e.codigo} - ${escapar(e.nome_fantasia || e.nome_reduz || e.razao_social || "")}</option>`).join(""));
        if (salvos.filial && $(`#cp_filial option[value="${salvos.filial}"]`).length) $("#cp_filial").val(salvos.filial);
    } catch (e) { /* segue com "Todas as minhas" */ }

    $("#cp_periodo").on("change", () => {
        $("#cp_datas").toggleClass("d-none", $("#cp_periodo").val() !== "personalizado");
        if ($("#cp_periodo").val() !== "personalizado") carregar();
    });
    $("#cp_data_inicial, #cp_data_final").on("change", carregar);
    $("#cp_filial").on("change", carregar);
    $("#cp_limpar").on("click", () => {
        $("#cp_periodo").val("mes");
        $("#cp_datas").addClass("d-none");
        $("#cp_filial").val("");
        carregar();
    });
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const params = new URLSearchParams({ ...parametros(), filtros_texto: descreverFiltros().join(" · ") });
        const url = `${base()}/crm/payables/exportar/${$(this).data("formato")}?${params}`;
        if ($(this).data("formato") === "pdf") window.open(url, "_blank");
        else location.href = url;
    });

    carregar();
});

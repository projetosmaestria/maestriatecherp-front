import {
    escapar, brl, brlCurto, rotuloMes, COR, tooltipMarca, eixoX, eixoY, larguraEixo, legendaMarca, grafico, apagarGrafico, consultar,
} from "../../../helpers/tela_inicial.js";

/*
 * Gráficos do Painel do projeto (Chart.js 2.9, grafico() de helpers/tela_inicial.js), sempre do projeto inteiro:
 *  - Evolução: recebido × pago por mês (pela data do pagamento) e, nos meses do vencimento, o a receber × a pagar em
 *    aberto em barras claras, com as linhas do saldo acumulado (realizado) e do saldo previsto. No celular, acima de
 *    12 meses, agrupa por trimestre (as somas vêm prontas da API; aqui só se juntam os meses para caber na tela).
 *  - Previsto × realizado: receita estimada, vendida, faturada e recebida; custo estimado, pago e a pagar.
 *  - Atividades (quando o projeto tem atividades com valores): previsto × realizado de cada atividade.
 * Valor sem permissão vem null da API: a barra não aparece e a dica diz "sem permissão".
 */

const COR_PAGO = "#c07a4f";
const COR_RECEBER_CLARO = "rgba(55, 82, 101, .32)";
const COR_PAGAR_CLARO = "rgba(192, 122, 79, .32)";
const celular = () => window.matchMedia("(max-width: 576px)").matches;
const valorOuNulo = (v) => (v === null || v === undefined ? null : Number(v));

const rotuloPeriodo = (p) => (/^\d{4}-T\d$/.test(p) ? `${p.slice(6)}º tri/${p.slice(2, 4)}` : rotuloMes(p));

/** Junta os meses em trimestres (somas dos movimentos e o último saldo de cada trimestre). */
function porTrimestre(meses) {
    const grupos = new Map();
    meses.forEach((m) => {
        const chave = `${m.periodo.slice(0, 4)}-T${Math.floor((Number(m.periodo.slice(5, 7)) - 1) / 3) + 1}`;
        const g = grupos.get(chave) || { periodo: chave, recebido: null, pago: null, a_receber: null, a_pagar: null, saldo_acumulado: null, saldo_previsto: null };
        ["recebido", "pago", "a_receber", "a_pagar"].forEach((k) => { if (m[k] !== null && m[k] !== undefined) g[k] = (g[k] || 0) + Number(m[k]); });
        g.saldo_acumulado = m.saldo_acumulado; g.saldo_previsto = m.saldo_previsto;
        grupos.set(chave, g);
    });
    return [...grupos.values()];
}

function evolucao(series) {
    const $caixa = $("#pp_caixa_evolucao");
    if (!series || !Array.isArray(series.meses) || !series.meses.length) {
        apagarGrafico("pp_graf_evolucao");
        $caixa.find(".ti-sem-dados").remove();
        $caixa.find("canvas").prop("hidden", true);
        $caixa.append('<p class="ti-sem-dados">Sem títulos nem prazos para montar a evolução do projeto.</p>');
        return;
    }
    $caixa.find(".ti-sem-dados").remove();
    $caixa.find("canvas").prop("hidden", false);
    let meses = series.meses;
    let trimestre = series.agrupamento === "trimestre";
    if (!trimestre && celular() && meses.length > 12) { meses = porTrimestre(meses); trimestre = true; }
    $("#pp_sub_evolucao").text(`· ${trimestre ? "por trimestre" : "por mês"} · recebido × pago pela data do pagamento; em aberto pelo vencimento`);

    const serie = (k) => meses.map((m) => valorOuNulo(m[k]));
    const barra = (label, dados, cor, pilha) => ({ type: "bar", label, data: dados, backgroundColor: cor, borderWidth: 0, stack: pilha, barPercentage: 0.8, categoryPercentage: 0.7 });
    const linha = (label, dados, cor, tracejada) => ({
        type: "line", label, data: dados, borderColor: cor, backgroundColor: "transparent", borderWidth: 2, pointRadius: 2, pointHoverRadius: 4,
        pointBackgroundColor: cor, fill: false, lineTension: 0.2, spanGaps: true, ...(tracejada ? { borderDash: [5, 4] } : {}),
    });
    const datasets = [
        linha("Saldo acumulado", serie("saldo_acumulado"), COR.tooltip, false),
        linha("Saldo previsto", serie("saldo_previsto"), COR.neutro, true),
        barra("Recebido", serie("recebido"), COR.atual, "entrada"),
        barra("A receber (vencimento)", serie("a_receber"), COR_RECEBER_CLARO, "entrada"),
        barra("Pago", serie("pago"), COR_PAGO, "saida"),
        barra("A pagar (vencimento)", serie("a_pagar"), COR_PAGAR_CLARO, "saida"),
    ].filter((d) => d.data.some((v) => v !== null));

    grafico("pp_graf_evolucao", {
        type: "bar",
        data: { labels: meses.map((m) => rotuloPeriodo(m.periodo)), datasets },
        options: {
            responsive: true, maintainAspectRatio: false, animation: { duration: 250 },
            legend: legendaMarca({ position: "bottom", align: "center" }),
            tooltips: tooltipMarca({ mode: "index", intersect: false, displayColors: true, callbacks: { label: (i, d) => `${d.datasets[i.datasetIndex].label}: ${brl(i.yLabel)}` } }),
            scales: {
                xAxes: eixoX({ maxRotation: 0, autoSkip: true, maxTicksLimit: celular() ? 6 : 18 }, { stacked: true }),
                yAxes: eixoY({ callback: (v) => brlCurto(v), maxTicksLimit: 6 }, { stacked: true, ...larguraEixo(celular() ? 66 : 72) }),
            },
        },
    });
}

function previstoRealizado(pr) {
    const r = (pr && pr.receita) || {};
    const c = (pr && pr.custo) || {};
    const itens = [
        ["Receita estimada", r.estimada, COR.anterior], ["Vendida", r.vendida, COR.neutro], ["Faturada", r.faturada, COR.neutro], ["Recebida", r.recebida, COR.atual],
        ["Custo estimado", c.estimado, "rgba(192, 122, 79, .45)"], ["Pago", c.pago, COR_PAGO], ["A pagar", c.a_pagar, COR_PAGAR_CLARO],
    ];
    grafico("pp_graf_previsto", {
        type: "horizontalBar",
        data: {
            labels: itens.map((i) => i[0]),
            datasets: [{ data: itens.map((i) => valorOuNulo(i[1])), backgroundColor: itens.map((i) => i[2]), borderWidth: 0, barPercentage: 0.75, categoryPercentage: 0.85 }],
        },
        options: {
            responsive: true, maintainAspectRatio: false, animation: { duration: 250 }, legend: { display: false },
            tooltips: tooltipMarca({ callbacks: { label: (i) => (itens[i.index][1] === null || itens[i.index][1] === undefined ? "Sem permissão para ver" : brl(i.xLabel)) } }),
            scales: {
                xAxes: eixoY({ callback: (v) => brlCurto(v), maxTicksLimit: 5 }),
                // Folga à esquerda: no celular o Chart.js media o rótulo mais longo ("Receita estimada") um pouco
                // menor que o desenhado (fonte da marca) e cortava a primeira letra
                yAxes: eixoX({ fontSize: 11 }, { afterFit: (escala) => { escala.width += 12; } }),
            },
        },
    });
}

let pedidoAtividades = 0;
async function atividades(dados, consulta) {
    const $card = $("#pp_card_atividades_grafico");
    const meu = ++pedidoAtividades;
    if (!dados.atividades_com_valores || !dados.permissoes || !dados.permissoes.atividades) {
        apagarGrafico("pp_graf_atividades");
        return $card.prop("hidden", true);
    }
    const r = await consultar(`/projeto/${encodeURIComponent(dados.projeto.codigo)}/analise/atividades?limit=50&${consulta}`);
    if (meu !== pedidoAtividades) return;
    const itens = r.ok && r.dados && Array.isArray(r.dados.itens) ? r.dados.itens : [];
    if (!itens.length) { apagarGrafico("pp_graf_atividades"); return $card.prop("hidden", true); }
    $card.prop("hidden", false);
    const nome = (t) => { const s = String(t || ""); return s.length > 22 ? `${s.slice(0, 21)}…` : s; };
    const serie = (f) => itens.map((a) => valorOuNulo(f(a)));
    grafico("pp_graf_atividades", {
        type: "bar",
        data: {
            labels: itens.map((a) => nome(a.descricao)),
            datasets: [
                { label: "Receita prevista", data: serie((a) => a.previsto && a.previsto.receita), backgroundColor: COR.anterior, borderWidth: 0 },
                { label: "Entrada (recebido)", data: serie((a) => a.entrada), backgroundColor: COR.atual, borderWidth: 0 },
                { label: "Custo previsto", data: serie((a) => a.previsto && a.previsto.custo), backgroundColor: "rgba(192, 122, 79, .45)", borderWidth: 0 },
                { label: "Saída (pago)", data: serie((a) => a.saida), backgroundColor: COR_PAGO, borderWidth: 0 },
            ],
        },
        options: {
            responsive: true, maintainAspectRatio: false, animation: { duration: 250 },
            legend: legendaMarca({ position: "bottom", align: "center" }),
            tooltips: tooltipMarca({
                mode: "index", intersect: false, displayColors: true,
                callbacks: {
                    title: (i) => escapar(itens[i[0].index].descricao),
                    label: (i, d) => `${d.datasets[i.datasetIndex].label}: ${i.yLabel === null || Number.isNaN(i.yLabel) ? "sem permissão" : brl(i.yLabel)}`,
                },
            }),
            scales: {
                xAxes: eixoX({ maxRotation: 0, autoSkip: false, fontSize: 10, callback: (v) => (celular() ? String(v).slice(0, 8) : v) }),
                yAxes: eixoY({ callback: (v) => brlCurto(v), maxTicksLimit: 6 }, larguraEixo(celular() ? 66 : 72)),
            },
        },
    });
}

// ---------- Burndown (etapa 6, decisão 7) ----------

/** Linha vertical tracejada no dia de hoje (Chart.js 2.9 sem o plugin de anotações). */
const marcaHoje = (indice) => ({
    afterDatasetsDraw(chart) {
        if (indice < 0) return;
        const x = chart.scales["x-axis-0"].getPixelForValue(null, indice);
        const { top, bottom } = chart.chartArea;
        const ctx = chart.ctx;
        ctx.save();
        ctx.strokeStyle = "#b42318";
        ctx.lineWidth = 1;
        ctx.setLineDash([4, 3]);
        ctx.beginPath(); ctx.moveTo(x, top); ctx.lineTo(x, bottom); ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = "#b42318";
        ctx.font = `500 11px ${'"Poppins", system-ui, sans-serif'}`;
        ctx.textAlign = x > chart.chartArea.right - 40 ? "right" : "left";
        ctx.fillText("hoje", x + (ctx.textAlign === "right" ? -4 : 4), top + 10);
        ctx.restore();
    },
});

let pedidoBurndown = 0;
async function burndown(dados) {
    const $card = $("#pp_card_burndown");
    const $caixa = $("#pp_caixa_burndown");
    const meu = ++pedidoBurndown;
    const r = await consultar(`/projeto/${encodeURIComponent(dados.projeto.codigo)}/analise/burndown`);
    if (meu !== pedidoBurndown) return;
    $caixa.find(".ti-sem-dados").remove();
    if (!r.ok) {
        apagarGrafico("pp_graf_burndown");
        // Sem a permissão: o cartão fica com o cadeado; outro erro (ou rota ainda ausente): o cartão some
        if (r.status !== 403) return $card.prop("hidden", true);
        $card.prop("hidden", false);
        $caixa.find("canvas").prop("hidden", true);
        $caixa.append(`<p class="ti-sem-dados"><i class="fas fa-lock mr-1" aria-hidden="true"></i> Sem permissão para ver o burndown. <button type="button" class="ti-kpi-bloqueado" data-aviso="${escapar(r.mensagem)}">Ver o caminho da permissão</button></p>`);
        return;
    }
    const b = r.dados || {};
    const pontos = Array.isArray(b.pontos) ? b.pontos : [];
    $card.prop("hidden", false);
    const tarefas = b.modo === "tarefas";
    $("#pp_sub_burndown").text(tarefas ? "· tarefas abertas por dia × ritmo ideal (o projeto não tem horas previstas)" : "· horas que faltam (previstas − apontadas) × ritmo ideal");
    if (!pontos.length) {
        apagarGrafico("pp_graf_burndown");
        $caixa.find("canvas").prop("hidden", true);
        $caixa.append('<p class="ti-sem-dados">Sem tarefas com prazo para montar o burndown. Cadastre as tarefas com as datas e as horas previstas.</p>');
        return;
    }
    $caixa.find("canvas").prop("hidden", false);
    // No celular, muitos dias: o gráfico fica mais largo e o cartão rola de lado (decisão 16)
    $caixa.css("min-width", celular() ? `${Math.max(520, pontos.length * 6)}px` : "");
    const unidade = tarefas ? "tarefas abertas" : "h";
    const formato = (v) => (v === null || v === undefined ? "—" : tarefas ? `${Number(v).toLocaleString("pt-BR")} ${Number(v) === 1 ? "tarefa aberta" : unidade}`
        : `${Number(v).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} h`);
    const rotulo = (d) => String(d || "").slice(0, 10).split("-").reverse().slice(0, 2).join("/");
    let indiceHoje = pontos.findIndex((p) => String(p.data).slice(0, 10) === String(b.hoje || "").slice(0, 10));
    if (indiceHoje < 0 && b.hoje) {
        // Pontos agrupados por semana/período: o último ponto antes de hoje (hoje depois do fim: o último ponto)
        const depois = pontos.findIndex((p) => String(p.data).slice(0, 10) > String(b.hoje).slice(0, 10));
        indiceHoje = depois < 0 ? (String(b.hoje) > String(pontos[pontos.length - 1].data) ? pontos.length - 1 : -1) : depois - 1;
    }
    const linha = (label, chave, cor, tracejada) => ({
        type: "line", label, data: pontos.map((p) => valorOuNulo(p[chave])), borderColor: cor, backgroundColor: tracejada ? "transparent" : "rgba(55, 82, 101, .08)",
        borderWidth: 2, pointRadius: 0, pointHitRadius: 6, pointHoverRadius: 4, fill: !tracejada, lineTension: 0, spanGaps: true, ...(tracejada ? { borderDash: [6, 4] } : {}),
    });
    grafico("pp_graf_burndown", {
        type: "line",
        data: {
            labels: pontos.map((p) => rotulo(p.data)),
            datasets: [linha(tarefas ? "Tarefas abertas" : "Horas que faltam", "restante", COR.atual, false), linha("Ideal", "ideal", COR.neutro, true)],
        },
        options: {
            responsive: true, maintainAspectRatio: false, animation: { duration: 250 },
            legend: legendaMarca({ position: "bottom", align: "center" }),
            tooltips: tooltipMarca({
                mode: "index", intersect: false, displayColors: true,
                callbacks: {
                    title: (i) => dataBrCurta(pontos[i[0].index].data),
                    label: (i, d) => `${d.datasets[i.datasetIndex].label}: ${formato(i.yLabel)}`,
                },
            }),
            scales: {
                xAxes: eixoX({ maxRotation: 0, autoSkip: true, maxTicksLimit: celular() ? 8 : 14 }),
                yAxes: eixoY({ callback: (v) => (tarefas ? Number(v).toLocaleString("pt-BR") : `${Number(v).toLocaleString("pt-BR")} h`), maxTicksLimit: 6, precision: 0 }, larguraEixo(celular() ? 52 : 60)),
            },
        },
        plugins: [marcaHoje(indiceHoje)],
    });
    // Rolagem no celular: começa perto de hoje
    const rolagem = document.getElementById("pp_rolagem_burndown");
    if (rolagem && rolagem.scrollWidth > rolagem.clientWidth && indiceHoje > 0) {
        rolagem.scrollLeft = Math.max(0, (indiceHoje / pontos.length) * rolagem.scrollWidth - rolagem.clientWidth / 2);
    }
}
const dataBrCurta = (d) => String(d || "").slice(0, 10).split("-").reverse().join("/");

export function desenharGraficos(dados, consulta) {
    if (typeof Chart === "undefined") return;
    burndown(dados);
    evolucao(dados.series);
    previstoRealizado(dados.previsto_realizado);
    atividades(dados, consulta);
}

import { api_requisicao, avisarErroApi } from "../helpers/api/requisicao.js";
import { api_get } from "../helpers/api/get.js";

/*
 * Tela inicial de Vendas (sales/home) e Dashboard de vendas do CRM e BI (crm/sales_dashboard) — painel "Visão comercial"
 * (GET /painel_vendas):
 * - indicadores com o valor em destaque e a comparação justa: a API já compara com o mesmo período do mês anterior e do
 *   ano anterior; aqui, sem base (zero no período de comparação) ou com o período em andamento há até 3 dias, a
 *   comparação aparece em cinza, sem "▼ 100%" em vermelho;
 * - gráficos (Chart.js 2.9) com a paleta da marca, Poppins, grades suaves e tooltips em R$, configurados em cada
 *   gráfico (o Chart.defaults global das outras telas não é alterado).
 * Os filtros ficam salvos na sessão do navegador (chave abaixo).
 */

const CHAVE = "painel_vendas_filtros";
const base = () => window.base_url || "";
const escapar = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const brl = (v) => "R$ " + Number(v || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const brlCurto = (v) => {
    const n = Number(v || 0);
    if (Math.abs(n) >= 1e6) return "R$ " + (n / 1e6).toLocaleString("pt-BR", { maximumFractionDigits: 1 }) + " mi";
    if (Math.abs(n) >= 1e3) return "R$ " + (n / 1e3).toLocaleString("pt-BR", { maximumFractionDigits: 1 }) + " mil";
    return brl(n);
};
const inteiro = (v) => Number(v || 0).toLocaleString("pt-BR");
const pct = (v) => Number(v || 0).toLocaleString("pt-BR", { maximumFractionDigits: 1 }) + "%";
const p2 = (n) => String(n).padStart(2, "0");
const iso = (d) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
const dataBr = (v) => (v ? v.slice(0, 10).split("-").reverse().join("/") : "");
const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const DIAS = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
const estreito = () => window.matchMedia("(max-width: 576px)").matches;

// Paleta única da marca: azul petróleo (atual), tom claro do mesmo azul (ano anterior) e um neutro (notas)
const COR = {
    atual: "#375265", anterior: "#a9bccd", neutro: "#8fa3b5",
    grade: "rgba(43, 58, 74, .07)", texto: "#5b6b7c", tooltip: "#2b3a4a",
};
const FONTE = '"Poppins", system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';
const DIAS_EM_ANDAMENTO = 3;

let painel = null;
let agrupar = "meses";
let escopo = null;
let baseIndicadores = "tudo";
const graficos = {};

function lerSalvos() {
    try { return JSON.parse(sessionStorage.getItem(CHAVE) || "null") || {}; } catch (e) { return {}; }
}
function guardar() {
    try {
        sessionStorage.setItem(CHAVE, JSON.stringify({
            periodo: $("#pv_periodo").val(), ini: $("#pv_data_inicial").val(), fim: $("#pv_data_final").val(),
            filial: $("#pv_filial").val(), escopo, agrupar, base: baseIndicadores,
        }));
    } catch (e) { /* armazenamento indisponível */ }
}

function periodo() {
    const hoje = new Date();
    const tipo = $("#pv_periodo").val();
    if (tipo === "mes_anterior") {
        return { ini: iso(new Date(hoje.getFullYear(), hoje.getMonth() - 1, 1)), fim: iso(new Date(hoje.getFullYear(), hoje.getMonth(), 0)) };
    }
    if (tipo === "ano") return { ini: `${hoje.getFullYear()}-01-01`, fim: iso(hoje) };
    if (tipo === "personalizado" && $("#pv_data_inicial").val() && $("#pv_data_final").val()) {
        return { ini: $("#pv_data_inicial").val(), fim: $("#pv_data_final").val() };
    }
    return { ini: iso(new Date(hoje.getFullYear(), hoje.getMonth(), 1)), fim: iso(hoje) };
}

// ---------- Indicadores ----------

/** Período em andamento e ainda curto (termina hoje e tem até 3 dias): a comparação em % ainda não diz muito. */
function emAndamento(d) {
    if (d.data_final !== iso(new Date())) return 0;
    const dias = Math.round((new Date(`${d.data_final}T12:00:00`) - new Date(`${d.data_inicial}T12:00:00`)) / 86400000) + 1;
    return dias <= DIAS_EM_ANDAMENTO ? dias : 0;
}

/**
 * Comparações do indicador com o mesmo período do mês anterior e do ano anterior.
 * - valores: variação em %; percentuais: diferença em pontos (p.p.);
 * - sem base (zero ou sem dado no período de comparação; nos percentuais, sem faturamento/orçamento/cliente que os
 *   sustente): cinza "sem base";
 * - período em andamento há até 3 dias: cinza, só com o valor de comparação.
 * Vermelho e verde só quando há base.
 */
function comparacoes(ind, { formato, pontos = false, inverso = false, base: baseInd = null } = {}) {
    if (!ind) return [];
    const andamento = emAndamento(painel);
    const linha = (rotulo, anterior, v, baseAnterior) => {
        const semBase = pontos
            ? (anterior === null || anterior === undefined || (baseAnterior !== null && !Number(baseAnterior)))
            : (v === null || v === undefined);
        if (semBase) return { classe: "vn-neutro", html: `<b>sem base</b> no ${rotulo}` };
        if (andamento) return { classe: "vn-neutro", html: `${rotulo}: ${escapar(formato(anterior))}` };
        const bom = inverso ? v < 0 : v >= 0;
        const valor = Math.abs(v).toLocaleString("pt-BR", { maximumFractionDigits: 1 });
        const seta = v > 0 ? "▲" : v < 0 ? "▼" : "■";
        return {
            classe: v === 0 ? "vn-neutro" : bom ? "vn-sobe" : "vn-desce",
            html: `<b>${seta} ${valor}${pontos ? " p.p." : "%"}</b> vs. ${rotulo}`,
            dica: `${rotulo}: ${formato(anterior)}`,
        };
    };
    const baseMes = baseInd ? baseInd.anterior : null;
    const baseAno = baseInd ? baseInd.ano_anterior : null;
    const linhas = [
        linha("mês anterior", ind.anterior, pontos ? ind.pontos : ind.variacao, baseMes),
        linha("ano anterior", ind.ano_anterior, pontos ? ind.pontos_ano : ind.variacao_ano, baseAno),
    ];
    if (andamento && linhas.some((l) => !l.html.startsWith("<b>sem base"))) {
        linhas.push({ classe: "vn-neutro vn-andamento", html: `<b>mês em andamento</b><span class="vn-andamento-dias"> · ${andamento === 1 ? "1º dia" : `${andamento} dias`}</span>` });
    }
    return linhas;
}

function cartao(icone, titulo, valor, linhas, dica = "") {
    const lista = Array.isArray(linhas) ? linhas : [linhas];
    return `<div class="vn-kpi"${dica ? ` title="${escapar(dica)}"` : ""}>
        <div class="vn-kpi-topo"><i class="fas ${icone} vn-kpi-icone" aria-hidden="true"></i><span class="vn-kpi-titulo">${escapar(titulo)}</span></div>
        <div class="vn-kpi-valor">${valor}</div>
        ${lista.map((l) => `<div class="vn-kpi-var ${l.classe}"${l.dica ? ` title="${escapar(l.dica)}"` : ""}>${l.html}</div>`).join("")}
    </div>`;
}

function desenharIndicadores(d) {
    const i = d.indicadores;
    const semPermissao = (titulo, icone) => `<div class="vn-kpi">
        <div class="vn-kpi-topo"><i class="fas ${icone} vn-kpi-icone" aria-hidden="true"></i><span class="vn-kpi-titulo">${titulo}</span></div>
        <div class="vn-kpi-valor" aria-hidden="true"><i class="fas fa-lock" style="font-size:1rem;color:#8796a5"></i></div>
        <button type="button" class="vn-kpi-bloqueado pv-aviso-financeiro">Sem permissão para ver</button></div>`;
    const produtos = d.base === "produtos";
    const em = (f) => ({ formato: f });
    const html = [
        cartao("fa-dollar-sign", produtos ? "Faturado (só produtos)" : "Faturado", brl(i.faturado.valor),
            comparacoes(i.faturado, em(brl)).concat(i.devolucoes && i.devolucoes.valor ? [{ classe: "vn-neutro",
                html: `líquido de devoluções: <b>${brl(i.devolucoes.valor)}</b>${produtos && i.devolucoes.quantidade ? ` · ${inteiro(i.devolucoes.quantidade)} un. devolvidas` : ` · ${inteiro(i.devolucoes.notas)} nota(s)`}` }] : []),
            (produtos ? "Valor dos itens de produto das notas menos o desconto, sem serviços, frete e impostos" : "Total das notas (produtos, serviços, frete e impostos)")
                + ", menos as devoluções de venda do período"),
        i.lucro ? cartao("fa-chart-line", "Lucro (custo médio)", brl(i.lucro.valor), comparacoes(i.lucro, em(brl))) : semPermissao("Lucro (custo médio)", "fa-chart-line"),
        i.margem ? cartao("fa-percent", "Margem", pct(i.margem.valor), comparacoes(i.margem, { formato: pct, pontos: true, base: i.faturado })) : semPermissao("Margem", "fa-percent"),
        cartao("fa-receipt", "Ticket médio", brl(i.ticket.valor), comparacoes(i.ticket, em(brl))),
        cartao("fa-file-invoice", produtos ? "Notas com produto" : "Notas faturadas", inteiro(i.notas.valor), comparacoes(i.notas, em(inteiro))),
        cartao("fa-exchange-alt", "Conversão orç. → pedido", pct(i.conversao.valor), comparacoes(i.conversao, { formato: pct, pontos: true, base: i.orcamentos }),
            `${inteiro(i.orcamentos.valor)} orçamentos cadastrados no período`),
        cartao("fa-redo", "% Recompra", pct(i.recompra.valor), comparacoes(i.recompra, { formato: pct, pontos: true, base: i.clientes }), "Clientes do período que já tinham comprado antes"),
        cartao("fa-user-plus", "Clientes novos", inteiro(i.novos.valor), comparacoes(i.novos, em(inteiro)), "Primeira nota faturada no período"),
        cartao("fa-user-check", "Clientes recorrentes", inteiro(i.recorrentes.valor), comparacoes(i.recorrentes, em(inteiro))),
        cartao("fa-file-alt", "Orçamentos em aberto", brl(i.orcamentos_abertos.valor),
            { html: `${inteiro(i.orcamentos_abertos.quantidade)} orçamentos`, classe: "vn-neutro" }),
    ];
    $("#pv_kpis").html(html.join(""));
}

// ---------- Gráficos (Chart.js 2.9, configurados só aqui) ----------

/** Opções comuns da prévia: Poppins, grades suaves, tooltip escuro da marca. */
function tooltipMarca(extra = {}) {
    return {
        backgroundColor: COR.tooltip, cornerRadius: 8, xPadding: 10, yPadding: 8, caretSize: 5, displayColors: false,
        titleFontFamily: FONTE, titleFontStyle: "600", bodyFontFamily: FONTE, footerFontFamily: FONTE, footerFontStyle: "400",
        ...extra,
    };
}
// autoSkipPadding: folga entre os rótulos do eixo X; no celular o Chart.js pula meses/dias em vez de encostar um no outro
const eixoX = (ticks = {}) => [{ gridLines: { display: false, drawBorder: false }, ticks: { fontFamily: FONTE, fontColor: COR.texto, fontSize: 11, autoSkipPadding: 12, ...ticks } }];
const eixoY = (ticks = {}) => [{
    gridLines: { color: COR.grade, drawBorder: false, zeroLineColor: COR.grade, borderDash: [3, 3] },
    ticks: { fontFamily: FONTE, fontColor: COR.texto, fontSize: 11, beginAtZero: true, padding: 6, ...ticks },
}];

function grafico(id, config) {
    if (graficos[id]) graficos[id].destroy();
    graficos[id] = new Chart(document.getElementById(id).getContext("2d"), config);
}

/** Faturamento e notas em dois gráficos de barras alinhados (mesmo eixo X, cada um com a sua escala). */
function desenharEvolucao() {
    const serie = agrupar === "anos" ? painel.evolucao.anos : agrupar === "dias" ? painel.evolucao.dias : painel.evolucao.meses;
    const rotulos = agrupar === "meses"
        ? serie.map((m) => `${MESES[Number(m.periodo.slice(5, 7)) - 1]}/${m.periodo.slice(2, 4)}`)
        : agrupar === "anos" ? serie.map((a) => a.periodo) : serie.map((d) => d.dia.slice(8, 10));
    const titulo = (t) => (agrupar === "dias" ? dataBr(serie[t[0].index].dia) : agrupar === "anos" ? `Ano ${serie[t[0].index].periodo}` : t[0].xLabel);
    const opcoes = (formato, rotulo) => ({
        maintainAspectRatio: false,
        legend: { display: false },
        tooltips: tooltipMarca({ callbacks: { title: titulo, label: (t) => `${rotulo}: ${formato(t.yLabel)}` } }),
        scales: {
            xAxes: eixoX({ autoSkip: true, maxRotation: 0 }),
            yAxes: eixoY({ maxTicksLimit: 4, callback: formato === brl ? (v) => brlCurto(v) : (v) => inteiro(v), precision: 0 }),
        },
    });
    grafico("pv_grafico_evolucao", {
        type: "bar",
        data: { labels: rotulos, datasets: [{ label: "Faturado", data: serie.map((s) => s.faturado), backgroundColor: COR.atual, hoverBackgroundColor: COR.tooltip, maxBarThickness: 36 }] },
        options: opcoes(brl, "Faturado"),
    });
    grafico("pv_grafico_evolucao_notas", {
        type: "bar",
        data: { labels: rotulos, datasets: [{ label: "Notas", data: serie.map((s) => s.notas), backgroundColor: COR.neutro, hoverBackgroundColor: COR.atual, maxBarThickness: 36 }] },
        options: opcoes(inteiro, "Notas"),
    });
    $(".pv-agrupar").each(function () { $(this).attr("aria-pressed", $(this).data("agrupar") === agrupar); });
}

function desenharComparativo() {
    const c = painel.comparativo_anual;
    $("#pv_titulo_comparativo").text(`Faturamento ${c.ano} × ${c.anterior}`);
    grafico("pv_grafico_comparativo", {
        type: "bar",
        data: {
            labels: MESES,
            datasets: [
                { label: String(c.anterior), data: c.meses.map((m) => m.faturado_anterior), backgroundColor: COR.anterior, hoverBackgroundColor: COR.neutro, maxBarThickness: 22 },
                { label: String(c.ano), data: c.meses.map((m) => m.faturado), backgroundColor: COR.atual, hoverBackgroundColor: COR.tooltip, maxBarThickness: 22 },
            ],
        },
        options: {
            maintainAspectRatio: false,
            legend: { position: "top", align: "end", labels: { boxWidth: 10, fontFamily: FONTE, fontColor: COR.texto, fontSize: 12, usePointStyle: false } },
            tooltips: tooltipMarca({
                mode: "index", intersect: false, displayColors: true,
                callbacks: {
                    label: (t, d) => `${d.datasets[t.datasetIndex].label}: ${brl(t.yLabel)}`,
                    footer: (t) => {
                        const m = c.meses[t[0].index];
                        return m.faturado_anterior ? [`Variação: ${((m.faturado - m.faturado_anterior) / m.faturado_anterior * 100).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`] : ["Variação: sem base no ano anterior"];
                    },
                },
            }),
            scales: { xAxes: eixoX(), yAxes: eixoY({ maxTicksLimit: 5, callback: (v) => brlCurto(v) }) },
        },
    });
}

function desenharSeteDias() {
    const s = painel.ultimos7;
    const hoje = iso(new Date());
    grafico("pv_grafico_7dias", {
        type: "bar",
        data: {
            // Celular: dia da semana e número em duas linhas, para os 7 rótulos caberem sem se sobrepor
            labels: s.map((d) => { const dt = new Date(`${d.dia}T12:00:00`); const dia = d.dia.slice(8, 10); return estreito() ? [DIAS[dt.getDay()], dia] : `${DIAS[dt.getDay()]} ${dia}`; }),
            // Hoje (dia ainda em andamento) no tom claro
            datasets: [{ label: "Faturado", data: s.map((d) => d.faturado), backgroundColor: s.map((d) => (d.dia === hoje ? COR.anterior : COR.atual)), hoverBackgroundColor: COR.tooltip, maxBarThickness: 40 }],
        },
        options: {
            maintainAspectRatio: false,
            legend: { display: false },
            tooltips: tooltipMarca({
                callbacks: {
                    title: (t) => dataBr(s[t[0].index].dia) + (s[t[0].index].dia === hoje ? " (hoje, em andamento)" : ""),
                    label: (t) => `${brl(t.yLabel)} · ${inteiro(s[t.index].notas)} nota(s)`,
                },
            }),
            scales: { xAxes: eixoX({ maxRotation: 0 }), yAxes: eixoY({ maxTicksLimit: 5, callback: (v) => brlCurto(v) }) },
        },
    });
}

// ---------- Tabelas e pendências ----------

function tabela(dados, coluna) {
    if (!dados.linhas.length) return '<p class="vn-vazio">Nenhum produto vendido no período (notas só de serviço não têm itens).</p>';
    const linhas = dados.linhas.map((l) => `<tr>
        <td>${escapar(l.nome)}</td><td class="vn-num">${brl(l.faturado)}</td>
        <td class="vn-num">${l.notas === null ? "—" : inteiro(l.notas)}</td><td class="vn-num">${l.ticket === null ? "—" : brl(l.ticket)}</td>
        <td class="vn-num">${l.positivacao === null ? "—" : inteiro(l.positivacao)}</td></tr>`).join("");
    const t = dados.total;
    return `<table class="table table-sm vn-tabela">
        <thead><tr><th>${coluna}</th><th class="vn-num">Faturado</th><th class="vn-num">Notas</th><th class="vn-num">Ticket médio</th><th class="vn-num" title="Clientes diferentes que compraram">Positivação</th></tr></thead>
        <tbody>${linhas}</tbody>
        <tfoot><tr><td>Total</td><td class="vn-num">${brl(t.faturado)}</td><td class="vn-num">${inteiro(t.notas)}</td>
        <td class="vn-num">${brl(t.ticket)}</td><td class="vn-num">${inteiro(t.positivacao)}</td></tr></tfoot></table>`;
}

function desenharHoje(h) {
    // [quantidade, título, detalhe, tela, pede atenção (vermelho quando houver)]
    const itens = [
        [h.orcamentos_vencendo, "Orçamentos vencendo", "nos próximos 3 dias", "general/quotes", true],
        [h.pedidos_a_separar, "Pedidos a separar", "aprovados, sem separação completa", "general/pending_separation", false],
        [h.os_em_execucao, "OS em execução", "iniciadas e sem término", "general/work_orders", false],
        [h.aprovados_sem_faturar, "Aprovados sem faturar", "há mais de 7 dias", "general/sales", true],
    ];
    $("#pv_hoje").html(itens.map(([qtd, titulo, detalhe, link, atencao]) => `<a href="${base()}/${link}">
        <span class="vn-hoje-num${!qtd ? " vn-zero" : atencao ? " vn-atencao" : ""}">${inteiro(qtd)}</span>
        <span class="vn-hoje-texto"><strong>${titulo}</strong><small>${detalhe}</small></span></a>`).join(""));
}

function desenharBase() {
    $(".pv-base-btn").each(function () { $(this).attr("aria-pressed", $(this).data("base") === baseIndicadores); });
}

function desenharEscopo() {
    $(".pv-escopo-btn").each(function () { $(this).attr("aria-pressed", $(this).data("escopo") === escopo); });
}

function resumo(d) {
    const nomes = { minhas: "minhas vendas", departamento: "vendas do meu departamento", todos: "vendas de todos os vendedores" };
    const partes = [`${dataBr(d.data_inicial)} a ${dataBr(d.data_final)}`, nomes[d.escopo], d.base === "produtos" ? "só produtos" : "tudo (total das notas)",
        `comparado com ${dataBr(d.comparado_com.data_inicial)} a ${dataBr(d.comparado_com.data_final)} e com ${dataBr(d.comparado_com_ano.data_inicial)} a ${dataBr(d.comparado_com_ano.data_final)}`];
    if (emAndamento(d)) partes.push("período em andamento: comparação em % a partir do 4º dia");
    if (d.sem_departamento) partes.push("sem departamento no seu cadastro: só as suas vendas");
    $("#pv_resumo").text(partes.join(" · "));
}

// ---------- Carregar ----------

let pedido = 0;
async function carregar(atualizar = false) {
    guardar();
    const { ini, fim } = periodo();
    const params = new URLSearchParams({ data_inicial: ini, data_final: fim });
    if ($("#pv_filial").val()) params.set("filial", $("#pv_filial").val());
    if (escopo) params.set("escopo", escopo);
    if (baseIndicadores === "produtos") params.set("base", "produtos");
    if (atualizar) params.set("atualizar", "1");
    const meu = ++pedido;
    $("#pv_resumo").html('<i class="fas fa-spinner fa-spin mr-1"></i> Calculando…');
    $("#pv_atualizar i").addClass("fa-spin");
    const r = await api_requisicao("GET", `/painel_vendas?${params}`);
    if (meu !== pedido) return;
    $("#pv_atualizar i").removeClass("fa-spin");
    if (!r.ok) {
        $("#pv_resumo").text("");
        if (r.status === 403) {
            $("#pv_painel").addClass("d-none");
            $("#pv_sem_acesso").removeClass("d-none").html(r.mensagem);
            return;
        }
        return avisarErroApi(r, "Não foi possível montar o painel");
    }
    painel = r.dados;
    escopo = painel.escopo;
    $("#pv_painel").removeClass("d-none");
    $("#pv_sem_acesso").addClass("d-none");
    desenharEscopo();
    desenharIndicadores(painel);
    desenharBase();
    desenharEvolucao();
    desenharComparativo();
    desenharSeteDias();
    $("#pv_tabela_marcas").html(tabela(painel.marcas, "Marca"));
    $("#pv_tabela_grupos").html(tabela(painel.grupos, "Grupo / subgrupo"));
    desenharHoje(painel.para_hoje);
    resumo(painel);
    guardar();
}

function avisar(html) {
    Swal.fire({ icon: "error", title: "Acesso Negado", html, confirmButtonColor: "#375265", confirmButtonText: "Entendi" });
}

$(async function () {
    const salvos = lerSalvos();
    if (salvos.periodo) $("#pv_periodo").val(salvos.periodo);
    if (salvos.ini) $("#pv_data_inicial").val(salvos.ini);
    if (salvos.fim) $("#pv_data_final").val(salvos.fim);
    if (["dias", "meses", "anos"].includes(salvos.agrupar)) agrupar = salvos.agrupar;
    baseIndicadores = salvos.base === "produtos" ? "produtos" : "tudo";
    desenharBase();
    escopo = salvos.escopo || null;
    desenharEscopo();

    // Período: sem a permissão 394.05, fica no mês atual e o clique mostra o aviso
    const avisoPeriodo = $("#pv_periodo").attr("data-sem-permissao-periodo");
    if (avisoPeriodo) {
        $("#pv_periodo").val("mes").on("mousedown keydown", (e) => { e.preventDefault(); avisar(avisoPeriodo); });
    }
    $("#pv_datas").toggleClass("d-none", $("#pv_periodo").val() !== "personalizado");

    // Empresas (a API confere as liberadas)
    try {
        const empresas = await api_get("/empresa/", { situacao: "A" });
        const lista = Array.isArray(empresas) ? empresas : (empresas && empresas.data) || [];
        $("#pv_filial").append(lista.map((e) => `<option value="${e.codigo}">${e.codigo} - ${escapar(e.nome_fantasia || e.nome_reduz || e.razao_social || "")}</option>`).join(""));
        if (salvos.filial) $("#pv_filial").val(salvos.filial);
    } catch (e) { /* segue com "Todas as minhas" */ }

    // Atualização automática: qualquer filtro recarrega (com espera curta); o botão discreto só força o recálculo
    let espera = null;
    const recarregar = () => { clearTimeout(espera); espera = setTimeout(() => carregar(false), 300); };
    $("#pv_periodo").on("change", () => {
        $("#pv_datas").toggleClass("d-none", $("#pv_periodo").val() !== "personalizado");
        if ($("#pv_periodo").val() !== "personalizado") recarregar();
        else if ($("#pv_data_inicial").val() && $("#pv_data_final").val()) recarregar();
    });
    $("#pv_data_inicial, #pv_data_final, #pv_filial").on("change", recarregar);
    $("#pv_atualizar").on("click", () => carregar(true));
    $(".pv-escopo-btn").on("click", function () {
        const desejado = $(this).data("escopo");
        if (painel && !painel.escopos_permitidos.includes(desejado)) {
            return avisar($(this).attr("data-aviso") || "Você não tem permissão para ver estas vendas.");
        }
        escopo = desejado;
        desenharEscopo();
        recarregar();
    });
    $(".pv-base-btn").on("click", function () {
        baseIndicadores = $(this).data("base");
        desenharBase();
        recarregar();
    });
    $(".pv-agrupar").on("click", function () {
        agrupar = $(this).data("agrupar");
        guardar();
        if (painel) desenharEvolucao();
    });
    $("#pv_kpis").on("click", ".pv-aviso-financeiro", () => avisar(
        "Você não tem permissão para ver lucro e margem no painel de vendas.<br><br><b>Solicite a um supervisor a liberação no caminho:</b><br><small>Cadastros &gt; Colaboradores &gt; Busque o Vendedor &gt; Coluna de Ações &gt; Permissões de Acesso &gt; Aba Venda e Faturamento &gt; Faturamento &gt; Comissões &gt; 394 - Dashboard de Vendas &gt; Marcar Visualizar valores financeiros (394.04)</small>"));

    carregar(false);
});

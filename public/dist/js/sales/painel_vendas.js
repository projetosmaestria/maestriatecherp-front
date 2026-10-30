import { api_requisicao, avisarErroApi } from "../helpers/api/requisicao.js";
import { api_get } from "../helpers/api/get.js";

/*
 * Tela inicial de Vendas — painel "Visão comercial" (GET /painel_vendas).
 * Filtros (período, empresa, escopo) ficam na sessão do navegador; o escopo e o período respeitam as permissões
 * 394 (a API confere de novo). Sem permissão, nada some: o clique mostra o aviso.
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

let painel = null;
let agrupar = "meses";
let escopo = null;
const graficos = {};

function lerSalvos() {
    try { return JSON.parse(sessionStorage.getItem(CHAVE) || "null") || {}; } catch (e) { return {}; }
}
function guardar() {
    try {
        sessionStorage.setItem(CHAVE, JSON.stringify({
            periodo: $("#pv_periodo").val(), ini: $("#pv_data_inicial").val(), fim: $("#pv_data_final").val(),
            filial: $("#pv_filial").val(), escopo, agrupar,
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

function variacao(ind, { pontos = false, inverso = false } = {}) {
    if (!ind) return { texto: "", classe: "pv-neutro" };
    const v = pontos ? ind.pontos : ind.variacao;
    if (v === null || v === undefined) return { texto: "sem base no mês anterior", classe: "pv-neutro" };
    const bom = inverso ? v < 0 : v >= 0;
    const valor = Math.abs(v).toLocaleString("pt-BR", { maximumFractionDigits: 1 });
    return { texto: `${v >= 0 ? "▲" : "▼"} ${valor}${pontos ? " p.p." : "%"} vs. mês ant.`, classe: v === 0 ? "pv-neutro" : bom ? "pv-sobe" : "pv-desce" };
}

function cartao(icone, titulo, valor, v, dica = "") {
    return `<div class="pv-kpi"${dica ? ` title="${escapar(dica)}"` : ""}>
        <div class="pv-kpi-topo"><span class="pv-kpi-icone" aria-hidden="true"><i class="fas ${icone}"></i></span><span class="pv-kpi-titulo">${escapar(titulo)}</span></div>
        <div class="pv-kpi-valor">${valor}</div>
        <div class="pv-kpi-var ${v.classe}">${escapar(v.texto)}</div>
    </div>`;
}

function desenharIndicadores(d) {
    const i = d.indicadores;
    const semPermissao = (titulo, icone) => `<div class="pv-kpi">
        <div class="pv-kpi-topo"><span class="pv-kpi-icone" aria-hidden="true" style="background:#9aa5b4"><i class="fas ${icone}"></i></span><span class="pv-kpi-titulo">${titulo}</span></div>
        <button type="button" class="btn btn-link p-0 pv-aviso-financeiro" style="font-size:.9rem">Sem permissão para ver</button></div>`;
    const html = [
        cartao("fa-dollar-sign", "Faturado", brl(i.faturado.valor), variacao(i.faturado)),
        i.lucro ? cartao("fa-chart-line", "Lucro (custo médio)", brl(i.lucro.valor), variacao(i.lucro)) : semPermissao("Lucro (custo médio)", "fa-chart-line"),
        i.margem ? cartao("fa-percent", "Margem", pct(i.margem.valor), variacao(i.margem, { pontos: true })) : semPermissao("Margem", "fa-percent"),
        cartao("fa-receipt", "Ticket médio", brl(i.ticket.valor), variacao(i.ticket)),
        cartao("fa-file-invoice", "Notas faturadas", inteiro(i.notas.valor), variacao(i.notas)),
        cartao("fa-exchange-alt", "Conversão orç. → pedido", pct(i.conversao.valor), variacao(i.conversao, { pontos: true }),
            `${inteiro(i.orcamentos.valor)} orçamentos cadastrados no período`),
        cartao("fa-redo", "% Recompra", pct(i.recompra.valor), variacao(i.recompra, { pontos: true }), "Clientes do período que já tinham comprado antes"),
        cartao("fa-user-plus", "Clientes novos", inteiro(i.novos.valor), variacao(i.novos), "Primeira nota faturada no período"),
        cartao("fa-user-check", "Clientes recorrentes", inteiro(i.recorrentes.valor), variacao(i.recorrentes)),
        cartao("fa-file-alt", "Orçamentos em aberto", brl(i.orcamentos_abertos.valor),
            { texto: `${inteiro(i.orcamentos_abertos.quantidade)} orçamentos`, classe: "pv-neutro" }),
    ];
    $("#pv_kpis").html(html.join(""));
}

// ---------- Gráficos (Chart.js 2.9) ----------

function grafico(id, config) {
    if (graficos[id]) graficos[id].destroy();
    graficos[id] = new Chart(document.getElementById(id).getContext("2d"), config);
}

function desenharEvolucao() {
    const serie = agrupar === "meses" ? painel.evolucao.meses : painel.evolucao.dias;
    const rotulos = agrupar === "meses"
        ? serie.map((m) => `${MESES[Number(m.periodo.slice(5, 7)) - 1]}/${m.periodo.slice(2, 4)}`)
        : serie.map((d) => d.dia.slice(8, 10));
    grafico("pv_grafico_evolucao", {
        type: "bar",
        data: {
            labels: rotulos,
            datasets: [
                { type: "line", label: "Notas", data: serie.map((s) => s.notas), yAxisID: "notas", borderColor: "#d97706", backgroundColor: "#d97706", fill: false, lineTension: 0.2, pointRadius: 3 },
                { label: "Faturado", data: serie.map((s) => s.faturado), yAxisID: "valor", backgroundColor: "#3d5170" },
            ],
        },
        options: {
            maintainAspectRatio: false,
            legend: { position: "top", align: "start" },
            tooltips: { mode: "index", intersect: false, callbacks: { label: (t, d) => (t.datasetIndex === 1 ? `Faturado: ${brl(t.yLabel)}` : `Notas: ${inteiro(t.yLabel)}`) } },
            scales: {
                yAxes: [
                    { id: "valor", position: "left", ticks: { beginAtZero: true, callback: (v) => brlCurto(v) } },
                    { id: "notas", position: "right", gridLines: { drawOnChartArea: false }, ticks: { beginAtZero: true, precision: 0 } },
                ],
            },
        },
    });
    $(".pv-agrupar").each(function () {
        const ativo = $(this).data("agrupar") === agrupar;
        $(this).attr("aria-pressed", ativo).toggleClass("btn-secondary", ativo).toggleClass("btn-outline-secondary", !ativo);
    });
}

function desenharSeteDias() {
    const s = painel.ultimos7;
    grafico("pv_grafico_7dias", {
        type: "bar",
        data: {
            labels: s.map((d) => { const dt = new Date(`${d.dia}T12:00:00`); return `${DIAS[dt.getDay()]} ${d.dia.slice(8, 10)}`; }),
            datasets: [{ label: "Faturado", data: s.map((d) => d.faturado), backgroundColor: "#16a34a" }],
        },
        options: {
            maintainAspectRatio: false,
            legend: { display: false },
            tooltips: { callbacks: { label: (t) => `${brl(t.yLabel)} · ${inteiro(s[t.index].notas)} nota(s)` } },
            scales: { yAxes: [{ ticks: { beginAtZero: true, callback: (v) => brlCurto(v) } }] },
        },
    });
}

// ---------- Tabelas e pendências ----------

function tabela(dados, coluna) {
    if (!dados.linhas.length) return '<p class="text-muted p-3 mb-0">Nenhum produto vendido no período (notas só de serviço não têm itens).</p>';
    const linhas = dados.linhas.map((l) => `<tr>
        <td class="font-weight-bold">${escapar(l.nome)}</td><td class="text-right grid-numero">${brl(l.faturado)}</td>
        <td class="text-right grid-numero">${l.notas === null ? "—" : inteiro(l.notas)}</td><td class="text-right grid-numero">${l.ticket === null ? "—" : brl(l.ticket)}</td>
        <td class="text-right grid-numero">${l.positivacao === null ? "—" : inteiro(l.positivacao)}</td></tr>`).join("");
    const t = dados.total;
    return `<table class="table table-sm mb-0 pv-tabela">
        <thead><tr><th class="pl-3">${coluna}</th><th class="text-right">Faturado</th><th class="text-right">Notas</th><th class="text-right">Ticket médio</th><th class="text-right" title="Clientes diferentes que compraram">Positivação</th></tr></thead>
        <tbody>${linhas}</tbody>
        <tfoot><tr class="font-weight-bold"><td>Total</td><td class="text-right grid-numero">${brl(t.faturado)}</td><td class="text-right grid-numero">${inteiro(t.notas)}</td>
        <td class="text-right grid-numero">${brl(t.ticket)}</td><td class="text-right grid-numero">${inteiro(t.positivacao)}</td></tr></tfoot></table>`;
}

function desenharHoje(h) {
    const itens = [
        [h.orcamentos_vencendo, "Orçamentos vencendo", "nos próximos 3 dias", "general/quotes", "#b45309"],
        [h.pedidos_a_separar, "Pedidos a separar", "aprovados, sem separação completa", "general/pending_separation", "#3d5170"],
        [h.os_em_execucao, "OS em execução", "iniciadas e sem término", "general/work_orders", "#0e7c8f"],
        [h.aprovados_sem_faturar, "Aprovados sem faturar", "há mais de 7 dias", "general/sales", "#b91c1c"],
    ];
    $("#pv_hoje").html(itens.map(([qtd, titulo, detalhe, link, cor]) => `<a href="${base()}/${link}">
        <span class="pv-num" style="background:${qtd ? cor : "#9aa5b4"}">${inteiro(qtd)}</span>
        <span><span class="d-block font-weight-bold">${titulo}</span><small class="text-muted">${detalhe}</small></span></a>`).join(""));
}

function desenharEscopo() {
    $(".pv-escopo-btn").each(function () {
        const ativo = $(this).data("escopo") === escopo;
        $(this).attr("aria-pressed", ativo).toggleClass("btn-secondary", ativo).toggleClass("btn-outline-secondary", !ativo);
    });
}

function resumo(d) {
    const nomes = { minhas: "minhas vendas", departamento: "vendas do meu departamento", todos: "vendas de todos os vendedores" };
    const partes = [`${dataBr(d.data_inicial)} a ${dataBr(d.data_final)}`, nomes[d.escopo], `comparado com ${dataBr(d.comparado_com.data_inicial)} a ${dataBr(d.comparado_com.data_final)}`];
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
    if (atualizar) params.set("atualizar", "1");
    const meu = ++pedido;
    $("#pv_resumo").html('<i class="fas fa-spinner fa-spin mr-1"></i> Calculando…');
    const r = await api_requisicao("GET", `/painel_vendas?${params}`);
    if (meu !== pedido) return;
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
    desenharEvolucao();
    desenharSeteDias();
    $("#pv_tabela_marcas").html(tabela(painel.marcas, "Marca"));
    $("#pv_tabela_grupos").html(tabela(painel.grupos, "Grupo / subgrupo"));
    desenharHoje(painel.para_hoje);
    resumo(painel);
    guardar();
}

function avisar(html) {
    Swal.fire({ icon: "error", title: "Acesso Negado", html, confirmButtonColor: "#758da6", confirmButtonText: "Entendi" });
}

$(async function () {
    const salvos = lerSalvos();
    if (salvos.periodo) $("#pv_periodo").val(salvos.periodo);
    if (salvos.ini) $("#pv_data_inicial").val(salvos.ini);
    if (salvos.fim) $("#pv_data_final").val(salvos.fim);
    if (salvos.agrupar) agrupar = salvos.agrupar;
    escopo = salvos.escopo || null;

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

    let espera = null;
    const recarregar = () => { clearTimeout(espera); espera = setTimeout(() => carregar(false), 300); };
    $("#pv_periodo").on("change", () => {
        $("#pv_datas").toggleClass("d-none", $("#pv_periodo").val() !== "personalizado");
        if ($("#pv_periodo").val() !== "personalizado") recarregar();
    });
    $("#pv_data_inicial, #pv_data_final, #pv_filial").on("change", recarregar);
    $("#pv_atualizar").on("click", () => carregar(true));
    $(".pv-escopo-btn").on("click", function () {
        const desejado = $(this).data("escopo");
        if (painel && !painel.escopos_permitidos.includes(desejado)) {
            return avisar($(this).attr("data-aviso") || "Você não tem permissão para ver estas vendas.");
        }
        escopo = desejado;
        carregar(false);
    });
    $(".pv-agrupar").on("click", function () {
        agrupar = $(this).data("agrupar");
        guardar();
        if (painel) desenharEvolucao();
    });
    $("#pv_kpis").on("click", ".pv-aviso-financeiro", () => avisar(
        "Você não tem permissão para ver lucro e margem no painel de vendas.<br><br><b>Solicite a um supervisor a liberação no caminho:</b><br><small>Módulo Parâmetros e Configurações &gt; Colaboradores &gt; Busque o Vendedor &gt; Coluna de Ações &gt; Permissões de Acesso &gt; Aba Venda e Faturamento &gt; Faturamento &gt; Comissões &gt; 394 - Dashboard de Vendas &gt; Marcar Visualizar valores financeiros (394.04)</small>"));

    carregar(false);
});

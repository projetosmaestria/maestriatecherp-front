import { api_get } from "../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../helpers/datatable_idioma.js";

/*
 * CRM e BI > Vendas e Faturamento > Serviços (GET /analise_servicos e /analise_servicos/opcoes).
 * Indicadores com o mês e o ano anterior, evolução (faturamento e notas em gráficos alinhados, sem eixo duplo, com a
 * média mensal), faturamento × ano anterior, serviços e grupos (clique filtra), Pareto/curva ABC dos clientes com a
 * posição no ano anterior (clique filtra) e serviços recorrentes. Filtros guardados na sessão do navegador.
 */

const CHAVE = "analise_servicos_filtros";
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
const inteiro = (v) => Number(v || 0).toLocaleString("pt-BR");
const qtd = (v) => Number(v || 0).toLocaleString("pt-BR", { maximumFractionDigits: 2 });
const pct = (v) => Number(v || 0).toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + "%";
const p2 = (n) => String(n).padStart(2, "0");
const iso = (d) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
const dataBr = (v) => (v ? String(v).slice(0, 10).split("-").reverse().join("/") : "");
const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
// Paleta categórica validada (azul, laranja, aqua), cinza neutro para o ano anterior e as cores das classes ABC
// (as mesmas da Segmentação de clientes)
const COR = { atual: "#2a78d6", notas: "#eb6834", media: "#1baf7a", anterior: "#a3acb9", A: "#15803d", B: "#b45309", C: "#64748b", grade: "rgba(0,0,0,.06)", texto: "#4b5563" };
const TOPO_PARETO = 30;

let escopo = null;
let pareto = 80;
let agrupar = "meses";
let cliente = null; // { codigo, nome }
let dados = null;
let tabelaClientes = null;
let tabelaRecorrentes = null;
const graficos = {};

// ---------- Filtros ----------

function periodo() {
    const hoje = new Date();
    switch ($("#sv_periodo").val()) {
        case "mes_anterior":
            return { ini: iso(new Date(hoje.getFullYear(), hoje.getMonth() - 1, 1)), fim: iso(new Date(hoje.getFullYear(), hoje.getMonth(), 0)) };
        case "ano":
            return { ini: `${hoje.getFullYear()}-01-01`, fim: iso(hoje) };
        case "12meses":
            return { ini: iso(new Date(hoje.getFullYear(), hoje.getMonth() - 11, 1)), fim: iso(hoje) };
        case "personalizado":
            if ($("#sv_data_inicial").val() && $("#sv_data_final").val()) return { ini: $("#sv_data_inicial").val(), fim: $("#sv_data_final").val() };
        // falls through
        default:
            return { ini: iso(new Date(hoje.getFullYear(), hoje.getMonth(), 1)), fim: iso(hoje) };
    }
}

function parametros() {
    const { ini, fim } = periodo();
    const p = { data_inicial: ini, data_final: fim, pareto };
    for (const [campo, id] of [["filial", "#sv_filial"], ["vendedor", "#sv_vendedor"], ["grupo", "#sv_grupo"], ["servico", "#sv_servico"]]) {
        if ($(id).val()) p[campo] = $(id).val();
    }
    if (cliente) p.cliente = cliente.codigo;
    if (escopo) p.escopo = escopo;
    return p;
}

function guardar() {
    try {
        sessionStorage.setItem(CHAVE, JSON.stringify({
            periodo: $("#sv_periodo").val(), ini: $("#sv_data_inicial").val(), fim: $("#sv_data_final").val(), filial: $("#sv_filial").val(),
            vendedor: $("#sv_vendedor").val(), grupo: $("#sv_grupo").val(), servico: $("#sv_servico").val(), escopo, pareto, agrupar, cliente,
        }));
    } catch (e) { /* armazenamento indisponível */ }
}

function lerSalvos() {
    try { return JSON.parse(sessionStorage.getItem(CHAVE) || "null") || {}; } catch (e) { return {}; }
}

function descreverFiltros() {
    const partes = [];
    const nomes = { minhas: "Minhas vendas", departamento: "Meu departamento", todos: "Todos os vendedores" };
    if (escopo) partes.push(nomes[escopo]);
    for (const [rotulo, id] of [["Empresa", "#sv_filial"], ["Vendedor", "#sv_vendedor"], ["Grupo", "#sv_grupo"], ["Serviço", "#sv_servico"]]) {
        if ($(id).val()) partes.push(`${rotulo}: ${$(`${id} option:selected`).text()}`);
    }
    if (cliente) partes.push(`Cliente: ${cliente.nome}`);
    return partes;
}

function marcar(seletor, atributo, valor) {
    $(seletor).each(function () {
        const ativo = String($(this).data(atributo)) === String(valor);
        $(this).attr("aria-pressed", ativo).toggleClass("btn-secondary", ativo).toggleClass("btn-outline-secondary", !ativo);
    });
}

function avisar(html) {
    Swal.fire({ icon: "error", title: "Acesso Negado", html, confirmButtonColor: "#758da6", confirmButtonText: "Entendi" });
}

// ---------- Indicadores ----------

/** Linhas "vs. mês anterior" e "vs. ano anterior" (valores em %, percentuais em pontos). */
function comparacoes(ind, { pontos = false } = {}) {
    const linha = (v, rotulo) => {
        if (v === null || v === undefined) return `<div class="kpi-var kpi-neutro">sem base no ${rotulo}</div>`;
        const classe = v === 0 ? "kpi-neutro" : v > 0 ? "kpi-sobe" : "kpi-desce";
        return `<div class="kpi-var ${classe}">${v > 0 ? "▲" : v < 0 ? "▼" : "■"} ${Math.abs(v).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}${pontos ? " p.p." : "%"} vs. ${rotulo}</div>`;
    };
    return linha(pontos ? ind.pontos : ind.variacao, "mês anterior") + linha(pontos ? ind.pontos_ano : ind.variacao_ano, "ano anterior");
}

function kpi(icone, nome, valor, extra = "", dica = "", cor = "") {
    return `<div class="kpi"${dica ? ` title="${escapar(dica)}"` : ""}>
        <div class="kpi-topo"><span class="kpi-icone" aria-hidden="true"${cor ? ` style="background:${cor}"` : ""}><i class="fas ${icone}"></i></span><span class="kpi-titulo">${nome}</span></div>
        <div class="kpi-valor">${valor}</div>${extra}
    </div>`;
}

function kpiSemValor(icone, nome, texto, classe = "") {
    return `<div class="kpi">
        <div class="kpi-topo"><span class="kpi-icone" aria-hidden="true" style="background:#9aa5b4"><i class="fas ${icone}"></i></span><span class="kpi-titulo">${nome}</span></div>
        ${classe ? `<button type="button" class="btn btn-link p-0 ${classe}" style="font-size:.9rem">${texto}</button>` : `<div class="kpi-var kpi-neutro">${texto}</div>`}</div>`;
}

function desenharKpis(d) {
    const i = d.indicadores;
    const lucro = !d.permissoes.financeiro
        ? [kpiSemValor("fa-chart-line", "Lucro (custo do serviço)", "Sem permissão para ver", "sv-aviso-lucro"), kpiSemValor("fa-percent", "Margem", "Sem permissão para ver", "sv-aviso-lucro")]
        : !d.custo_disponivel || !i.lucro
            ? [kpiSemValor("fa-chart-line", "Lucro (custo do serviço)", "Os serviços do período não têm custo lançado")]
            : [kpi("fa-chart-line", "Lucro (custo do serviço)", brl(i.lucro.valor), comparacoes(i.lucro)),
                kpi("fa-percent", "Margem", pct(i.margem.valor), comparacoes(i.margem, { pontos: true }))];
    $("#sv_kpis").html([
        kpi("fa-dollar-sign", "Faturamento de serviços", brl(i.faturado.valor), comparacoes(i.faturado)
            + (i.devolucoes && i.devolucoes.valor ? `<div class="kpi-var kpi-neutro">Líquido de devoluções: ${brl(i.devolucoes.valor)} · ${qtd(i.devolucoes.quantidade)} devolvido(s)</div>` : ""),
            "Valor dos itens de serviço menos o desconto e as devoluções de venda do período"),
        kpi("fa-tools", "Quantidade de serviços", qtd(i.quantidade.valor), comparacoes(i.quantidade), `Soma das quantidades dos itens (${inteiro(i.itens.valor)} lançamentos)`),
        kpi("fa-file-invoice", "Notas com serviço", inteiro(i.notas.valor), comparacoes(i.notas)),
        kpi("fa-receipt", "Ticket médio", brl(i.ticket.valor), comparacoes(i.ticket), "Faturamento de serviços ÷ notas com serviço"),
        kpi("fa-users", "Clientes atendidos", inteiro(i.clientes.valor), comparacoes(i.clientes)),
        kpi("fa-user-plus", "Clientes novos", inteiro(i.novos.valor), comparacoes(i.novos), "Primeira nota com serviço no período"),
        kpi("fa-redo", "Clientes que voltaram", inteiro(i.recorrentes.valor), comparacoes(i.recorrentes) + `<div class="kpi-var kpi-neutro">${pct(i.recompra.valor)} dos clientes</div>`,
            "Clientes do período que já tinham serviço faturado antes"),
        ...lucro,
    ].join(""));
}

// ---------- Gráficos (Chart.js 2) ----------

function grafico(id, config) {
    if (graficos[id]) graficos[id].destroy();
    graficos[id] = new Chart(document.getElementById(id).getContext("2d"), config);
}

// autoSkipPadding: folga entre os rótulos; no celular os meses são pulados em vez de se sobrepor
const eixoX = { gridLines: { display: false }, ticks: { fontColor: COR.texto, autoSkip: true, maxRotation: 0, autoSkipPadding: 12 } };
const eixoY = (formato) => ({ gridLines: { color: COR.grade, drawBorder: false }, ticks: { beginAtZero: true, maxTicksLimit: 4, precision: 0, fontColor: COR.texto, callback: formato } });

function desenharEvolucao(d) {
    const e = d.evolucao;
    const serie = agrupar === "anos" ? e.anos : agrupar === "dias" ? e.dias : e.meses;
    const rotulos = agrupar === "meses" ? serie.map((m) => `${MESES[Number(m.periodo.slice(5, 7)) - 1]}/${m.periodo.slice(2, 4)}`)
        : agrupar === "anos" ? serie.map((a) => a.periodo) : serie.map((x) => x.dia.slice(8, 10));
    const titulo = (t) => (agrupar === "dias" ? dataBr(serie[t[0].index].dia) : agrupar === "anos" ? `Ano ${serie[t[0].index].periodo}` : t[0].xLabel);
    const comMedia = agrupar === "meses";
    $("#sv_rotulo_evolucao").text(comMedia ? `Faturamento realizado × média mensal (${brl(e.media_mensal)})` : "Faturamento");
    const conjuntos = [{ label: "Faturamento", data: serie.map((s) => s.faturado), backgroundColor: COR.atual, maxBarThickness: 36 }];
    if (comMedia) conjuntos.unshift({ type: "line", label: "Média mensal", data: serie.map(() => e.media_mensal), borderColor: COR.media, borderDash: [6, 4], borderWidth: 2, fill: false, pointRadius: 0 });
    grafico("sv_grafico_evolucao", {
        type: "bar",
        data: { labels: rotulos, datasets: conjuntos },
        options: {
            maintainAspectRatio: false,
            legend: { display: comMedia, position: "top", align: "end", labels: { boxWidth: 12 } },
            tooltips: { mode: "index", intersect: false, callbacks: { title: titulo, label: (t, dd) => `${dd.datasets[t.datasetIndex].label}: ${brl(t.yLabel)}` } },
            scales: { xAxes: [eixoX], yAxes: [eixoY((v) => brlCurto(v))] },
        },
    });
    grafico("sv_grafico_evolucao_notas", {
        type: "bar",
        data: { labels: rotulos, datasets: [{ label: "Notas", data: serie.map((s) => s.notas), backgroundColor: COR.notas, maxBarThickness: 36 }] },
        options: {
            maintainAspectRatio: false,
            legend: { display: false },
            tooltips: { callbacks: { title: titulo, label: (t) => `Notas: ${inteiro(t.yLabel)} · quantidade ${qtd(serie[t.index].quantidade)}` } },
            scales: { xAxes: [eixoX], yAxes: [eixoY((v) => inteiro(v))] },
        },
    });
    marcar(".sv-agrupar", "agrupar", agrupar);
}

function desenharComparativo(d) {
    const c = d.comparativo_anual;
    $("#sv_titulo_comparativo").text(`Faturamento ${c.ano} × ${c.anterior}`);
    grafico("sv_grafico_comparativo", {
        type: "bar",
        data: {
            labels: MESES,
            datasets: [
                { label: String(c.anterior), data: c.meses.map((m) => m.faturado_anterior), backgroundColor: COR.anterior, maxBarThickness: 18 },
                { label: String(c.ano), data: c.meses.map((m) => m.faturado), backgroundColor: COR.atual, maxBarThickness: 18 },
            ],
        },
        options: {
            maintainAspectRatio: false,
            legend: { position: "top", align: "start", labels: { boxWidth: 12 } },
            tooltips: {
                mode: "index", intersect: false,
                callbacks: {
                    label: (t, dd) => `${dd.datasets[t.datasetIndex].label}: ${brl(t.yLabel)}`,
                    footer: (t) => {
                        const m = c.meses[t[0].index];
                        return m.faturado_anterior ? [`Variação: ${pct(((m.faturado - m.faturado_anterior) / m.faturado_anterior) * 100)}`] : [];
                    },
                },
            },
            scales: { xAxes: [eixoX], yAxes: [eixoY((v) => brlCurto(v))] },
        },
    });
}

function variacaoTexto(v) {
    if (v === null || v === undefined) return '<span class="text-muted">—</span>';
    const classe = v > 0 ? "text-success" : v < 0 ? "text-danger" : "text-muted";
    return `<span class="${classe}">${v > 0 ? "▲" : v < 0 ? "▼" : "■"} ${Math.abs(v).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%</span>`;
}

function desenharServicos(d) {
    const comLucro = d.permissoes.financeiro && d.custo_disponivel;
    if (!d.servicos.length) {
        $("#sv_servicos").html('<p class="text-muted p-3 mb-0">Nenhum serviço faturado nestes filtros.</p>');
    } else {
        const linhas = d.servicos.map((s) => `<tr class="sv-linha-servico" data-codigo="${s.codigo}" role="button" tabindex="0" title="Filtrar por este serviço">
            <td><div class="grid-titulo">${escapar(s.nome)}</div><div class="grid-subtitulo">${escapar(s.grupo_nome)} · ${pct(s.percentual)} do total</div></td>
            <td class="text-right grid-numero">${brl(s.faturado)}</td>
            <td class="text-right grid-numero" title="Mesmo período do ano anterior: ${brl(s.faturado_ano_anterior)}">${variacaoTexto(s.variacao_ano)}</td>
            <td class="text-right grid-numero">${qtd(s.quantidade)}</td><td class="text-right grid-numero">${inteiro(s.notas)}</td>
            <td class="text-right grid-numero">${inteiro(s.clientes)}</td><td class="text-right grid-numero">${brl(s.ticket)}</td>
            ${comLucro ? `<td class="text-right grid-numero">${s.margem === null ? "—" : pct(s.margem)}</td>` : ""}</tr>`).join("");
        $("#sv_servicos").html(`<table class="table table-sm table-hover mb-0 sv-tabela"><thead><tr><th class="pl-3">Serviço</th><th class="text-right">Faturamento</th>
            <th class="text-right" title="Comparado com o mesmo período do ano anterior">vs. ano ant.</th><th class="text-right">Qtd.</th><th class="text-right">Notas</th>
            <th class="text-right">Clientes</th><th class="text-right">Ticket médio</th>${comLucro ? '<th class="text-right">Margem</th>' : ""}</tr></thead><tbody>${linhas}</tbody></table>`);
    }
    if (!d.grupos.length) {
        $("#sv_grupos").html('<p class="text-muted p-3 mb-0">Nenhum grupo com serviço faturado.</p>');
        return;
    }
    $("#sv_grupos").html(`<table class="table table-sm table-hover mb-0 sv-tabela"><thead><tr><th class="pl-3">Grupo</th><th class="text-right">Faturamento</th><th class="text-right">vs. ano ant.</th></tr></thead>
        <tbody>${d.grupos.map((g) => `<tr class="sv-linha-grupo" data-codigo="${g.codigo}" role="button" tabindex="0" title="Filtrar por este grupo">
            <td><div class="grid-titulo">${escapar(g.nome)}</div><div class="grid-subtitulo">${pct(g.percentual)} do total · ${inteiro(g.servicos)} serviço(s)</div></td>
            <td class="text-right grid-numero">${brl(g.faturado)}</td><td class="text-right grid-numero" title="Ano anterior: ${brl(g.faturado_ano_anterior)}">${variacaoTexto(g.variacao_ano)}</td></tr>`).join("")}</tbody></table>`);
}

function desenharPareto(d) {
    const c = d.clientes;
    $("#sv_destaque").html(`<div class="sv-pareto-num">${inteiro(c.clientes_pareto)}</div>
        <p><strong>${inteiro(c.clientes_pareto)} cliente(s)</strong> de ${inteiro(c.quantidade)} (${pct(c.percentual_clientes_pareto)}) representam <strong>${d.pareto}%</strong>
        do faturamento de serviços, totalizando <strong>${brl(c.faturado_pareto)}</strong> de ${brl(c.total)}.</p>`);
    const topo = c.ranking.slice(0, TOPO_PARETO);
    grafico("sv_grafico_pareto", {
        type: "bar",
        data: {
            labels: topo.map((x) => (x.nome.length > 14 ? x.nome.slice(0, 13) + "…" : x.nome)),
            datasets: ["A", "B", "C"].map((k) => ({
                label: `Classe ${k}`, data: topo.map((x) => (x.classe === k ? x.faturado : null)), backgroundColor: COR[k], maxBarThickness: 26,
            })),
        },
        options: {
            maintainAspectRatio: false,
            legend: { position: "top", align: "start", labels: { boxWidth: 12 } },
            tooltips: {
                filter: (t) => t.yLabel !== null && t.yLabel !== "",
                callbacks: {
                    title: (t) => `${topo[t[0].index].posicao}º ${topo[t[0].index].nome}`,
                    label: (t) => [`Faturamento: ${brl(t.yLabel)} (classe ${topo[t.index].classe})`, `${pct(topo[t.index].acumulado)} acumulado`],
                },
            },
            scales: {
                xAxes: [{ stacked: true, gridLines: { display: false }, ticks: { autoSkip: true, maxRotation: 60, minRotation: 45, fontSize: 10, fontColor: COR.texto } }],
                yAxes: [{ stacked: true, ...eixoY((v) => brlCurto(v)) }],
            },
        },
    });
}

function movimento(c) {
    if (c.movimento === "novo") return '<span class="sv-mov novo" title="Sem serviço no mesmo período do ano anterior">novo</span>';
    const seta = { subiu: "▲", desceu: "▼", manteve: "■" }[c.movimento];
    const nome = { subiu: "Subiu", desceu: "Desceu", manteve: "Manteve" }[c.movimento];
    return `<span class="sv-mov ${c.movimento}" title="${nome}: era ${c.posicao_anterior}º no mesmo período do ano anterior">${seta} ${c.posicao_anterior}º</span>`;
}

function desenharClientes(d) {
    const formatado = (fmt) => (v, tipo) => (tipo === "display" ? fmt(v) : v);
    if (!tabelaClientes) {
        $("#sv_clientes").html('<table id="sv_tabela_clientes" class="table grid-padrao w-100"><thead><tr><th class="text-right">Pos.</th><th>Ano ant.</th><th>Cliente</th><th class="text-right">Faturamento</th><th class="text-right">Ano anterior</th><th class="text-right">Notas</th><th class="text-right">% acumulado</th><th>Classe</th><th>Última</th></tr></thead><tbody></tbody></table>');
        tabelaClientes = $("#sv_tabela_clientes").DataTable({
            responsive: true, autoWidth: false, searching: true, pageLength: 10,
            lengthMenu: [[10, 25, 50, -1], [10, 25, 50, "Todos"]],
            order: [[0, "asc"]],
            language: { ...IDIOMA_DATATABLE, emptyTable: "Nenhum cliente com serviço nestes filtros", zeroRecords: "Nenhum cliente encontrado" },
            sDom: "<'d-flex justify-content-end'f>rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
            columns: [
                { data: "posicao", className: "text-right grid-numero", responsivePriority: 3 },
                { data: "posicao_anterior", responsivePriority: 5, render: (v, tipo, c) => (tipo === "display" ? movimento(c) : v === null ? 99999 : v) },
                { data: "nome", responsivePriority: 1, render: (v, tipo, c) => (tipo === "display"
                    ? `<div class="grid-titulo">${escapar(c.nome)}</div><div class="grid-subtitulo">${escapar([c.razao !== c.nome ? c.razao : "", c.cidade].filter(Boolean).join(" · "))}</div>`
                    : `${c.nome} ${c.razao} ${c.cidade} ${c.cliente}`) },
                { data: "faturado", className: "text-right grid-numero", responsivePriority: 2, render: formatado(moeda) },
                { data: "faturado_anterior", className: "text-right grid-numero", responsivePriority: 7, render: formatado(moeda) },
                { data: "notas", className: "text-right grid-numero", responsivePriority: 8, render: formatado(inteiro) },
                { data: "acumulado", className: "text-right grid-numero", responsivePriority: 6, render: formatado(pct) },
                { data: "classe", responsivePriority: 4, render: formatado((v) => `<span class="sv-classe ${v}">${v}</span>`) },
                { data: "ultima", responsivePriority: 9, render: formatado(dataBr) },
            ],
        });
    }
    tabelaClientes.clear().rows.add(d.clientes.ranking).draw();
    // Os nomes longos só chegam agora: refaz as larguras para a tabela caber no card (sem rolagem lateral)
    tabelaClientes.columns.adjust().responsive.recalc();
}

function desenharRecorrentes(d) {
    const r = d.recorrentes;
    $("#sv_janela").text(`· mesmo serviço e cliente em ${r.janela.minimo} dos ${r.janela.meses} meses de ${dataBr(r.janela.data_inicial)} a ${dataBr(r.janela.data_final)}`);
    $("#sv_kpis_recorrentes").html([
        kpi("fa-file-signature", "Contratos ativos", inteiro(r.ativos), `<div class="kpi-var kpi-neutro">${inteiro(r.contratos)} recorrente(s) na janela</div>`, "Faturados no último ou no penúltimo mês"),
        kpi("fa-users", "Clientes com contrato", inteiro(r.clientes)),
        kpi("fa-sync-alt", "Receita recorrente mensal", brl(r.receita_mensal), "", "Soma das mensalidades dos contratos ativos"),
    ].join(""));
    const lista = r.por_servico.slice(0, 5);
    const resto = r.por_servico.slice(5);
    if (resto.length) lista.push({ nome: `Outros (${resto.length})`, mensalidade: resto.reduce((s, x) => s + x.mensalidade, 0), contratos: resto.reduce((s, x) => s + x.contratos, 0) });
    if (!lista.length) {
        if (graficos.sv_grafico_mensalidade) { graficos.sv_grafico_mensalidade.destroy(); delete graficos.sv_grafico_mensalidade; }
        $("#sv_caixa_mensalidade").css("height", "auto").html('<p class="text-muted mb-0">Nenhum contrato ativo nestes filtros.</p><canvas id="sv_grafico_mensalidade" class="d-none"></canvas>');
    } else {
        if ($("#sv_grafico_mensalidade").hasClass("d-none")) $("#sv_caixa_mensalidade").html('<canvas id="sv_grafico_mensalidade" role="img" aria-label="Receita mensal recorrente por serviço"></canvas>');
        $("#sv_caixa_mensalidade").css("height", `${Math.max(200, lista.length * 42 + 50)}px`);
        grafico("sv_grafico_mensalidade", {
            type: "horizontalBar",
            data: {
                labels: lista.map((x) => (x.nome.length > 30 ? x.nome.slice(0, 29) + "…" : x.nome)),
                datasets: [{ label: "Mensalidade", data: lista.map((x) => x.mensalidade), backgroundColor: COR.atual, maxBarThickness: 24 }],
            },
            options: {
                maintainAspectRatio: false,
                legend: { display: false },
                tooltips: { callbacks: { title: (t) => lista[t[0].index].nome, label: (t) => `${brl(t.xLabel)} por mês · ${inteiro(lista[t.index].contratos)} contrato(s)` } },
                scales: { xAxes: [{ ...eixoY((v) => brlCurto(v)), gridLines: { color: COR.grade, drawBorder: false } }], yAxes: [{ gridLines: { display: false }, ticks: { fontSize: 11, fontColor: COR.texto } }] },
            },
        });
    }
    const formatado = (fmt) => (v, tipo) => (tipo === "display" ? fmt(v) : v);
    if (!tabelaRecorrentes) {
        $("#sv_recorrentes").html('<table id="sv_tabela_recorrentes" class="table grid-padrao w-100"><thead><tr><th>Cliente / serviço</th><th class="text-right">Mensalidade</th><th class="text-right">Meses</th><th>Último</th><th>Situação</th></tr></thead><tbody></tbody></table>');
        tabelaRecorrentes = $("#sv_tabela_recorrentes").DataTable({
            responsive: true, autoWidth: false, searching: false, pageLength: 10, lengthChange: false,
            order: [[1, "desc"]],
            language: { ...IDIOMA_DATATABLE, emptyTable: "Nenhum serviço recorrente nestes filtros" },
            sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'ip>",
            columns: [
                { data: "cliente_nome", responsivePriority: 1, render: (v, tipo, x) => (tipo === "display"
                    ? `<div class="grid-titulo">${escapar(x.cliente_nome)}</div><div class="grid-subtitulo">${escapar(x.servico_nome)}</div>` : v) },
                { data: "mensalidade", className: "text-right grid-numero", responsivePriority: 2, render: formatado(moeda) },
                { data: "meses", className: "text-right grid-numero", responsivePriority: 4, render: formatado((v) => `${v} de ${r.janela.meses}`) },
                { data: "ultima", responsivePriority: 5, render: formatado(dataBr) },
                { data: "ativo", responsivePriority: 3, render: formatado((v) => (v ? '<span class="badge badge-success">Ativo</span>' : '<span class="badge badge-secondary" title="Sem faturamento no último e no penúltimo mês">Parado</span>')) },
            ],
        });
    }
    tabelaRecorrentes.clear().rows.add(r.lista).draw();
    tabelaRecorrentes.columns.adjust().responsive.recalc();
}

function desenharResumo(d) {
    const partes = [`${dataBr(d.data_inicial)} a ${dataBr(d.data_final)}`,
        `comparado com ${dataBr(d.comparado_com.data_inicial)} a ${dataBr(d.comparado_com.data_final)} e com ${dataBr(d.comparado_com_ano.data_inicial)} a ${dataBr(d.comparado_com_ano.data_final)}`,
        ...descreverFiltros().filter((p) => !p.startsWith("Cliente:"))];
    if (d.sem_departamento) partes.push("sem departamento no seu cadastro: só as suas vendas");
    $("#sv_resumo").html(escapar(partes.join(" · ")) + (cliente
        ? `<div class="mt-1"><span class="sv-chip">Cliente: ${escapar(cliente.nome)}<button type="button" class="sv-tirar" title="Ver todos os clientes" aria-label="Ver todos os clientes">&times;</button></span></div>` : ""));
}

// ---------- Carregar ----------

let pedido = 0;
async function carregar() {
    guardar();
    const meu = ++pedido;
    $("#sv_resumo").html('<i class="fas fa-spinner fa-spin mr-1"></i> Calculando…');
    let r;
    try {
        const resposta = await fetch(`${window.api_url}/analise_servicos?${new URLSearchParams(parametros())}`, { headers: window.headers });
        r = { ok: resposta.ok, status: resposta.status, dados: await resposta.json().catch(() => null) };
    } catch (e) {
        r = { ok: false, status: 0, dados: null };
    }
    if (meu !== pedido) return;
    if (!r.ok) {
        const mensagem = (r.dados && r.dados.message) || "";
        $("#sv_resumo").text("");
        if (r.status === 403) {
            $("#sv_painel").addClass("d-none");
            $("#sv_sem_acesso").removeClass("d-none").html(mensagem);
        } else if (r.status === 422) {
            Swal.fire({ icon: "warning", title: "Revise o período", text: mensagem });
        } else {
            toastr["error"]("Não foi possível montar a análise de serviços. Tente novamente.");
        }
        return;
    }
    dados = r.dados;
    escopo = dados.escopo;
    marcar(".sv-escopo", "escopo", escopo);
    $("#sv_painel").removeClass("d-none");
    $("#sv_sem_acesso").addClass("d-none");
    desenharKpis(dados);
    desenharEvolucao(dados);
    desenharComparativo(dados);
    desenharServicos(dados);
    desenharPareto(dados);
    desenharClientes(dados);
    desenharRecorrentes(dados);
    desenharResumo(dados);
}

async function carregarOpcoes() {
    try {
        const resposta = await fetch(`${window.api_url}/analise_servicos/opcoes?${new URLSearchParams(escopo ? { escopo } : {})}`, { headers: window.headers });
        if (!resposta.ok) return;
        const o = await resposta.json();
        const preencher = (id, vazio, lista, rotulo) => {
            const atual = $(id).val();
            $(id).html(`<option value="">${vazio}</option>` + lista.map((x) => `<option value="${x.codigo}">${escapar(rotulo(x))}</option>`).join(""));
            if (atual && $(`${id} option[value="${atual}"]`).length) $(id).val(atual);
        };
        preencher("#sv_vendedor", "Todos do escopo", o.vendedores, (v) => `${v.nome}${v.ativo === "N" ? " (inativo)" : ""}`);
        preencher("#sv_grupo", "Todos", o.grupos, (g) => g.nome || `Grupo ${g.codigo}`);
        preencher("#sv_servico", "Todos", o.servicos, (s) => `${s.nome || `Serviço ${s.codigo}`}${s.ativo === "N" ? " (inativo)" : ""}`);
    } catch (e) { /* segue com "Todos" */ }
}

$(async function () {
    const salvos = lerSalvos();
    for (const [id, campo] of [["#sv_periodo", "periodo"], ["#sv_data_inicial", "ini"], ["#sv_data_final", "fim"]]) {
        if (salvos[campo]) $(id).val(salvos[campo]);
    }
    escopo = salvos.escopo || null;
    pareto = [60, 70, 80, 90].includes(salvos.pareto) ? salvos.pareto : 80;
    agrupar = ["dias", "meses", "anos"].includes(salvos.agrupar) ? salvos.agrupar : "meses";
    cliente = salvos.cliente && salvos.cliente.codigo !== undefined ? salvos.cliente : null;
    marcar(".sv-pareto-btn", "pareto", pareto);
    marcar(".sv-agrupar", "agrupar", agrupar);

    // Período: sem a permissão 394.05, fica no mês atual e o clique mostra o aviso
    const avisoPeriodo = $("#sv_periodo").attr("data-sem-permissao-periodo");
    if (avisoPeriodo) $("#sv_periodo").val("mes").on("mousedown keydown", (e) => { e.preventDefault(); avisar(avisoPeriodo); });
    $("#sv_datas").toggleClass("d-none", $("#sv_periodo").val() !== "personalizado");

    // /empresa/ já devolve só as empresas liberadas para o usuário (a API confere de novo)
    try {
        const empresas = await api_get("/empresa/", { situacao: "A" });
        const lista = Array.isArray(empresas) ? empresas : (empresas && empresas.data) || [];
        $("#sv_filial").append(lista.map((e) => `<option value="${e.codigo}">${e.codigo} - ${escapar(e.nome_fantasia || e.nome_reduz || e.razao_social || "")}</option>`).join(""));
        if (salvos.filial && $(`#sv_filial option[value="${salvos.filial}"]`).length) $("#sv_filial").val(salvos.filial);
    } catch (e) { /* segue com "Todas as minhas" */ }
    await carregarOpcoes();
    for (const [id, campo] of [["#sv_vendedor", "vendedor"], ["#sv_grupo", "grupo"], ["#sv_servico", "servico"]]) {
        if (salvos[campo] && $(`${id} option[value="${salvos[campo]}"]`).length) $(id).val(salvos[campo]);
    }

    $("#sv_periodo").on("change", () => {
        $("#sv_datas").toggleClass("d-none", $("#sv_periodo").val() !== "personalizado");
        if ($("#sv_periodo").val() !== "personalizado") carregar();
    });
    $("#sv_data_inicial, #sv_data_final, #sv_filial, #sv_vendedor, #sv_grupo, #sv_servico").on("change", carregar);
    $(".sv-pareto-btn").on("click", function () { pareto = Number($(this).data("pareto")); marcar(".sv-pareto-btn", "pareto", pareto); carregar(); });
    $(".sv-agrupar").on("click", function () { agrupar = $(this).data("agrupar"); guardar(); if (dados) desenharEvolucao(dados); });
    $(".sv-escopo").on("click", async function () {
        if ($(this).attr("data-aviso")) return avisar($(this).attr("data-aviso"));
        escopo = $(this).data("escopo");
        $("#sv_vendedor").val("");
        await carregarOpcoes();
        carregar();
    });
    const filtrarPor = (id, codigo) => { $(id).val(String(codigo)); carregar(); };
    $("#sv_servicos").on("click keydown", ".sv-linha-servico", function (e) {
        if (e.type === "keydown" && e.key !== "Enter") return;
        filtrarPor("#sv_servico", $(this).data("codigo"));
    });
    $("#sv_grupos").on("click keydown", ".sv-linha-grupo", function (e) {
        if (e.type === "keydown" && e.key !== "Enter") return;
        filtrarPor("#sv_grupo", $(this).data("codigo"));
    });
    $("#sv_clientes").on("click", "#sv_tabela_clientes tbody tr", function (e) {
        if ($(e.target).closest(".dtr-control").length) return;
        const c = tabelaClientes.row(this).data();
        if (c && c.cliente !== undefined) {
            cliente = { codigo: c.cliente, nome: c.nome };
            carregar();
            $("html, body").animate({ scrollTop: 0 }, 300);
        }
    });
    $(document).on("click", ".sv-tirar", () => { cliente = null; carregar(); });
    $("#sv_kpis").on("click", ".sv-aviso-lucro", () => avisar($("#sv_painel").attr("data-aviso-lucro")
        || "Você não tem permissão para ver lucro e margem.<br><br><b>Solicite a um supervisor a liberação da permissão 394.04 (Visualizar valores financeiros).</b>"));
    $("#sv_limpar").on("click", () => {
        if (!avisoPeriodo) $("#sv_periodo").val("mes");
        $("#sv_datas").addClass("d-none");
        $("#sv_filial, #sv_vendedor, #sv_grupo, #sv_servico").val("");
        pareto = 80; cliente = null;
        marcar(".sv-pareto-btn", "pareto", pareto);
        carregar();
    });
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const params = new URLSearchParams({ ...parametros(), filtros_texto: descreverFiltros().join(" · ") });
        const url = `${base()}/crm/services/exportar/${$(this).data("formato")}?${params}`;
        if ($(this).data("formato") === "pdf") window.open(url, "_blank");
        else location.href = url;
    });

    carregar();
});

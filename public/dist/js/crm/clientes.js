import { api_get } from "../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../helpers/datatable_idioma.js";

/*
 * CRM e BI > Vendas e Faturamento > Segmentação de clientes (GET /clientes_vendas).
 * Pareto/curva ABC por cliente, faturamento mensal × média, top 10 produtos e o quadro do cliente escolhido
 * (clique na linha do ranking). Filtros guardados na sessão do navegador; exportação no servidor.
 */

const CHAVE = "segmentacao_clientes_filtros";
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
const pct = (v) => Number(v || 0).toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + "%";
const p2 = (n) => String(n).padStart(2, "0");
const iso = (d) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
const dataBr = (v) => (v ? String(v).slice(0, 10).split("-").reverse().join("/") : "");
const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const COR = { A: "#15803d", B: "#b45309", C: "#64748b" };
const TOPO_PARETO = 30;

let escopo = null;
let pareto = 80;
let classe = "";
let cliente = null; // { codigo, nome }
let dados = null;
let tabela = null;
const graficos = {};

// ---------- Filtros ----------

function periodo() {
    const hoje = new Date();
    switch ($("#sc_periodo").val()) {
        case "mes_anterior":
            return { ini: iso(new Date(hoje.getFullYear(), hoje.getMonth() - 1, 1)), fim: iso(new Date(hoje.getFullYear(), hoje.getMonth(), 0)) };
        case "ano":
            return { ini: `${hoje.getFullYear()}-01-01`, fim: iso(hoje) };
        case "12meses":
            return { ini: iso(new Date(hoje.getFullYear(), hoje.getMonth() - 11, 1)), fim: iso(hoje) };
        case "personalizado":
            if ($("#sc_data_inicial").val() && $("#sc_data_final").val()) return { ini: $("#sc_data_inicial").val(), fim: $("#sc_data_final").val() };
        // falls through
        default:
            return { ini: iso(new Date(hoje.getFullYear(), hoje.getMonth(), 1)), fim: iso(hoje) };
    }
}

function parametros() {
    const { ini, fim } = periodo();
    const p = { data_inicial: ini, data_final: fim, pareto };
    if ($("#sc_filial").val()) p.filial = $("#sc_filial").val();
    if ($("#sc_vendedor").val()) p.vendedor = $("#sc_vendedor").val();
    if (escopo) p.escopo = escopo;
    return p;
}

function guardar() {
    try {
        sessionStorage.setItem(CHAVE, JSON.stringify({
            periodo: $("#sc_periodo").val(), ini: $("#sc_data_inicial").val(), fim: $("#sc_data_final").val(), filial: $("#sc_filial").val(),
            vendedor: $("#sc_vendedor").val(), texto: $("#sc_texto").val(), escopo, pareto, classe, cliente,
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
    if ($("#sc_filial").val()) partes.push(`Empresa: ${$("#sc_filial option:selected").text()}`);
    if ($("#sc_vendedor").val()) partes.push(`Vendedor: ${$("#sc_vendedor option:selected").text()}`);
    if (classe) partes.push(`Classe ${classe}`);
    if ($("#sc_texto").val().trim()) partes.push(`Busca: "${$("#sc_texto").val().trim()}"`);
    return partes;
}

function marcar(seletor, atributo, valor) {
    $(seletor).each(function () {
        const ativo = String($(this).data(atributo)) === String(valor);
        $(this).attr("aria-pressed", ativo).toggleClass("btn-secondary", ativo).toggleClass("btn-outline-secondary", !ativo);
    });
}

// ---------- Desenho ----------

function grafico(id, config) {
    if (graficos[id]) graficos[id].destroy();
    graficos[id] = new Chart(document.getElementById(id).getContext("2d"), config);
}

function desenharDestaque(d) {
    const r = d.resumo;
    $("#sc_destaque").html(`<div class="sc-pareto-num">${pct(r.percentual_clientes_pareto)}</div>
        <p><strong>${inteiro(r.clientes_pareto)} cliente(s)</strong> de ${inteiro(r.clientes)} representam <strong>${d.pareto}%</strong> do seu faturamento,
        totalizando <strong>${brl(r.faturado_pareto)}</strong>.</p>`);
}

function kpi(icone, nome, valor, extra = "", cor = "") {
    return `<div class="kpi">
        <div class="kpi-topo"><span class="kpi-icone" aria-hidden="true"${cor ? ` style="background:${cor}"` : ""}><i class="fas ${icone}"></i></span><span class="kpi-titulo">${nome}</span></div>
        <div class="kpi-valor">${valor}</div>${extra ? `<div class="kpi-var kpi-neutro">${extra}</div>` : ""}
    </div>`;
}

function desenharKpis(d) {
    const r = d.resumo;
    const c = r.classes;
    // Classes ABC sobre o ranking (cliente só com devolução no período fica fora dele, mas soma no faturamento)
    const baseAbc = r.faturado_ranking ?? r.faturado;
    const fatia = (x) => (baseAbc ? pct((x.faturado / baseAbc) * 100) : "0%");
    const dev = r.devolucoes || {};
    $("#sc_kpis").html([
        kpi("fa-dollar-sign", "Faturamento", brl(r.faturado),
            dev.valor ? `<span title="Devoluções de venda do período já descontadas">Líquido de devoluções: ${brl(dev.valor)} · ${inteiro(dev.notas)} nota(s) de devolução</span>` : ""),
        kpi("fa-users", "Clientes que compraram", inteiro(r.clientes), `ticket por cliente ${brl(r.ticket_cliente)}`),
        kpi("fa-star", "Classe A", inteiro(c.A.clientes), `${fatia(c.A)} do faturamento · até ${d.pareto}%`, COR.A),
        kpi("fa-star-half-alt", "Classe B", inteiro(c.B.clientes), `${fatia(c.B)} do faturamento · até ${d.limite_b}%`, COR.B),
        kpi("fa-circle", "Classe C", inteiro(c.C.clientes), `${fatia(c.C)} do faturamento`, COR.C),
    ].join(""));
}

function desenharCliente(d) {
    const c = d.cliente;
    if (!c) { $("#sc_cliente").addClass("d-none").empty(); return; }
    const rk = c.ranking;
    const contato = [c.celular, c.telefone, c.email].filter(Boolean).map(escapar).join(" · ") || "—";
    $("#sc_cliente").removeClass("d-none").html(`<div class="card-body">
        <div class="d-flex flex-wrap justify-content-between align-items-start mb-2" style="gap:.5rem">
            <div><div class="grid-titulo" style="font-size:1.15rem">${escapar(c.nome)} ${rk ? `<span class="sc-classe ${rk.classe} ml-1">${rk.classe}</span>` : ""}</div>
            <div class="grid-subtitulo">${escapar([c.razao !== c.nome ? c.razao : "", c.cidade, `cód. ${c.codigo}`].filter(Boolean).join(" · "))}</div></div>
            <div class="d-flex flex-wrap" style="gap:.4rem">
                <a href="#" id="sc_ver_lucro" class="btn btn-light border btn-sm" ${$("#sc_painel").data("aviso-lucro") ? `data-sem-permissao="${escapar($("#sc_painel").data("aviso-lucro"))}"` : ""}><i class="fas fa-percentage mr-1"></i> Lucratividade deste cliente</a>
                <button type="button" id="sc_tirar_cliente" class="btn btn-light border btn-sm"><i class="fas fa-times mr-1"></i> Ver todos os clientes</button>
            </div>
        </div>
        <dl>
            <div><dt>Posição no período</dt><dd>${rk ? `${inteiro(rk.posicao)}º de ${inteiro(d.resumo.clientes)}` : "Sem compras no período"}</dd></div>
            <div><dt>Faturamento no período</dt><dd>${rk ? brl(rk.faturado) : brl(0)}</dd></div>
            <div><dt>% do total / acumulado</dt><dd>${rk ? `${pct(rk.percentual)} / ${pct(rk.acumulado)}` : "—"}</dd></div>
            <div><dt>Notas · ticket médio</dt><dd>${rk ? `${inteiro(rk.notas)} · ${brl(rk.ticket)}` : "—"}</dd></div>
            ${rk && rk.devolvido ? `<div><dt>Devoluções descontadas</dt><dd>${brl(rk.devolvido)}</dd></div>` : ""}
            <div><dt>Média mensal (12 meses)</dt><dd>${brl(c.media_mensal)}</dd></div>
            <div><dt>Cliente desde</dt><dd>${c.cliente_desde ? dataBr(c.cliente_desde) : "—"}</dd></div>
            <div><dt>Última compra no período</dt><dd>${rk ? dataBr(rk.ultima) : "—"}</dd></div>
            <div><dt>Contato</dt><dd style="font-weight:400">${contato}</dd></div>
        </dl></div>`);
}

function desenharPareto(d) {
    const topo = d.ranking.slice(0, TOPO_PARETO);
    grafico("sc_grafico_pareto", {
        type: "bar",
        data: {
            labels: topo.map((c) => (c.nome.length > 14 ? c.nome.slice(0, 13) + "…" : c.nome)),
            datasets: [
                { type: "line", label: "% acumulado", data: topo.map((c) => c.acumulado), yAxisID: "pct", borderColor: "#d97706", backgroundColor: "#d97706", fill: false, lineTension: 0.15, pointRadius: 2 },
                { label: "Faturamento", data: topo.map((c) => c.faturado), yAxisID: "valor", backgroundColor: topo.map((c) => (cliente && c.cliente === cliente.codigo ? "#2563eb" : COR[c.classe])) },
            ],
        },
        options: {
            maintainAspectRatio: false,
            legend: { position: "top", align: "start" },
            tooltips: {
                mode: "index", intersect: false,
                callbacks: {
                    title: (t) => topo[t[0].index].nome,
                    label: (t) => (t.datasetIndex === 1 ? `Faturamento: ${brl(t.yLabel)} (classe ${topo[t.index].classe})` : `% acumulado: ${pct(t.yLabel)}`),
                },
            },
            scales: {
                xAxes: [{ ticks: { autoSkip: true, maxRotation: 60, minRotation: 45, fontSize: 10 } }],
                yAxes: [
                    { id: "valor", position: "left", ticks: { beginAtZero: true, callback: (v) => brlCurto(v) } },
                    { id: "pct", position: "right", gridLines: { drawOnChartArea: false }, ticks: { min: 0, max: 100, callback: (v) => `${v}%` } },
                ],
            },
        },
    });
}

function desenharProdutos(d) {
    $("#sc_titulo_produtos").text(cliente ? `Produtos mais comprados · ${cliente.nome}` : "Faturamento por produto");
    const p = d.produtos;
    grafico("sc_grafico_produtos", {
        type: "horizontalBar",
        data: {
            labels: p.map((x) => (x.nome.length > 26 ? x.nome.slice(0, 25) + "…" : x.nome)),
            datasets: [{ label: "Faturamento", data: p.map((x) => x.faturado), backgroundColor: "#3d5170" }],
        },
        options: {
            maintainAspectRatio: false,
            legend: { display: false },
            tooltips: { callbacks: { title: (t) => p[t[0].index].nome, label: (t) => `${brl(t.xLabel)} · ${inteiro(p[t.index].quantidade)} un.` } },
            scales: { xAxes: [{ ticks: { beginAtZero: true, callback: (v) => brlCurto(v) } }], yAxes: [{ ticks: { fontSize: 11 } }] },
        },
    });
}

function desenharMensal(d) {
    $("#sc_titulo_mensal").text(cliente ? `Faturamento realizado × média · ${cliente.nome}` : "Faturamento realizado × média do período");
    const m = d.mensal;
    grafico("sc_grafico_mensal", {
        type: "bar",
        data: {
            labels: m.map((x) => `${MESES[Number(x.mes.slice(5, 7)) - 1]}/${x.mes.slice(2, 4)}`),
            datasets: [
                { type: "line", label: `Média: ${brl(d.media_mensal)}`, data: m.map(() => d.media_mensal), borderColor: "#14b8a6", borderDash: [6, 4], borderWidth: 2, fill: false, pointRadius: 0 },
                { label: "Faturamento", data: m.map((x) => x.faturado), backgroundColor: "#3d5170" },
            ],
        },
        options: {
            maintainAspectRatio: false,
            legend: { position: "top", align: "start" },
            tooltips: { mode: "index", intersect: false, callbacks: { label: (t) => (t.datasetIndex === 1 ? `Faturamento: ${brl(t.yLabel)} · ${inteiro(m[t.index].notas)} nota(s)` : `Média: ${brl(t.yLabel)}`) } },
            scales: { yAxes: [{ ticks: { beginAtZero: true, callback: (v) => brlCurto(v) } }] },
        },
    });
}

function linhasRanking() {
    const texto = $("#sc_texto").val().trim().toLowerCase();
    return dados.ranking.filter((c) => (!classe || c.classe === classe)
        && (!texto || `${c.nome} ${c.razao} ${c.cidade} ${c.cliente}`.toLowerCase().includes(texto)));
}

function desenharRanking() {
    const linhas = linhasRanking();
    if (!tabela) {
        // Valores brutos para ordenar; o texto formatado só na exibição
        const formatado = (fmt) => (v, tipo) => (tipo === "display" ? fmt(v) : v);
        $("#sc_grid").html('<table id="sc_tabela" class="table grid-padrao w-100"><thead><tr><th class="text-right">Pos.</th><th>Cliente</th><th class="text-right">Notas</th><th class="text-right">Faturamento</th><th class="text-right">Ticket médio</th><th class="text-right">% do total</th><th class="text-right">% acumulado</th><th>Classe</th><th>Última compra</th></tr></thead><tbody></tbody></table>');
        tabela = $("#sc_tabela").DataTable({
            responsive: true,
            autoWidth: false,
            searching: false,
            pageLength: 25,
            lengthMenu: [[25, 50, 100, -1], [25, 50, 100, "Todos"]],
            order: [[0, "asc"]],
            language: { ...IDIOMA_DATATABLE, emptyTable: "Nenhum cliente com vendas nestes filtros", zeroRecords: "Nenhum cliente encontrado" },
            sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
            columns: [
                { data: "posicao", className: "text-right grid-numero", responsivePriority: 3 },
                { data: "nome", responsivePriority: 1, render: (v, tipo, c) => (tipo === "display"
                    ? `<div class="grid-titulo">${escapar(c.nome)}</div><div class="grid-subtitulo">${escapar([c.razao !== c.nome ? c.razao : "", c.cidade].filter(Boolean).join(" · "))}</div>` : v) },
                { data: "notas", className: "text-right grid-numero", responsivePriority: 6, render: formatado(inteiro) },
                { data: "faturado", className: "text-right grid-numero", responsivePriority: 2, render: formatado(moeda) },
                { data: "ticket", className: "text-right grid-numero", responsivePriority: 8, render: formatado(moeda) },
                { data: "percentual", className: "text-right grid-numero", responsivePriority: 7, render: formatado(pct) },
                { data: "acumulado", className: "text-right grid-numero", responsivePriority: 5,
                    render: formatado((v) => `${pct(v)}<div class="sc-barra" aria-hidden="true"><span style="width:${Math.min(100, v)}%"></span></div>`) },
                { data: "classe", responsivePriority: 4, render: formatado((v) => `<span class="sc-classe ${v}">${v}</span>`) },
                { data: "ultima", responsivePriority: 9, render: formatado(dataBr) },
            ],
            createdRow: (linha, c) => { if (cliente && c.cliente === cliente.codigo) $(linha).addClass("sc-escolhido"); },
        });
    }
    tabela.clear().rows.add(linhas).draw();
}

function desenharResumo(d) {
    const partes = [`${dataBr(d.data_inicial)} a ${dataBr(d.data_final)}`, ...descreverFiltros()];
    if (d.sem_departamento) partes.push("sem departamento no seu cadastro: só as suas vendas");
    $("#sc_resumo").html(escapar(partes.join(" · ")) + (cliente
        ? `<div class="mt-1"><span class="sc-chip">Cliente: ${escapar(cliente.nome)}<button type="button" class="sc-tirar" title="Ver todos os clientes" aria-label="Ver todos os clientes">&times;</button></span></div>` : ""));
}

// ---------- Carregar ----------

let pedido = 0;
async function carregar() {
    guardar();
    const params = new URLSearchParams(parametros());
    if (cliente) params.set("cliente", cliente.codigo);
    const meu = ++pedido;
    $("#sc_resumo").html('<i class="fas fa-spinner fa-spin mr-1"></i> Calculando…');
    let r;
    try {
        const resposta = await fetch(`${window.api_url}/clientes_vendas?${params}`, { headers: window.headers });
        r = { ok: resposta.ok, status: resposta.status, dados: await resposta.json().catch(() => null) };
    } catch (e) {
        r = { ok: false, status: 0, dados: null };
    }
    if (meu !== pedido) return;
    if (!r.ok) {
        const mensagem = (r.dados && r.dados.message) || "";
        $("#sc_resumo").text("");
        if (r.status === 403) {
            $("#sc_painel").addClass("d-none");
            $("#sc_sem_acesso").removeClass("d-none").html(mensagem);
        } else if (r.status === 422) {
            Swal.fire({ icon: "warning", title: "Revise o período", text: mensagem });
        } else {
            toastr["error"]("Não foi possível montar a segmentação de clientes. Tente novamente.");
        }
        return;
    }
    dados = r.dados;
    escopo = dados.escopo;
    marcar(".sc-escopo", "escopo", escopo);
    $("#sc_painel").removeClass("d-none");
    $("#sc_sem_acesso").addClass("d-none");
    desenharDestaque(dados);
    desenharKpis(dados);
    desenharCliente(dados);
    desenharPareto(dados);
    desenharProdutos(dados);
    desenharMensal(dados);
    desenharRanking();
    desenharResumo(dados);
}

function escolherCliente(c) {
    cliente = c;
    carregar();
}

function avisar(html) {
    Swal.fire({ icon: "error", title: "Acesso Negado", html, confirmButtonColor: "#06afa8", confirmButtonText: "Entendi" });
}

async function carregarVendedores() {
    try {
        const resposta = await fetch(`${window.api_url}/clientes_vendas/opcoes?${new URLSearchParams(escopo ? { escopo } : {})}`, { headers: window.headers });
        if (!resposta.ok) return;
        const o = await resposta.json();
        const atual = $("#sc_vendedor").val();
        $("#sc_vendedor").html('<option value="">Todos do escopo</option>' + o.vendedores.map((v) => `<option value="${v.codigo}">${escapar(v.nome)}${v.ativo === "N" ? " (inativo)" : ""}</option>`).join(""));
        if (atual && $(`#sc_vendedor option[value="${atual}"]`).length) $("#sc_vendedor").val(atual);
    } catch (e) { /* segue com "Todos do escopo" */ }
}

$(async function () {
    const salvos = lerSalvos();
    for (const [id, campo] of [["#sc_periodo", "periodo"], ["#sc_data_inicial", "ini"], ["#sc_data_final", "fim"], ["#sc_texto", "texto"]]) {
        if (salvos[campo]) $(id).val(salvos[campo]);
    }
    escopo = salvos.escopo || null;
    pareto = [60, 70, 80, 90].includes(salvos.pareto) ? salvos.pareto : 80;
    classe = ["A", "B", "C"].includes(salvos.classe) ? salvos.classe : "";
    cliente = salvos.cliente && salvos.cliente.codigo !== undefined ? salvos.cliente : null;
    marcar(".sc-pareto-btn", "pareto", pareto);
    marcar(".sc-classe-btn", "classe", classe);

    const avisoPeriodo = $("#sc_periodo").attr("data-sem-permissao-periodo");
    if (avisoPeriodo) $("#sc_periodo").val("mes").on("mousedown keydown", (e) => { e.preventDefault(); avisar(avisoPeriodo); });
    $("#sc_datas").toggleClass("d-none", $("#sc_periodo").val() !== "personalizado");

    try {
        const empresas = await api_get("/empresa/", { situacao: "A" });
        const lista = Array.isArray(empresas) ? empresas : (empresas && empresas.data) || [];
        $("#sc_filial").append(lista.map((e) => `<option value="${e.codigo}">${e.codigo} - ${escapar(e.nome_fantasia || e.nome_reduz || e.razao_social || "")}</option>`).join(""));
        if (salvos.filial) $("#sc_filial").val(salvos.filial);
    } catch (e) { /* segue com "Todas as minhas" */ }
    await carregarVendedores();
    if (salvos.vendedor && $(`#sc_vendedor option[value="${salvos.vendedor}"]`).length) $("#sc_vendedor").val(salvos.vendedor);

    let espera = null;
    $("#sc_periodo").on("change", () => {
        $("#sc_datas").toggleClass("d-none", $("#sc_periodo").val() !== "personalizado");
        if ($("#sc_periodo").val() !== "personalizado") carregar();
    });
    $("#sc_data_inicial, #sc_data_final, #sc_filial, #sc_vendedor").on("change", carregar);
    $(".sc-pareto-btn").on("click", function () { pareto = Number($(this).data("pareto")); marcar(".sc-pareto-btn", "pareto", pareto); carregar(); });
    $(".sc-classe-btn").on("click", function () {
        classe = String($(this).data("classe") || "");
        marcar(".sc-classe-btn", "classe", classe);
        guardar();
        if (dados) { desenharRanking(); desenharResumo(dados); }
    });
    $("#sc_texto").on("input", () => { clearTimeout(espera); espera = setTimeout(() => { guardar(); if (dados) { desenharRanking(); desenharResumo(dados); } }, 300); });
    $(".sc-escopo").on("click", async function () {
        if ($(this).attr("data-aviso")) return avisar($(this).attr("data-aviso"));
        escopo = $(this).data("escopo");
        $("#sc_vendedor").val("");
        await carregarVendedores();
        carregar();
    });
    $("#sc_grid").on("click", "#sc_tabela tbody tr", function (e) {
        if ($(e.target).closest(".dtr-control").length) return;
        const c = tabela.row(this).data();
        if (c && c.cliente !== undefined) {
            escolherCliente({ codigo: c.cliente, nome: c.nome });
            $("html, body").animate({ scrollTop: $("#sc_cliente").offset().top - 70 }, 300);
        }
    });
    $(document).on("click", "#sc_tirar_cliente, .sc-tirar", () => escolherCliente(null));
    $(document).on("click", "#sc_ver_lucro", function (e) {
        e.preventDefault();
        if ($(this).attr("data-sem-permissao")) return;
        // Abre a Lucratividade de pedidos já filtrada por este cliente e pelo mesmo período/escopo, por notas
        const p = parametros();
        try {
            sessionStorage.setItem("lucratividade_vendas_filtros", JSON.stringify({
                periodo: "personalizado", ini: p.data_inicial, fim: p.data_final, filial: p.filial || "", vendedor: p.vendedor || "",
                escopo, visao: "notas", detalhe: { cliente: { valor: cliente.codigo, rotulo: `Cliente: ${cliente.nome}` } },
            }));
        } catch (erro) { /* abre sem o filtro */ }
        location.href = `${base()}/crm/profitability`;
    });
    $("#sc_limpar").on("click", () => {
        if (!avisoPeriodo) $("#sc_periodo").val("mes");
        $("#sc_datas").addClass("d-none");
        $("#sc_filial, #sc_vendedor, #sc_texto").val("");
        pareto = 80; classe = ""; cliente = null;
        marcar(".sc-pareto-btn", "pareto", pareto);
        marcar(".sc-classe-btn", "classe", classe);
        carregar();
    });
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const params = new URLSearchParams({ ...parametros(), classe, texto: $("#sc_texto").val().trim(), filtros_texto: descreverFiltros().join(" · ") });
        const url = `${base()}/crm/customers/exportar/${$(this).data("formato")}?${params}`;
        if ($(this).data("formato") === "pdf") window.open(url, "_blank");
        else location.href = url;
    });

    carregar();
});

import { api_get } from "../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../helpers/datatable_idioma.js";

/*
 * CRM e BI > Compras e Estoque > Pedidos de compra (GET /analise_pedidos_compra).
 * Indicadores com a comparação com o mês anterior, compras por mês, valor por forma de pagamento, fornecedor,
 * comprador e situação (clique filtra), produtos mais comprados e a lista de pedidos (clique abre o pedido).
 */

const CHAVE = "analise_pedidos_compra_filtros";
const PADRAO = ["AI", "AP", "FP", "FI", "BM"];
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
const qtd = (v) => Number(v || 0).toLocaleString("pt-BR", { maximumFractionDigits: 2 });
const inteiro = (v) => Number(v || 0).toLocaleString("pt-BR");
const p2 = (n) => String(n).padStart(2, "0");
const iso = (d) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
const dataBr = (v) => (v ? String(v).slice(0, 10).split("-").reverse().join("/") : "");
const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const COR_SITUACAO = { EA: "#64748b", AI: "#2563eb", AP: "#0e7490", FP: "#b45309", FI: "#15803d", BM: "#3d5170", RE: "#b91c1c", CA: "#9aa5b4" };

let situacoes = [...PADRAO];
let medida = "valor";
let fornecedor = null; // { id, nome } (filtro vindo do clique no gráfico)
let dados = null;
let tabela = null;
const graficos = {};

// ---------- Filtros ----------

function periodo() {
    const hoje = new Date();
    switch ($("#pc_periodo").val()) {
        case "mes_anterior":
            return { ini: iso(new Date(hoje.getFullYear(), hoje.getMonth() - 1, 1)), fim: iso(new Date(hoje.getFullYear(), hoje.getMonth(), 0)) };
        case "ano":
            return { ini: `${hoje.getFullYear()}-01-01`, fim: iso(hoje) };
        case "12meses":
            return { ini: iso(new Date(hoje.getFullYear(), hoje.getMonth() - 11, 1)), fim: iso(hoje) };
        case "personalizado":
            if ($("#pc_data_inicial").val() && $("#pc_data_final").val()) return { ini: $("#pc_data_inicial").val(), fim: $("#pc_data_final").val() };
        // falls through
        default:
            return { ini: iso(new Date(hoje.getFullYear(), hoje.getMonth(), 1)), fim: iso(hoje) };
    }
}

function parametros() {
    const { ini, fim } = periodo();
    const p = { data_inicial: ini, data_final: fim, situacoes: situacoes.join(",") };
    for (const [campo, id] of [["filial", "#pc_filial"], ["comprador", "#pc_comprador"], ["forma", "#pc_forma"]]) {
        if ($(id).val() !== "" && $(id).val() !== null) p[campo] = $(id).val();
    }
    if (fornecedor) p.fornecedor = fornecedor.id;
    return p;
}

function guardar() {
    try {
        sessionStorage.setItem(CHAVE, JSON.stringify({
            periodo: $("#pc_periodo").val(), ini: $("#pc_data_inicial").val(), fim: $("#pc_data_final").val(), filial: $("#pc_filial").val(),
            comprador: $("#pc_comprador").val(), forma: $("#pc_forma").val(), situacoes, medida, fornecedor,
        }));
    } catch (e) { /* armazenamento indisponível */ }
}

function lerSalvos() {
    try { return JSON.parse(sessionStorage.getItem(CHAVE) || "null") || {}; } catch (e) { return {}; }
}

function descreverFiltros() {
    const partes = [];
    for (const [rotulo, id] of [["Empresa", "#pc_filial"], ["Comprador", "#pc_comprador"], ["Forma de pagamento", "#pc_forma"]]) {
        if ($(id).val() !== "" && $(id).val() !== null) partes.push(`${rotulo}: ${$(`${id} option:selected`).text()}`);
    }
    if (fornecedor) partes.push(`Fornecedor: ${fornecedor.nome}`);
    return partes;
}

function marcarSituacoes() {
    $(".pc-situacao").each(function () {
        const ativo = situacoes.includes($(this).data("situacao"));
        $(this).attr("aria-pressed", ativo).toggleClass("btn-secondary", ativo).toggleClass("btn-outline-secondary", !ativo);
    });
}

function marcarMedida() {
    $(".pc-medida").each(function () {
        const ativo = $(this).data("medida") === medida;
        $(this).attr("aria-pressed", ativo).toggleClass("btn-secondary", ativo).toggleClass("btn-outline-secondary", !ativo);
    });
}

// ---------- Desenho ----------

function grafico(id, config) {
    if (graficos[id]) graficos[id].destroy();
    graficos[id] = new Chart(document.getElementById(id).getContext("2d"), config);
}

function variacao(v) {
    if (v === null || v === undefined) return '<span class="kpi-neutro">sem base no mês anterior</span>';
    const classe = v > 0 ? "kpi-sobe" : v < 0 ? "kpi-desce" : "kpi-neutro";
    return `<span class="${classe}">${v > 0 ? "▲" : v < 0 ? "▼" : "■"} ${Math.abs(v).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}% vs. mês anterior</span>`;
}

function kpi(icone, nome, valor, extra = "") {
    return `<div class="kpi">
        <div class="kpi-topo"><span class="kpi-icone" aria-hidden="true"><i class="fas ${icone}"></i></span><span class="kpi-titulo">${nome}</span></div>
        <div class="kpi-valor">${valor}</div>${extra ? `<div class="kpi-var">${extra}</div>` : ""}
    </div>`;
}

function desenharKpis(d) {
    const r = d.resumo;
    $("#pc_kpis").html([
        kpi("fa-dollar-sign", "Total dos pedidos", brl(r.valor.valor), variacao(r.valor.variacao)),
        kpi("fa-file-invoice", "Pedidos", inteiro(r.pedidos.valor), variacao(r.pedidos.variacao)),
        kpi("fa-cubes", "Quantidade de produtos", qtd(r.quantidade.valor), variacao(r.quantidade.variacao)),
        kpi("fa-receipt", "Valor médio por pedido", brl(r.ticket)),
        kpi("fa-truck-loading", "Fornecedores", inteiro(r.fornecedores)),
    ].join(""));
}

function desenharMensal(d) {
    const m = d.mensal;
    grafico("pc_grafico_mensal", {
        type: "bar",
        data: {
            labels: m.map((x) => `${MESES[Number(x.mes.slice(5, 7)) - 1]}/${x.mes.slice(2, 4)}`),
            datasets: [
                { type: "line", label: "Pedidos", data: m.map((x) => x.pedidos), yAxisID: "pedidos", borderColor: "#14b8a6", backgroundColor: "#14b8a6", fill: false, lineTension: 0.2, pointRadius: 3 },
                { label: "Valor", data: m.map((x) => x.valor), yAxisID: "valor", backgroundColor: "#3d5170" },
            ],
        },
        options: {
            maintainAspectRatio: false,
            legend: { position: "top", align: "start" },
            tooltips: { mode: "index", intersect: false, callbacks: { label: (t) => (t.datasetIndex === 1 ? `Valor: ${brl(t.yLabel)}` : `Pedidos: ${inteiro(t.yLabel)}`) } },
            scales: {
                yAxes: [
                    { id: "valor", position: "left", ticks: { beginAtZero: true, maxTicksLimit: 7, callback: (v) => brlCurto(v) } },
                    { id: "pedidos", position: "right", gridLines: { drawOnChartArea: false }, ticks: { beginAtZero: true, precision: 0 } },
                ],
            },
        },
    });
}

function desenharGrupos(d) {
    const porValor = medida === "valor";
    $(".pc-sub-medida").text(porValor ? "· valor" : "· quantidade de pedidos");
    const acoes = {
        formas: (x) => { garantirOpcao("#pc_forma", x.id, x.nome); $("#pc_forma").val(String(x.id)); carregar(); },
        fornecedores: (x) => { fornecedor = { id: x.id, nome: x.nome }; carregar(); },
        compradores: (x) => { garantirOpcao("#pc_comprador", x.id, x.nome); $("#pc_comprador").val(String(x.id)); carregar(); },
        situacoes_valor: (x) => { situacoes = [x.id]; marcarSituacoes(); carregar(); },
    };
    for (const campo of Object.keys(acoes)) {
        const lista = [...d[campo]].sort((a, b) => (porValor ? b.valor - a.valor : b.pedidos - a.pedidos)).slice(0, 12);
        grafico(`pc_grafico_${campo}`, {
            type: "horizontalBar",
            data: {
                labels: lista.map((x) => (x.nome.length > 28 ? x.nome.slice(0, 27) + "…" : x.nome)),
                datasets: [{ data: lista.map((x) => (porValor ? x.valor : x.pedidos)), backgroundColor: lista.map((x) => (campo === "situacoes_valor" ? COR_SITUACAO[x.id] || "#3d5170" : "#3d5170")) }],
            },
            options: {
                maintainAspectRatio: false,
                legend: { display: false },
                tooltips: { callbacks: { title: (t) => lista[t[0].index].nome, label: (t) => [`Valor: ${brl(lista[t.index].valor)}`, `${inteiro(lista[t.index].pedidos)} pedido(s)`] } },
                scales: { xAxes: [{ ticks: { beginAtZero: true, maxTicksLimit: 6, precision: 0, callback: (v) => (porValor ? brlCurto(v) : inteiro(v)) } }], yAxes: [{ ticks: { fontSize: 11 } }] },
                onClick: (e, el) => { if (el[0]) acoes[campo](lista[el[0]._index]); },
            },
        });
    }
}

function garantirOpcao(id, valor, nome) {
    if (!$(`${id} option[value="${valor}"]`).length) $(id).append(`<option value="${valor}">${escapar(nome)}</option>`);
}

function preencherOpcoes(d) {
    for (const [id, lista, campo] of [["#pc_comprador", d.compradores, "comprador"], ["#pc_forma", d.formas, "forma"]]) {
        const atual = $(id).val();
        if (atual) {
            // com um escolhido, a resposta só traz ele: mantém a lista e acerta o nome (vindo da sessão)
            const achado = lista.find((x) => String(x.id) === String(atual));
            if (achado) $(`${id} option[value="${atual}"]`).text(achado.nome);
            continue;
        }
        $(id).html(`<option value="">${campo === "forma" ? "Todas" : "Todos"}</option>` + [...lista].sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"))
            .map((x) => `<option value="${x.id}">${escapar(x.nome)}</option>`).join(""));
    }
}

function desenharProdutos(d) {
    $("#pc_produtos").html(`<table class="table table-sm mb-0 grid-padrao"><thead><tr><th>Produto</th><th class="text-right">Quantidade</th>
        <th class="text-right">Pedidos</th><th class="text-right">Preço médio</th><th class="text-right">Valor</th></tr></thead>
        <tbody>${d.produtos.map((p) => `<tr><td><div class="grid-titulo">${escapar(p.nome)}</div><div class="grid-subtitulo">${p.id}</div></td>
            <td class="text-right grid-numero">${qtd(p.quantidade)}</td><td class="text-right grid-numero">${inteiro(p.pedidos)}</td>
            <td class="text-right grid-numero">${p.quantidade ? moeda(p.valor / p.quantidade) : "—"}</td><td class="text-right grid-numero">${moeda(p.valor)}</td></tr>`).join("")
            || '<tr><td colspan="5" class="text-muted">Nenhum produto nos pedidos deste período.</td></tr>'}</tbody></table>`);
}

function desenharPedidos(d) {
    const formatado = (fmt) => (v, tipo) => (tipo === "display" ? fmt(v) : v);
    if (!tabela) {
        $("#pc_grid").html('<table id="pc_tabela" class="table grid-padrao w-100"><thead><tr><th class="text-right">Pedido</th><th>Data</th><th>Fornecedor</th><th>Comprador</th><th>Forma de pagamento</th><th>Recebimento</th><th class="text-right">Qtd.</th><th class="text-right">Valor</th><th>Situação</th></tr></thead><tbody></tbody></table>');
        tabela = $("#pc_tabela").DataTable({
            responsive: true,
            autoWidth: false,
            pageLength: 25,
            lengthMenu: [[25, 50, 100, -1], [25, 50, 100, "Todos"]],
            order: [[1, "desc"]],
            language: { ...IDIOMA_DATATABLE, emptyTable: "Nenhum pedido de compra nestes filtros", zeroRecords: "Nenhum pedido encontrado" },
            sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
            columns: [
                { data: "codigo", className: "text-right grid-numero", responsivePriority: 2 },
                { data: "data", responsivePriority: 3, render: formatado(dataBr) },
                { data: "fornecedor", className: "pc-largo", responsivePriority: 1, render: (v, tipo) => (tipo === "display" ? `<div class="grid-titulo">${escapar(v)}</div>` : v) },
                { data: "comprador", responsivePriority: 7, render: (v, tipo) => (tipo === "display" ? escapar(v) : v) },
                { data: "forma", responsivePriority: 8, render: (v, tipo) => (tipo === "display" ? escapar(v) : v) },
                { data: "recebimento", responsivePriority: 9, render: formatado((v) => dataBr(v) || "—") },
                { data: "quantidade", className: "text-right grid-numero", responsivePriority: 6, render: formatado(qtd) },
                { data: "valor", className: "text-right grid-numero", responsivePriority: 4, render: formatado(moeda) },
                { data: "situacao_nome", responsivePriority: 5, render: (v, tipo, p) => (tipo === "display" ? `<span class="badge" style="background:${COR_SITUACAO[p.situacao] || "#64748b"};color:#fff">${escapar(v)}</span>` : v) },
            ],
        });
        $("#pc_texto").on("input", () => tabela.search($("#pc_texto").val()).draw());
    }
    tabela.clear().rows.add(d.pedidos).draw();
}

function desenharResumo(d) {
    const nomes = d.situacoes_nomes;
    const partes = [`${dataBr(d.data_inicial)} a ${dataBr(d.data_final)}`, `comparado com ${dataBr(d.comparado_com.data_inicial)} a ${dataBr(d.comparado_com.data_final)}`,
        `Situações: ${d.situacoes.map((s) => nomes[s] || s).join(", ")}`, ...descreverFiltros().filter((f) => !f.startsWith("Fornecedor"))];
    if (d.limitado) partes.push(`lista com os ${inteiro(d.pedidos.length)} pedidos mais recentes de ${inteiro(d.total_pedidos)}`);
    const chip = fornecedor ? `<div class="mt-1"><span class="pc-chip">Fornecedor: ${escapar(fornecedor.nome)}<button type="button" class="pc-tirar-fornecedor" title="Remover este filtro" aria-label="Remover filtro de fornecedor">&times;</button></span></div>` : "";
    $("#pc_resumo").html(escapar(partes.join(" · ")) + chip);
}

// ---------- Carregar ----------

let pedido = 0;
async function carregar() {
    guardar();
    const params = new URLSearchParams(parametros());
    const meu = ++pedido;
    $("#pc_resumo").html('<i class="fas fa-spinner fa-spin mr-1"></i> Calculando…');
    let r;
    try {
        const resposta = await fetch(`${window.api_url}/analise_pedidos_compra?${params}`, { headers: window.headers });
        r = { ok: resposta.ok, status: resposta.status, dados: await resposta.json().catch(() => null) };
    } catch (e) {
        r = { ok: false, status: 0, dados: null };
    }
    if (meu !== pedido) return;
    if (!r.ok) {
        const mensagem = (r.dados && r.dados.message) || "";
        $("#pc_resumo").text("");
        if (r.status === 403) {
            $("#pc_painel").addClass("d-none");
            $("#pc_sem_acesso").removeClass("d-none").html(mensagem);
        } else if (r.status === 422) {
            Swal.fire({ icon: "warning", title: "Revise o período", text: mensagem });
        } else {
            toastr["error"]("Não foi possível montar a análise de pedidos de compra. Tente novamente.");
        }
        return;
    }
    dados = r.dados;
    $("#pc_sem_acesso").addClass("d-none");
    $("#pc_painel").removeClass("d-none");
    preencherOpcoes(dados);
    desenharTudo();
}

function desenharTudo() {
    marcarSituacoes();
    marcarMedida();
    desenharKpis(dados);
    desenharMensal(dados);
    desenharGrupos(dados);
    desenharProdutos(dados);
    desenharPedidos(dados);
    desenharResumo(dados);
}

$(async function () {
    const salvos = lerSalvos();
    for (const [id, campo] of [["#pc_periodo", "periodo"], ["#pc_data_inicial", "ini"], ["#pc_data_final", "fim"]]) {
        if (salvos[campo]) $(id).val(salvos[campo]);
    }
    if (Array.isArray(salvos.situacoes) && salvos.situacoes.length) situacoes = salvos.situacoes;
    medida = salvos.medida === "pedidos" ? "pedidos" : "valor";
    fornecedor = salvos.fornecedor && salvos.fornecedor.id !== undefined ? salvos.fornecedor : null;
    for (const [id, campo] of [["#pc_comprador", "comprador"], ["#pc_forma", "forma"]]) {
        if (salvos[campo]) { $(id).append(`<option value="${escapar(salvos[campo])}">…</option>`).val(salvos[campo]); }
    }
    $("#pc_datas").toggleClass("d-none", $("#pc_periodo").val() !== "personalizado");

    try {
        const empresas = await api_get("/empresa/", { situacao: "A" });
        const lista = Array.isArray(empresas) ? empresas : (empresas && empresas.data) || [];
        $("#pc_filial").append(lista.map((e) => `<option value="${e.codigo}">${e.codigo} - ${escapar(e.nome_fantasia || e.nome_reduz || e.razao_social || "")}</option>`).join(""));
        if (salvos.filial) $("#pc_filial").val(salvos.filial);
    } catch (e) { /* segue com "Todas as minhas" */ }

    $("#pc_periodo").on("change", () => {
        $("#pc_datas").toggleClass("d-none", $("#pc_periodo").val() !== "personalizado");
        if ($("#pc_periodo").val() !== "personalizado") carregar();
    });
    $("#pc_data_inicial, #pc_data_final, #pc_filial").on("change", carregar);
    $("#pc_comprador, #pc_forma").on("change", carregar);
    $(".pc-situacao").on("click", function () {
        const s = $(this).data("situacao");
        situacoes = situacoes.includes(s) ? situacoes.filter((x) => x !== s) : [...situacoes, s];
        if (!situacoes.length) situacoes = [s];
        marcarSituacoes();
        carregar();
    });
    $(".pc-medida").on("click", function () { medida = $(this).data("medida"); guardar(); if (dados) { marcarMedida(); desenharGrupos(dados); } });
    $(document).on("click", ".pc-tirar-fornecedor", () => { fornecedor = null; carregar(); });
    $("#pc_grid").on("click", "#pc_tabela tbody tr", function (e) {
        if ($(e.target).closest(".dtr-control").length) return;
        const p = tabela.row(this).data();
        if (p && p.codigo) window.open(`${base()}/purchase/purchase_orders/view/${p.codigo}`, "_blank");
    });
    $("#pc_limpar").on("click", () => {
        $("#pc_periodo").val("mes");
        $("#pc_datas").addClass("d-none");
        $("#pc_filial").val("");
        $("#pc_comprador, #pc_forma").html("");
        situacoes = [...PADRAO];
        fornecedor = null;
        carregar();
    });
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        if ($(this).attr("data-sem-permissao")) return;
        const params = new URLSearchParams({ ...parametros(), filtros_texto: descreverFiltros().join(" · ") });
        const url = `${base()}/crm/purchase_orders/exportar/${$(this).data("formato")}?${params}`;
        if ($(this).data("formato") === "pdf") window.open(url, "_blank");
        else location.href = url;
    });

    carregar();
});

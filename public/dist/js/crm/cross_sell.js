import { api_get } from "../helpers/api/get.js";

/*
 * CRM e BI > Vendas e Faturamento > Cross-sell (GET /cross_sell_vendas).
 * Para o grupo, marca ou produto analisado: vendas com ele, o que vai junto (por grupo ou marca e por produto) com a
 * força da associação, gráfico de cesta (frequência × força), frase de destaque e, clicando num item, a análise dele.
 */

const CHAVE = "cross_sell_filtros";
const base = () => window.base_url || "";
const escapar = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const moeda = (v) => Number(v || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const brl = (v) => "R$ " + moeda(v);
const inteiro = (v) => Number(v || 0).toLocaleString("pt-BR");
const pct = (v) => Number(v || 0).toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + "%";
const vezes = (v) => (v === null || v === undefined ? "—" : Number(v).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + "×");
const p2 = (n) => String(n).padStart(2, "0");
const iso = (d) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
const dataBr = (v) => (v ? String(v).slice(0, 10).split("-").reverse().join("/") : "");
const NOME_TIPO = { grupo: "grupo", marca: "marca", produto: "produto" };
const ANALISADO = { grupo: "Grupo analisado", marca: "Marca analisada", produto: "Produto analisado" };
const MIN_NOTAS_FORTE = 3; // associação "mais forte" do destaque só com algumas vendas juntas

let escopo = null;
let tipo = "grupo";
let dimensao = "grupo";
let item = null;
let dados = null;
const graficos = {};

// ---------- Filtros ----------

function periodo() {
    const hoje = new Date();
    switch ($("#cs_periodo").val()) {
        case "mes_anterior":
            return { ini: iso(new Date(hoje.getFullYear(), hoje.getMonth() - 1, 1)), fim: iso(new Date(hoje.getFullYear(), hoje.getMonth(), 0)) };
        case "ano":
            return { ini: `${hoje.getFullYear()}-01-01`, fim: iso(hoje) };
        case "12meses":
            return { ini: iso(new Date(hoje.getFullYear(), hoje.getMonth() - 11, 1)), fim: iso(hoje) };
        case "personalizado":
            if ($("#cs_data_inicial").val() && $("#cs_data_final").val()) return { ini: $("#cs_data_inicial").val(), fim: $("#cs_data_final").val() };
        // falls through
        default:
            return { ini: iso(new Date(hoje.getFullYear(), hoje.getMonth(), 1)), fim: iso(hoje) };
    }
}

function parametros() {
    const { ini, fim } = periodo();
    const p = { data_inicial: ini, data_final: fim, tipo, dimensao };
    if ($("#cs_filial").val()) p.filial = $("#cs_filial").val();
    if ($("#cs_vendedor").val()) p.vendedor = $("#cs_vendedor").val();
    if (escopo) p.escopo = escopo;
    if (item !== null) p.item = item;
    return p;
}

function guardar() {
    try {
        sessionStorage.setItem(CHAVE, JSON.stringify({
            periodo: $("#cs_periodo").val(), ini: $("#cs_data_inicial").val(), fim: $("#cs_data_final").val(), filial: $("#cs_filial").val(),
            vendedor: $("#cs_vendedor").val(), escopo, tipo, dimensao, item,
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
    if ($("#cs_filial").val()) partes.push(`Empresa: ${$("#cs_filial option:selected").text()}`);
    if ($("#cs_vendedor").val()) partes.push(`Vendedor: ${$("#cs_vendedor option:selected").text()}`);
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

function classeForca(lift) {
    if (lift === null || lift === undefined) return "fraca";
    return lift >= 1.5 ? "forte" : lift >= 1 ? "normal" : "fraca";
}

function kpi(icone, nome, valor, extra = "") {
    return `<div class="kpi">
        <div class="kpi-topo"><span class="kpi-icone" aria-hidden="true"><i class="fas ${icone}"></i></span><span class="kpi-titulo">${nome}</span></div>
        <div class="kpi-valor" style="white-space:normal">${valor}</div>${extra ? `<div class="kpi-var kpi-neutro">${extra}</div>` : ""}
    </div>`;
}

function desenharKpis(d) {
    const i = d.item;
    $("#cs_kpis").html([
        kpi("fa-search", ANALISADO[d.tipo], `<span style="font-size:1.05rem">${escapar(i.nome)}</span>`),
        kpi("fa-shopping-basket", "Vendas com o item", inteiro(i.notas), `${pct(i.percentual_vendas)} de ${inteiro(d.total_notas)} vendas`),
        kpi("fa-dollar-sign", "Faturamento dessas vendas", brl(i.faturado)),
        kpi("fa-receipt", "Ticket médio", brl(i.ticket)),
        kpi("fa-cubes", "Produtos por venda", Number(i.produtos_por_venda).toLocaleString("pt-BR", { maximumFractionDigits: 1 }), "média de produtos diferentes"),
    ].join(""));
}

function desenharDestaque(d) {
    const i = d.item;
    const a = d.associados;
    const rotulo = d.dimensao === "marca" ? "A marca" : "O grupo";
    if (!a.length) {
        $("#cs_destaque").html(`<p>Nas <strong>${inteiro(i.notas)}</strong> vendas com <strong>${escapar(i.nome)}</strong>, nenhum outro produto foi vendido junto no período.</p>`);
        return;
    }
    const top = a[0];
    const fortes = a.filter((x) => x.notas >= MIN_NOTAS_FORTE && x.lift !== null).sort((x, y) => y.lift - x.lift);
    const forte = fortes[0];
    let html = `<p>${rotulo} <strong>${escapar(top.nome)}</strong> foi o que mais teve venda casada com <strong>${escapar(i.nome)}</strong>, presente em
        <strong>${inteiro(top.notas)}</strong> de <strong>${inteiro(i.notas)}</strong> vendas com o item — <strong>${pct(top.percentual)}</strong> de vendas casadas.</p>`;
    if (forte && forte.lift >= 1.5) {
        html += `<p>A associação mais forte é com <strong>${escapar(forte.nome)}</strong>: aparece junto ${vezes(forte.lift)} mais do que nas vendas em geral
            (${pct(forte.percentual)} das vendas com o item, contra ${pct(forte.presenca_geral)} de todas as vendas).</p>`;
    }
    if (d.produtos.length) {
        html += `<p>Produto mais comprado junto: <strong>${escapar(d.produtos[0].nome)}</strong> (${pct(d.produtos[0].percentual)} das vendas com o item).</p>`;
    }
    $("#cs_destaque").html(html);
}

function desenharCesta(d) {
    const a = d.associados.filter((x) => x.lift !== null).slice(0, 30);
    const maior = Math.max(1, ...a.map((x) => x.notas));
    const maxLift = Math.max(2, ...a.map((x) => x.lift)) * 1.1;
    const cor = (x) => (x.lift >= 1.5 ? "rgba(21,128,61,.6)" : x.lift >= 1 ? "rgba(61,81,112,.6)" : "rgba(148,163,184,.6)");
    grafico("cs_grafico_cesta", {
        type: "bubble",
        data: {
            datasets: [
                { label: d.dimensao === "marca" ? "Marcas" : "Grupos", data: a.map((x) => ({ x: x.percentual, y: x.lift, r: 5 + Math.sqrt(x.notas / maior) * 22 })),
                    backgroundColor: a.map(cor), borderColor: a.map((x) => cor(x).replace(".6)", "1)")) },
                { type: "line", label: "Normal (força 1)", data: [{ x: 0, y: 1 }, { x: 100, y: 1 }], borderColor: "#d97706", borderDash: [6, 4], borderWidth: 2, fill: false, pointRadius: 0 },
            ],
        },
        options: {
            maintainAspectRatio: false,
            legend: { position: "top", align: "start" },
            tooltips: {
                filter: (t) => t.datasetIndex === 0,
                callbacks: {
                    title: (t) => a[t[0].index].nome,
                    label: (t) => {
                        const x = a[t.index];
                        return [`Junto em ${inteiro(x.notas)} vendas (${pct(x.percentual)})`, `Em todas as vendas: ${pct(x.presenca_geral)}`, `Força: ${vezes(x.lift)}`];
                    },
                },
            },
            scales: {
                xAxes: [{ type: "linear", scaleLabel: { display: true, labelString: "% das vendas com o item em que aparece" }, ticks: { min: 0, max: 100, callback: (v) => `${v}%` } }],
                yAxes: [{ scaleLabel: { display: true, labelString: "Força da associação" }, ticks: { min: 0, max: Math.ceil(maxLift), callback: (v) => `${v}×` } }],
            },
            onClick: (e, el) => { const p = el.find((x) => x._datasetIndex === 0); if (p) analisar(d.dimensao, a[p._index].id); },
        },
    });
}

function barras(id, lista, rotulo, aoClicar) {
    grafico(id, {
        type: "horizontalBar",
        data: {
            labels: lista.map((x) => (x.nome.length > 28 ? x.nome.slice(0, 27) + "…" : x.nome)),
            datasets: [{ label: rotulo, data: lista.map((x) => x.notas), backgroundColor: lista.map((x) => (x.lift !== undefined && x.lift >= 1.5 ? "#15803d" : "#3d5170")) }],
        },
        options: {
            maintainAspectRatio: false,
            legend: { display: false },
            tooltips: { callbacks: { title: (t) => lista[t[0].index].nome, label: (t) => `${inteiro(t.xLabel)} vendas juntas (${pct(lista[t.index].percentual)})` } },
            scales: { xAxes: [{ ticks: { beginAtZero: true, precision: 0 } }], yAxes: [{ ticks: { fontSize: 11 } }] },
            onClick: (e, el) => { if (el[0]) aoClicar(lista[el[0]._index]); },
        },
    });
}

function desenharTabela(d) {
    const rotulo = d.dimensao === "marca" ? "Marca" : "Grupo";
    $("#cs_titulo_tabela").text(`O que vai junto, por ${d.dimensao}`);
    $("#cs_tabela").html(`<table class="table table-sm mb-0 grid-padrao" id="cs_tabela_lista">
        <thead><tr><th>${rotulo}</th><th class="text-right">Vendas juntas</th><th class="text-right">% das vendas com o item</th>
        <th class="text-right cs-col-geral" title="Em quantas de todas as vendas do período ele aparece">% em todas as vendas</th><th class="text-right">Força</th></tr></thead>
        <tbody>${d.associados.map((a) => `<tr data-id="${a.id}"><td><div class="grid-titulo">${escapar(a.nome)}</div></td>
            <td class="text-right grid-numero">${inteiro(a.notas)}</td><td class="text-right grid-numero">${pct(a.percentual)}</td>
            <td class="text-right grid-numero cs-col-geral">${pct(a.presenca_geral)}</td>
            <td class="text-right text-nowrap"><span class="cs-forca ${classeForca(a.lift)}">${vezes(a.lift)}</span></td></tr>`).join("")
            || '<tr><td colspan="5" class="text-muted">Nada foi vendido junto com este item no período.</td></tr>'}</tbody></table>`);
}

function preencherItens(d) {
    const $s = $("#cs_item");
    const atual = d.item ? String(d.item.id) : "";
    $s.html(d.itens.map((o) => `<option value="${o.id}">${escapar(o.nome)} · ${inteiro(o.notas)} venda(s)</option>`).join(""));
    if (d.item && !d.itens.some((o) => String(o.id) === atual)) $s.prepend(`<option value="${atual}">${escapar(d.item.nome)}</option>`);
    $s.val(atual).trigger("change.select2");
    $("#cs_item_rotulo").text(ANALISADO[d.tipo]);
}

// ---------- Carregar ----------

let pedido = 0;
async function carregar() {
    guardar();
    const params = new URLSearchParams(parametros());
    const meu = ++pedido;
    $("#cs_resumo").html('<i class="fas fa-spinner fa-spin mr-1"></i> Calculando…');
    let r;
    try {
        const resposta = await fetch(`${window.api_url}/cross_sell_vendas?${params}`, { headers: window.headers });
        r = { ok: resposta.ok, status: resposta.status, dados: await resposta.json().catch(() => null) };
    } catch (e) {
        r = { ok: false, status: 0, dados: null };
    }
    if (meu !== pedido) return;
    if (!r.ok) {
        const mensagem = (r.dados && r.dados.message) || "";
        $("#cs_resumo").text("");
        if (r.status === 403) {
            $("#cs_painel").addClass("d-none");
            $("#cs_sem_acesso").removeClass("d-none").html(mensagem);
        } else if (r.status === 422) {
            Swal.fire({ icon: "warning", title: "Revise o período", text: mensagem });
        } else {
            toastr["error"]("Não foi possível montar a análise de cross-sell. Tente novamente.");
        }
        return;
    }
    dados = r.dados;
    escopo = dados.escopo;
    marcar(".cs-escopo", "escopo", escopo);
    marcar(".cs-tipo", "tipo", dados.tipo);
    marcar(".cs-dimensao", "dimensao", dados.dimensao);
    $("#cs_sem_acesso").addClass("d-none");
    preencherItens(dados);
    const partes = [`${dataBr(dados.data_inicial)} a ${dataBr(dados.data_final)}`, `${inteiro(dados.total_notas)} vendas com produtos`, ...descreverFiltros()];
    if (dados.sem_departamento) partes.push("sem departamento no seu cadastro: só as suas vendas");
    $("#cs_resumo").text(partes.join(" · "));
    if (!dados.item) {
        $("#cs_painel").addClass("d-none");
        $("#cs_resumo").text(`${partes.join(" · ")} · nenhuma venda com produtos no período`);
        return;
    }
    item = dados.item.id;
    guardar();
    $("#cs_painel").removeClass("d-none");
    desenharKpis(dados);
    desenharDestaque(dados);
    desenharCesta(dados);
    $("#cs_titulo_dimensao").text(`Vendas casadas por ${dados.dimensao}`);
    barras("cs_grafico_dimensao", dados.associados.slice(0, 15), "Vendas juntas", (x) => analisar(dados.dimensao, x.id));
    barras("cs_grafico_produtos", dados.produtos, "Vendas juntas", (x) => analisar("produto", x.id));
    desenharTabela(dados);
}

/** Passa a analisar outro item (clique nos gráficos ou na tabela). */
function analisar(novoTipo, id) {
    tipo = novoTipo;
    item = id;
    $("html, body").animate({ scrollTop: 0 }, 250);
    carregar();
}

function avisar(html) {
    Swal.fire({ icon: "error", title: "Acesso Negado", html, confirmButtonColor: "#758da6", confirmButtonText: "Entendi" });
}

async function carregarVendedores() {
    try {
        const resposta = await fetch(`${window.api_url}/cross_sell_vendas/opcoes?${new URLSearchParams(escopo ? { escopo } : {})}`, { headers: window.headers });
        if (!resposta.ok) return;
        const o = await resposta.json();
        const atual = $("#cs_vendedor").val();
        $("#cs_vendedor").html('<option value="">Todos do escopo</option>' + o.vendedores.map((v) => `<option value="${v.codigo}">${escapar(v.nome)}${v.ativo === "N" ? " (inativo)" : ""}</option>`).join(""));
        if (atual && $(`#cs_vendedor option[value="${atual}"]`).length) $("#cs_vendedor").val(atual);
    } catch (e) { /* segue com "Todos do escopo" */ }
}

$(async function () {
    const salvos = lerSalvos();
    for (const [id, campo] of [["#cs_periodo", "periodo"], ["#cs_data_inicial", "ini"], ["#cs_data_final", "fim"]]) {
        if (salvos[campo]) $(id).val(salvos[campo]);
    }
    escopo = salvos.escopo || null;
    tipo = NOME_TIPO[salvos.tipo] ? salvos.tipo : "grupo";
    dimensao = salvos.dimensao === "marca" ? "marca" : "grupo";
    item = salvos.item !== undefined && salvos.item !== null ? salvos.item : null;

    $("#cs_item").select2({ theme: "bootstrap4", width: "100%", language: { noResults: () => "Nenhum item encontrado" } });

    const avisoPeriodo = $("#cs_periodo").attr("data-sem-permissao-periodo");
    if (avisoPeriodo) $("#cs_periodo").val("mes").on("mousedown keydown", (e) => { e.preventDefault(); avisar(avisoPeriodo); });
    $("#cs_datas").toggleClass("d-none", $("#cs_periodo").val() !== "personalizado");

    try {
        const empresas = await api_get("/empresa/", { situacao: "A" });
        const lista = Array.isArray(empresas) ? empresas : (empresas && empresas.data) || [];
        $("#cs_filial").append(lista.map((e) => `<option value="${e.codigo}">${e.codigo} - ${escapar(e.nome_fantasia || e.nome_reduz || e.razao_social || "")}</option>`).join(""));
        if (salvos.filial) $("#cs_filial").val(salvos.filial);
    } catch (e) { /* segue com "Todas as minhas" */ }
    await carregarVendedores();
    if (salvos.vendedor && $(`#cs_vendedor option[value="${salvos.vendedor}"]`).length) $("#cs_vendedor").val(salvos.vendedor);

    $("#cs_periodo").on("change", () => {
        $("#cs_datas").toggleClass("d-none", $("#cs_periodo").val() !== "personalizado");
        if ($("#cs_periodo").val() !== "personalizado") carregar();
    });
    $("#cs_data_inicial, #cs_data_final, #cs_filial, #cs_vendedor").on("change", carregar);
    $("#cs_item").on("select2:select", () => { item = Number($("#cs_item").val()); carregar(); });
    $(".cs-tipo").on("click", function () { tipo = $(this).data("tipo"); item = null; carregar(); });
    $(".cs-dimensao").on("click", function () { dimensao = $(this).data("dimensao"); carregar(); });
    $(".cs-escopo").on("click", async function () {
        if ($(this).attr("data-aviso")) return avisar($(this).attr("data-aviso"));
        escopo = $(this).data("escopo");
        $("#cs_vendedor").val("");
        await carregarVendedores();
        carregar();
    });
    $("#cs_tabela").on("click", "tbody tr[data-id]", function () { analisar(dados.dimensao, Number($(this).data("id"))); });
    $("#cs_limpar").on("click", () => {
        if (!avisoPeriodo) $("#cs_periodo").val("mes");
        $("#cs_datas").addClass("d-none");
        $("#cs_filial, #cs_vendedor").val("");
        tipo = "grupo"; dimensao = "grupo"; item = null;
        carregar();
    });
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const params = new URLSearchParams({ ...parametros(), filtros_texto: descreverFiltros().join(" · ") });
        const url = `${base()}/crm/cross_sell/exportar/${$(this).data("formato")}?${params}`;
        if ($(this).data("formato") === "pdf") window.open(url, "_blank");
        else location.href = url;
    });

    carregar();
});

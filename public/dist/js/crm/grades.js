import { api_get } from "../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../helpers/datatable_idioma.js";

/*
 * CRM e BI > Vendas e Faturamento > Segmentação de grade (GET /grades_vendas), no formato da página "Grade" do Power BI
 * comercial: Pareto/curva ABC por grade do produto com a posição no mesmo período do ano anterior, faturamento mensal ×
 * média, top 10 clientes e o quadro da grade escolhida com as variações mais vendidas (clique na linha do ranking).
 * Produto sem grade entra como ele mesmo, ou fica de fora com "Só produtos com grade". Filtros guardados na sessão do
 * navegador; exportação no servidor. Base: crm/produtos.js (Segmentação de produtos).
 */

const CHAVE = "segmentacao_grades_filtros";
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
const qtd = (v) => Number(v || 0).toLocaleString("pt-BR", { maximumFractionDigits: 4 });
const pct = (v) => Number(v || 0).toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + "%";
const p2 = (n) => String(n).padStart(2, "0");
const iso = (d) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
const dataBr = (v) => (v ? String(v).slice(0, 10).split("-").reverse().join("/") : "");
const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const COR = { A: "#15803d", B: "#b45309", C: "#64748b" };
const TOPO_PARETO = 30;
// Tendência da posição em relação ao mesmo período do ano anterior
const TENDENCIA = {
    subiu: { icone: "fa-arrow-up", classe: "sg-subiu", texto: "Subiu" },
    caiu: { icone: "fa-arrow-down", classe: "sg-caiu", texto: "Caiu" },
    igual: { icone: "fa-equals", classe: "sg-igual", texto: "Manteve" },
    novo: { icone: "fa-star", classe: "sg-novo", texto: "Sem vendas no ano anterior" },
};

let escopo = null;
let pareto = 80;
let classe = "";
let somenteGrades = false;
let grade = null; // { chave, nome }
let dados = null;
let tabela = null;
const graficos = {};

// ---------- Filtros ----------

function periodo() {
    const hoje = new Date();
    switch ($("#sp_periodo").val()) {
        case "mes_anterior":
            return { ini: iso(new Date(hoje.getFullYear(), hoje.getMonth() - 1, 1)), fim: iso(new Date(hoje.getFullYear(), hoje.getMonth(), 0)) };
        case "ano":
            return { ini: `${hoje.getFullYear()}-01-01`, fim: iso(hoje) };
        case "12meses":
            return { ini: iso(new Date(hoje.getFullYear(), hoje.getMonth() - 11, 1)), fim: iso(hoje) };
        case "personalizado":
            if ($("#sp_data_inicial").val() && $("#sp_data_final").val()) return { ini: $("#sp_data_inicial").val(), fim: $("#sp_data_final").val() };
        // falls through
        default:
            return { ini: iso(new Date(hoje.getFullYear(), hoje.getMonth(), 1)), fim: iso(hoje) };
    }
}

function parametros() {
    const { ini, fim } = periodo();
    const p = { data_inicial: ini, data_final: fim, pareto };
    for (const [campo, id] of [["filial", "#sp_filial"], ["vendedor", "#sp_vendedor"], ["marca", "#sp_marca"], ["grupo", "#sp_grupo"]]) {
        if ($(id).val() !== "" && $(id).val() !== null) p[campo] = $(id).val();
    }
    if (somenteGrades) p.somente_grades = "S";
    if (escopo) p.escopo = escopo;
    return p;
}

function guardar() {
    try {
        sessionStorage.setItem(CHAVE, JSON.stringify({
            periodo: $("#sp_periodo").val(), ini: $("#sp_data_inicial").val(), fim: $("#sp_data_final").val(), filial: $("#sp_filial").val(),
            vendedor: $("#sp_vendedor").val(), marca: $("#sp_marca").val(), grupo: $("#sp_grupo").val(), texto: $("#sp_texto").val(),
            escopo, pareto, classe, somenteGrades, grade,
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
    if ($("#sp_filial").val()) partes.push(`Empresa: ${$("#sp_filial option:selected").text()}`);
    if ($("#sp_vendedor").val()) partes.push(`Vendedor: ${$("#sp_vendedor option:selected").text()}`);
    for (const [rotulo, id] of [["Marca", "#sp_marca"], ["Grupo", "#sp_grupo"]]) {
        if ($(id).val()) partes.push(`${rotulo}: ${$(`${id} option:selected`).text()}`);
        else if ($(id).val() === "0") partes.push($(`${id} option:selected`).text());
    }
    if (somenteGrades) partes.push("Só produtos com grade");
    if (classe) partes.push(`Classe ${classe}`);
    if ($("#sp_texto").val().trim()) partes.push(`Busca: "${$("#sp_texto").val().trim()}"`);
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

const rotuloItem = (c) => (c.tipo === "grade" ? "grade" : "produto sem grade");

function desenharDestaque(d) {
    const r = d.resumo;
    const nome = d.somente_grades ? "grade(s)" : "grade(s)/produto(s)";
    $("#sp_destaque").html(`<div class="sp-pareto-num">${pct(r.percentual_itens_pareto)}</div>
        <p><strong>${inteiro(r.itens_pareto)} ${nome}</strong> de ${inteiro(r.itens)} representam <strong>${d.pareto}%</strong> do seu faturamento,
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
    // Classes ABC sobre o ranking (o que ficou zerado/negativo por devolução fica fora dele, mas soma no faturamento)
    const baseAbc = r.faturado_ranking ?? r.faturado;
    const fatia = (x) => (baseAbc ? pct((x.faturado / baseAbc) * 100) : "0%");
    const semGrade = r.itens - r.grades;
    const dev = r.devolucoes || {};
    const devolucao = dev.valor ? `<br><span title="Devoluções de venda do período já descontadas">Líquido de devoluções: ${brl(dev.valor)} · ${qtd(dev.quantidade)} unidades devolvidas</span>` : "";
    $("#sp_kpis").html([
        kpi("fa-dollar-sign", "Faturamento", brl(r.faturado), `${qtd(r.quantidade)} unidades vendidas${devolucao}`),
        kpi("fa-th", "Grades vendidas", inteiro(r.grades), semGrade > 0 ? `+ ${inteiro(semGrade)} produto(s) sem grade` : ""),
        kpi("fa-star", "Classe A", inteiro(c.A.itens), `${fatia(c.A)} do faturamento · até ${d.pareto}%`, COR.A),
        kpi("fa-star-half-alt", "Classe B", inteiro(c.B.itens), `${fatia(c.B)} do faturamento · até ${d.limite_b}%`, COR.B),
        kpi("fa-circle", "Classe C", inteiro(c.C.itens), `${fatia(c.C)} do faturamento`, COR.C),
    ].join(""));
}

function tendencia(c, comTexto = false) {
    const t = TENDENCIA[c.tendencia] || TENDENCIA.novo;
    const titulo = c.posicao_anterior ? `${t.texto}: era ${c.posicao_anterior}º no ano anterior` : t.texto;
    return `<span class="sg-tendencia ${t.classe}" title="${escapar(titulo)}"><i class="fas ${t.icone}" aria-hidden="true"></i>${comTexto ? ` ${escapar(titulo)}` : `<span class="sr-only">${escapar(titulo)}</span>`}</span>`;
}

function desenharGrade(d) {
    const g = d.grade;
    if (!g) { $("#sp_produto").addClass("d-none").empty(); return; }
    const rk = g.ranking;
    const variacoes = g.variacoes || [];
    const lucro = g.tipo === "produto"
        ? `<a href="#" id="sp_ver_lucro" class="btn btn-light border btn-sm" ${$("#sp_painel").data("aviso-lucro") ? `data-sem-permissao="${escapar($("#sp_painel").data("aviso-lucro"))}"` : ""}><i class="fas fa-percentage mr-1"></i> Lucratividade deste produto</a>` : "";
    $("#sp_produto").removeClass("d-none").html(`<div class="card-body">
        <div class="d-flex flex-wrap justify-content-between align-items-start mb-2" style="gap:.5rem">
            <div><div class="grid-titulo" style="font-size:1.15rem">${escapar(g.nome)} ${rk ? `<span class="sp-classe ${rk.classe} ml-1">${rk.classe}</span>` : ""}
                ${g.ativo ? "" : '<span class="badge badge-secondary ml-1">Inativa</span>'}</div>
            <div class="grid-subtitulo">${escapar([g.tipo === "grade" ? `grade ${g.codigo}` : `produto ${g.codigo} (sem grade)`, g.marca, g.grupo].filter(Boolean).join(" · "))}</div></div>
            <div class="d-flex flex-wrap" style="gap:.4rem">
                ${lucro}
                <button type="button" id="sp_tirar_produto" class="btn btn-light border btn-sm"><i class="fas fa-times mr-1"></i> Ver todas as grades</button>
            </div>
        </div>
        <dl>
            <div><dt>Posição no período</dt><dd>${rk ? `${inteiro(rk.posicao)}º de ${inteiro(d.resumo.itens)}` : "Sem vendas no período"}</dd></div>
            <div><dt>Mesmo período do ano anterior</dt><dd>${rk ? (rk.posicao_anterior ? `${inteiro(rk.posicao_anterior)}º ` : "") + tendencia(rk, !rk.posicao_anterior) : "—"}</dd></div>
            <div><dt>Faturamento no período</dt><dd>${rk ? brl(rk.faturado) : brl(0)}</dd></div>
            <div><dt>% do total / acumulado</dt><dd>${rk ? `${pct(rk.percentual)} / ${pct(rk.acumulado)}` : "—"}</dd></div>
            <div><dt>Quantidade · preço médio</dt><dd>${rk ? `${qtd(rk.quantidade)} · ${brl(rk.preco_medio)}` : "—"}</dd></div>
            ${rk && rk.devolvido ? `<div><dt>Devoluções descontadas</dt><dd>${brl(rk.devolvido)} · ${qtd(rk.devolvido_quantidade)} unidade(s)</dd></div>` : ""}
            <div><dt>Notas · clientes</dt><dd>${rk ? `${inteiro(rk.notas)} · ${inteiro(rk.clientes)}` : "—"}</dd></div>
            ${g.tipo === "grade" ? `<div><dt>Variações vendidas / cadastradas</dt><dd>${rk ? inteiro(rk.variacoes) : 0} / ${inteiro(g.variacoes_cadastradas)}</dd></div>` : ""}
            <div><dt>Média mensal (12 meses)</dt><dd>${brl(g.media_mensal)}</dd></div>
        </dl>
        ${variacoes.length ? `<h3 class="h6 mt-3 mb-2">Variações que mais faturaram no período</h3>
        <div class="table-responsive"><table class="table table-sm grid-padrao mb-0"><thead><tr><th>Variação</th><th class="text-right">Qtd.</th><th class="text-right">Faturamento</th></tr></thead><tbody>
        ${variacoes.map((v) => `<tr><td><div class="grid-titulo">${escapar(v.caracteristicas || v.nome)}</div><div class="grid-subtitulo">${escapar(`${v.produto} · ${v.nome}`)}</div></td>
            <td class="text-right grid-numero">${qtd(v.quantidade)}${v.devolvido_quantidade ? `<div class="grid-subtitulo" title="Unidades devolvidas no período, já descontadas">${qtd(v.devolvido_quantidade)} devolvida(s)</div>` : ""}</td><td class="text-right grid-numero">${moeda(v.faturado)}</td></tr>`).join("")}
        </tbody></table></div>` : ""}</div>`);
}

function desenharPareto(d) {
    const topo = d.ranking.slice(0, TOPO_PARETO);
    grafico("sp_grafico_pareto", {
        type: "bar",
        data: {
            labels: topo.map((c) => (c.nome.length > 16 ? c.nome.slice(0, 15) + "…" : c.nome)),
            datasets: [
                { type: "line", label: "% acumulado", data: topo.map((c) => c.acumulado), yAxisID: "pct", borderColor: "#d97706", backgroundColor: "#d97706", fill: false, lineTension: 0.15, pointRadius: 2 },
                { label: "Faturamento", data: topo.map((c) => c.faturado), yAxisID: "valor", backgroundColor: topo.map((c) => (grade && c.chave === grade.chave ? "#2563eb" : COR[c.classe])) },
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

function desenharClientes(d) {
    $("#sp_titulo_clientes").text(grade ? `Clientes que mais compraram · ${grade.nome}` : "Faturamento por cliente");
    const c = d.clientes;
    grafico("sp_grafico_clientes", {
        type: "horizontalBar",
        data: {
            labels: c.map((x) => (x.nome.length > 26 ? x.nome.slice(0, 25) + "…" : x.nome)),
            datasets: [{ label: "Faturamento", data: c.map((x) => x.faturado), backgroundColor: "#3d5170" }],
        },
        options: {
            maintainAspectRatio: false,
            legend: { display: false },
            tooltips: { callbacks: { title: (t) => c[t[0].index].nome, label: (t) => `${brl(t.xLabel)} · ${qtd(c[t.index].quantidade)} un.` } },
            scales: { xAxes: [{ ticks: { beginAtZero: true, callback: (v) => brlCurto(v) } }], yAxes: [{ ticks: { fontSize: 11 } }] },
        },
    });
}

function desenharMensal(d) {
    $("#sp_titulo_mensal").text(grade ? `Faturamento realizado × média · ${grade.nome}` : "Faturamento realizado × média do período");
    const m = d.mensal;
    grafico("sp_grafico_mensal", {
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
            tooltips: { mode: "index", intersect: false, callbacks: { label: (t) => (t.datasetIndex === 1 ? `Faturamento: ${brl(t.yLabel)} · ${qtd(m[t.index].quantidade)} un.` : `Média: ${brl(t.yLabel)}`) } },
            scales: { yAxes: [{ ticks: { beginAtZero: true, callback: (v) => brlCurto(v) } }] },
        },
    });
}

function linhasRanking() {
    const texto = $("#sp_texto").val().trim().toLowerCase();
    return dados.ranking.filter((c) => (!classe || c.classe === classe)
        && (!texto || `${c.nome} ${c.marca} ${c.grupo} ${c.codigo}`.toLowerCase().includes(texto)));
}

function desenharRanking() {
    const linhas = linhasRanking();
    if (!tabela) {
        // Valores brutos para ordenar; o texto formatado só na exibição
        const formatado = (fmt) => (v, tipo) => (tipo === "display" ? fmt(v) : v);
        $("#sp_grid").html('<table id="sp_tabela" class="table grid-padrao w-100"><thead><tr><th class="text-right">Pos.</th><th class="text-right" title="Posição no mesmo período do ano anterior">Ano ant.</th><th>Grade</th><th class="text-right">Variações</th><th class="text-right">Qtd.</th><th class="text-right">Clientes</th><th class="text-right">Faturamento</th><th class="text-right">% do total</th><th class="text-right">% acumulado</th><th>Classe</th><th>Última venda</th></tr></thead><tbody></tbody></table>');
        tabela = $("#sp_tabela").DataTable({
            responsive: true,
            autoWidth: false,
            searching: false,
            pageLength: 25,
            lengthMenu: [[25, 50, 100, -1], [25, 50, 100, "Todos"]],
            order: [[0, "asc"]],
            language: { ...IDIOMA_DATATABLE, emptyTable: "Nenhuma grade vendida nestes filtros", zeroRecords: "Nenhuma grade encontrada" },
            sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
            columns: [
                { data: "posicao", className: "text-right grid-numero", responsivePriority: 3 },
                // Sem posição no ano anterior ordena por último
                { data: "posicao_anterior", className: "text-right grid-numero text-nowrap", responsivePriority: 4,
                    render: (v, tipo, c) => (tipo === "display" ? `${v ? `${inteiro(v)} ` : ""}${tendencia(c)}` : (v || 999999)) },
                { data: "nome", className: "sp-largo", responsivePriority: 1, render: (v, tipo, c) => (tipo === "display"
                    ? `<div class="grid-titulo">${escapar(c.nome)}${c.tipo === "produto" ? ' <span class="badge badge-light border font-weight-normal">sem grade</span>' : ""}</div><div class="grid-subtitulo">${escapar([c.codigo, c.marca, c.grupo].filter(Boolean).join(" · "))}</div>` : v) },
                { data: "variacoes", className: "text-right grid-numero", responsivePriority: 9, render: formatado(inteiro) },
                { data: "quantidade", className: "text-right grid-numero", responsivePriority: 7, render: formatado(qtd) },
                { data: "clientes", className: "text-right grid-numero", responsivePriority: 10, render: formatado(inteiro) },
                { data: "faturado", className: "text-right grid-numero", responsivePriority: 2, render: formatado(moeda) },
                { data: "percentual", className: "text-right grid-numero", responsivePriority: 6, render: formatado(pct) },
                { data: "acumulado", className: "text-right grid-numero", responsivePriority: 8,
                    render: formatado((v) => `${pct(v)}<div class="sp-barra" aria-hidden="true"><span style="width:${Math.min(100, v)}%"></span></div>`) },
                { data: "classe", responsivePriority: 5, render: formatado((v) => `<span class="sp-classe ${v}">${v}</span>`) },
                { data: "ultima", responsivePriority: 11, render: formatado(dataBr) },
            ],
            createdRow: (linha, c) => { if (grade && c.chave === grade.chave) $(linha).addClass("sp-escolhido"); },
        });
    }
    tabela.clear().rows.add(linhas).draw();
    // A grid é reaproveitada entre as consultas: recalcula as colunas recolhidas para os dados novos (sem rolagem lateral)
    tabela.columns.adjust().responsive.recalc();
}

function desenharResumo(d) {
    const partes = [`${dataBr(d.data_inicial)} a ${dataBr(d.data_final)} (ano anterior: ${dataBr(d.data_inicial_anterior)} a ${dataBr(d.data_final_anterior)})`, ...descreverFiltros()];
    if (d.sem_departamento) partes.push("sem departamento no seu cadastro: só as suas vendas");
    $("#sp_resumo").html(escapar(partes.join(" · ")) + (grade
        ? `<div class="mt-1"><span class="sp-chip">Grade: ${escapar(grade.nome)}<button type="button" class="sp-tirar" title="Ver todas as grades" aria-label="Ver todas as grades">&times;</button></span></div>` : ""));
}

// ---------- Carregar ----------

let pedido = 0;
async function carregar() {
    guardar();
    const params = new URLSearchParams(parametros());
    if (grade) params.set("grade", grade.chave);
    const meu = ++pedido;
    $("#sp_resumo").html('<i class="fas fa-spinner fa-spin mr-1"></i> Calculando…');
    let r;
    try {
        const resposta = await fetch(`${window.api_url}/grades_vendas?${params}`, { headers: window.headers });
        r = { ok: resposta.ok, status: resposta.status, dados: await resposta.json().catch(() => null) };
    } catch (e) {
        r = { ok: false, status: 0, dados: null };
    }
    if (meu !== pedido) return;
    if (!r.ok) {
        const mensagem = (r.dados && r.dados.message) || "";
        $("#sp_resumo").text("");
        if (r.status === 403) {
            $("#sp_painel").addClass("d-none");
            $("#sp_sem_acesso").removeClass("d-none").html(mensagem);
        } else if (r.status === 422) {
            Swal.fire({ icon: "warning", title: "Revise o período", text: mensagem });
        } else {
            toastr["error"]("Não foi possível montar a segmentação de grade. Tente novamente.");
        }
        return;
    }
    dados = r.dados;
    escopo = dados.escopo;
    marcar(".sp-escopo", "escopo", escopo);
    $("#sp_painel").removeClass("d-none");
    $("#sp_sem_acesso").addClass("d-none");
    desenharDestaque(dados);
    desenharKpis(dados);
    desenharGrade(dados);
    desenharPareto(dados);
    desenharClientes(dados);
    desenharMensal(dados);
    desenharRanking();
    desenharResumo(dados);
}

function escolherGrade(g) {
    grade = g;
    carregar();
}

function avisar(html) {
    Swal.fire({ icon: "error", title: "Acesso Negado", html, confirmButtonColor: "#758da6", confirmButtonText: "Entendi" });
}

async function carregarOpcoes() {
    try {
        // Vendedores do escopo, marcas e grupos: os mesmos filtros da Segmentação de produtos
        const resposta = await fetch(`${window.api_url}/produtos_vendas/opcoes?${new URLSearchParams(escopo ? { escopo } : {})}`, { headers: window.headers });
        if (!resposta.ok) return;
        const o = await resposta.json();
        const atual = $("#sp_vendedor").val();
        $("#sp_vendedor").html('<option value="">Todos do escopo</option>' + o.vendedores.map((v) => `<option value="${v.codigo}">${escapar(v.nome)}${v.ativo === "N" ? " (inativo)" : ""}</option>`).join(""));
        if (atual && $(`#sp_vendedor option[value="${atual}"]`).length) $("#sp_vendedor").val(atual);
        for (const [id, lista] of [["#sp_marca", o.marcas], ["#sp_grupo", o.grupos]]) {
            if ($(id).find("option").length > 2) continue;
            $(id).append(lista.map((x) => `<option value="${x.codigo}">${escapar(x.nome)}</option>`).join(""));
        }
    } catch (e) { /* segue com "Todos" */ }
}

$(async function () {
    const salvos = lerSalvos();
    for (const [id, campo] of [["#sp_periodo", "periodo"], ["#sp_data_inicial", "ini"], ["#sp_data_final", "fim"], ["#sp_texto", "texto"]]) {
        if (salvos[campo]) $(id).val(salvos[campo]);
    }
    escopo = salvos.escopo || null;
    pareto = [60, 70, 80, 90].includes(salvos.pareto) ? salvos.pareto : 80;
    classe = ["A", "B", "C"].includes(salvos.classe) ? salvos.classe : "";
    somenteGrades = salvos.somenteGrades === true;
    grade = salvos.grade && /^[GP]\d+$/.test(String(salvos.grade.chave || "")) ? salvos.grade : null;
    marcar(".sp-pareto-btn", "pareto", pareto);
    marcar(".sp-classe-btn", "classe", classe);
    marcar(".sg-somente", "somente", somenteGrades ? "S" : "N");

    const avisoPeriodo = $("#sp_periodo").attr("data-sem-permissao-periodo");
    if (avisoPeriodo) $("#sp_periodo").val("mes").on("mousedown keydown", (e) => { e.preventDefault(); avisar(avisoPeriodo); });
    $("#sp_datas").toggleClass("d-none", $("#sp_periodo").val() !== "personalizado");

    try {
        const empresas = await api_get("/empresa/", { situacao: "A" });
        const lista = Array.isArray(empresas) ? empresas : (empresas && empresas.data) || [];
        $("#sp_filial").append(lista.map((e) => `<option value="${e.codigo}">${e.codigo} - ${escapar(e.nome_fantasia || e.nome_reduz || e.razao_social || "")}</option>`).join(""));
        if (salvos.filial) $("#sp_filial").val(salvos.filial);
    } catch (e) { /* segue com "Todas as minhas" */ }
    await carregarOpcoes();
    for (const [id, campo] of [["#sp_vendedor", "vendedor"], ["#sp_marca", "marca"], ["#sp_grupo", "grupo"]]) {
        if (salvos[campo] !== undefined && salvos[campo] !== null && salvos[campo] !== "" && $(`${id} option[value="${salvos[campo]}"]`).length) $(id).val(salvos[campo]);
    }

    let espera = null;
    $("#sp_periodo").on("change", () => {
        $("#sp_datas").toggleClass("d-none", $("#sp_periodo").val() !== "personalizado");
        if ($("#sp_periodo").val() !== "personalizado") carregar();
    });
    $("#sp_data_inicial, #sp_data_final, #sp_filial, #sp_vendedor, #sp_marca, #sp_grupo").on("change", carregar);
    $(".sp-pareto-btn").on("click", function () { pareto = Number($(this).data("pareto")); marcar(".sp-pareto-btn", "pareto", pareto); carregar(); });
    $(".sg-somente").on("click", function () {
        somenteGrades = $(this).data("somente") === "S";
        marcar(".sg-somente", "somente", somenteGrades ? "S" : "N");
        if (somenteGrades && grade && grade.chave[0] === "P") grade = null;
        carregar();
    });
    $(".sp-classe-btn").on("click", function () {
        classe = String($(this).data("classe") || "");
        marcar(".sp-classe-btn", "classe", classe);
        guardar();
        if (dados) { desenharRanking(); desenharResumo(dados); }
    });
    $("#sp_texto").on("input", () => { clearTimeout(espera); espera = setTimeout(() => { guardar(); if (dados) { desenharRanking(); desenharResumo(dados); } }, 300); });
    $(".sp-escopo").on("click", async function () {
        if ($(this).attr("data-aviso")) return avisar($(this).attr("data-aviso"));
        escopo = $(this).data("escopo");
        $("#sp_vendedor").val("");
        await carregarOpcoes();
        carregar();
    });
    $("#sp_grid").on("click", "#sp_tabela tbody tr", function (e) {
        if ($(e.target).closest(".dtr-control").length) return;
        const c = tabela.row(this).data();
        if (c && c.chave) {
            escolherGrade({ chave: c.chave, nome: c.nome });
            $("html, body").animate({ scrollTop: $("#sp_produto").offset().top - 70 }, 300);
        }
    });
    $(document).on("click", "#sp_tirar_produto, .sp-tirar", () => escolherGrade(null));
    $(document).on("click", "#sp_ver_lucro", function (e) {
        e.preventDefault();
        if ($(this).attr("data-sem-permissao") || !grade || grade.chave[0] !== "P") return;
        // Produto sem grade: abre a Lucratividade de pedidos já filtrada por ele e pelo mesmo período/escopo, por itens
        const p = parametros();
        try {
            sessionStorage.setItem("lucratividade_vendas_filtros", JSON.stringify({
                periodo: "personalizado", ini: p.data_inicial, fim: p.data_final, filial: p.filial || "", vendedor: p.vendedor || "",
                marca: p.marca || "", grupo: p.grupo || "",
                escopo, visao: "itens", detalhe: { produto: { valor: Number(grade.chave.slice(1)), rotulo: `Produto: ${grade.nome}` } },
            }));
        } catch (erro) { /* abre sem o filtro */ }
        location.href = `${base()}/crm/profitability`;
    });
    $("#sp_limpar").on("click", () => {
        if (!avisoPeriodo) $("#sp_periodo").val("mes");
        $("#sp_datas").addClass("d-none");
        $("#sp_filial, #sp_vendedor, #sp_marca, #sp_grupo, #sp_texto").val("");
        pareto = 80; classe = ""; grade = null; somenteGrades = false;
        marcar(".sp-pareto-btn", "pareto", pareto);
        marcar(".sp-classe-btn", "classe", classe);
        marcar(".sg-somente", "somente", "N");
        carregar();
    });
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const params = new URLSearchParams({ ...parametros(), classe, texto: $("#sp_texto").val().trim(), filtros_texto: descreverFiltros().join(" · ") });
        const url = `${base()}/crm/grades/exportar/${$(this).data("formato")}?${params}`;
        if ($(this).data("formato") === "pdf") window.open(url, "_blank");
        else location.href = url;
    });

    carregar();
});

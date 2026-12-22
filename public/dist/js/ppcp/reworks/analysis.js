import { api_get } from "../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { escapar, base, moeda, qtd } from "../../helpers/acoes_registro.js";
import { CORES } from "./utils/comum.js";
import { iniciarFiltroProjeto, codigosProjeto, projetosEscolhidos, marcarProjetos } from "./utils/projetos.js";

/*
 * PPCP > Retrabalhos > Análise (GET /retrabalho/analise, 1048.05): os mesmos filtros da listagem, os indicadores (total,
 * em aberto, custos), o Pareto por classificação (quantidade, %, % acumulado e custo, com "Sem classificação"), a
 * evolução mensal e os rankings por situação, dealer, cliente, produto e subgrupo. "Medir por" troca quantidade por
 * custo em todos os gráficos. Uma série por gráfico (uma escala só); clicar numa barra de classificação, situação ou
 * dealer abre a listagem com esse filtro. Gráficos em Chart.js (o mesmo dos dashboards).
 * Projetos: filtro por projeto (o do pedido, ou o do pedido de origem da OP), o quadro com a quantidade de projetos com
 * retrabalho e os rankings "mais retrabalhos" e "maior custo" (os 10 primeiros de cada, sem "Sem projeto"; fixos em
 * quantidade e em custo, sem depender do "Medir por"); clicar num projeto abre a listagem filtrada por ele.
 */

const CHAVE = "retrabalhos_analise_filtros";
const CHAVE_AVANCADO = "retrabalhos_analise_avancado";
const CAMPOS = ["situacao", "classificacao", "dealer", "data_inicio", "data_fim", "medida"];
const PADRAO = () => ({ busca: "", situacao: "", classificacao: "", dealer: "", projetos: [], data_inicio: "", data_fim: "", medida: "quantidade" });
const TOP_PROJETOS = 10;
const PETROLEO = "#1e1d3f";
const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const graficos = {};
let filtroAvancado = null;
let dados = null;

const numero = (v) => Number(v || 0).toLocaleString("pt-BR");
const pct = (v) => `${Number(v || 0).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`;
const brlCurto = (v) => {
    const n = Number(v || 0);
    if (Math.abs(n) >= 1e6) return `R$ ${(n / 1e6).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} mi`;
    if (Math.abs(n) >= 1e3) return `R$ ${(n / 1e3).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} mil`;
    return moeda(n);
};
const medidaTela = () => $("#filtro_medida").val() || "quantidade";
const medida = medidaTela;
const valorDe = (g) => Number(g[medida()] || 0);
const mesTexto = (m) => (/^\d{4}-\d{2}$/.test(m) ? `${MESES[Number(m.slice(5)) - 1]}/${m.slice(2, 4)}` : m || "Sem data");

function lerFiltrosRapidos() {
    const f = { busca: $("#filtro_busca").val().trim() };
    CAMPOS.forEach((c) => { f[c] = $(`#filtro_${c}`).val() || ""; });
    f.projetos = projetosEscolhidos();
    return f;
}
function lerFiltros() {
    const f = lerFiltrosRapidos();
    delete f.medida;
    delete f.projetos;
    f.projeto = codigosProjeto();
    const avancado = filtroAvancado && filtroAvancado.definicao();
    if (avancado) f.avancado = JSON.stringify(avancado);
    Object.keys(f).forEach((k) => { if (f[k] === "") delete f[k]; });
    return f;
}
function aplicarFiltros(f) {
    $("#filtro_busca").val(f.busca || "");
    CAMPOS.forEach((c) => {
        $(`#filtro_${c}`).val(f[c] || (c === "medida" ? "quantidade" : ""));
        if ($(`#filtro_${c}`).val() === null) $(`#filtro_${c}`).val(c === "medida" ? "quantidade" : "");
    });
    marcarProjetos(f.projetos);
}
function guardar() {
    try {
        sessionStorage.setItem(CHAVE, JSON.stringify(lerFiltrosRapidos()));
        sessionStorage.setItem(CHAVE_AVANCADO, JSON.stringify(filtroAvancado ? filtroAvancado.estado() : null));
    } catch (e) { /* armazenamento indisponível */ }
}
const lerSalvo = (chave) => { try { return JSON.parse(sessionStorage.getItem(chave) || "null"); } catch (e) { return null; } };

/** Abre a listagem com o filtro da barra clicada (mantendo os demais filtros da análise). */
function abrirListagem(extra) {
    const f = { ...PADRAO(), ...lerFiltrosRapidos(), ...extra };
    delete f.medida;
    try {
        sessionStorage.setItem("retrabalhos_filtros", JSON.stringify(f));
        sessionStorage.setItem("retrabalhos_filtro_avancado", JSON.stringify(filtroAvancado ? filtroAvancado.estado() : null));
    } catch (e) { /* sem armazenamento */ }
    location.href = `${base()}/ppcp/reworks`;
}

/* ------------------------------------------------------------------ desenho */

function kpi(icone, nome, valor, extra = "") {
    return `<div class="kpi"><div class="kpi-topo"><span class="kpi-icone" aria-hidden="true"><i class="fas ${icone}"></i></span><span class="kpi-titulo">${nome}</span></div>
        <div class="kpi-valor">${valor}</div>${extra ? `<div class="kpi-var kpi-neutro">${extra}</div>` : ""}</div>`;
}

function desenharKpis(d) {
    const aberto = d.por_situacao.filter((s) => s.codigo !== "R").reduce((t, s) => t + s.quantidade, 0);
    const c = d.custos;
    const maior = [...d.por_classificacao].sort((a, b) => b.quantidade - a.quantidade)[0];
    $("#ra_kpis").html([
        kpi("fa-redo-alt", "Retrabalhos", numero(d.total), maior ? `mais comum: ${escapar(maior.nome)} (${pct(d.total ? (maior.quantidade / d.total) * 100 : 0)})` : ""),
        kpi("fa-hourglass-half", "Em aberto", numero(aberto), d.total ? `${pct((aberto / d.total) * 100)} do total` : ""),
        kpiProjetos(d),
        kpi("fa-coins", "Custo total", moeda(c.total), d.total ? `média ${moeda(c.total / d.total)} por retrabalho` : ""),
        kpi("fa-boxes", "Material", moeda(c.material)),
        kpi("fa-user-clock", "Mão de obra", moeda(c.mao_obra), `${qtd(c.horas, 2)} h apontadas`),
        kpi("fa-receipt", "Despesas", moeda(c.despesas ?? c.outros), "frete, viagem, diárias (sem as recusadas)"),
        kpi("fa-link", "Outros gastos vinculados", moeda(c.gastos_vinculados), "contas a pagar ligadas ao retrabalho"),
    ].join(""));
}

/** Quadro de projetos: quantos projetos distintos têm retrabalho (com os filtros) e quantos retrabalhos ficaram sem projeto. */
function kpiProjetos(d) {
    const p = d.projetos || { quantidade: 0, retrabalhos_com_projeto: 0, sem_projeto: 0 };
    const extras = [];
    if (p.quantidade) extras.push(`média ${numero(Math.round((p.retrabalhos_com_projeto / p.quantidade) * 10) / 10)} retrabalho(s) por projeto`);
    if (p.sem_projeto) extras.push(`${numero(p.sem_projeto)} ${p.sem_projeto === 1 ? "retrabalho" : "retrabalhos"} sem projeto`);
    return kpi("fa-project-diagram", "Projetos", numero(p.quantidade), extras.join(" · "));
}

/** Barras horizontais de uma série (uma escala). `cores` opcional (uma por barra); aoClicar(item); `campo` fixa a medida. */
function barras(id, itens, { cores = null, aoClicar = null, rotulo = (g) => g.nome, campo = null } = {}) {
    const medida = () => campo || medidaTela();
    const valorDe = (g) => Number(g[medida()] || 0);
    if (graficos[id]) graficos[id].destroy();
    const $canvas = $(`#${id}`);
    $canvas.parent().find(".ra-vazio").remove();
    if (!itens.length) {
        $canvas.addClass("d-none").parent().append('<div class="ra-vazio">Nenhum retrabalho com esses filtros.</div>');
        return;
    }
    $canvas.removeClass("d-none");
    graficos[id] = new Chart(document.getElementById(id).getContext("2d"), {
        type: "horizontalBar",
        data: {
            labels: itens.map((g) => { const t = rotulo(g); return t.length > 32 ? `${t.slice(0, 30)}…` : t; }),
            datasets: [{ label: medida() === "custo_total" ? "Custo" : "Retrabalhos", data: itens.map(valorDe), backgroundColor: cores || PETROLEO, barThickness: "flex", maxBarThickness: 22 }],
        },
        options: {
            maintainAspectRatio: false,
            legend: { display: false },
            tooltips: { callbacks: {
                title: (t) => rotulo(itens[t[0].index]),
                label: (t) => {
                    const g = itens[t.index];
                    return medida() === "custo_total" ? `Custo: ${moeda(g.custo_total)} (${numero(g.quantidade)} retrabalhos)` : `${numero(g.quantidade)} retrabalho(s) · custo ${moeda(g.custo_total)}`;
                },
            } },
            scales: {
                xAxes: [{ ticks: { beginAtZero: true, maxTicksLimit: 6, precision: 0, callback: (v) => (medida() === "custo_total" ? brlCurto(v) : numero(v)) }, gridLines: { color: "#eef1f4" } }],
                yAxes: [{ gridLines: { display: false } }],
            },
            onClick: aoClicar ? (e, el) => { if (el && el[0]) aoClicar(itens[el[0]._index]); } : undefined,
            onHover: aoClicar ? (e, el) => { e.target.style.cursor = el && el.length ? "pointer" : "default"; } : undefined,
        },
    });
}

/** Tabela de apoio (acessível) recolhida abaixo do gráfico. */
function tabelaDetalhe(id, itens, titulo, campo = null) {
    const valorDe = (g) => Number(g[campo || medidaTela()] || 0);
    if (!itens.length) { $(`#${id}`).html(""); return; }
    const total = itens.reduce((t, g) => t + valorDe(g), 0);
    $(`#${id}`).html(`<details class="ra-detalhe"><summary>Ver em tabela</summary><div class="table-responsive mt-2"><table class="table table-sm grid-padrao ra-tabela mb-0">
        <thead><tr><th>${titulo}</th><th class="text-right">Qtd.</th><th class="text-right">Custo</th><th class="text-right">%</th></tr></thead>
        <tbody>${itens.map((g) => `<tr><td>${escapar(g.nome)}</td><td class="text-right grid-numero">${numero(g.quantidade)}</td><td class="text-right grid-numero">${moeda(g.custo_total)}</td>
            <td class="text-right grid-numero">${pct(total ? (valorDe(g) / total) * 100 : 0)}</td></tr>`).join("")}</tbody></table></div></details>`);
}

function desenharPareto(d) {
    const itens = [...d.por_classificacao].sort((a, b) => valorDe(b) - valorDe(a) || b.quantidade - a.quantidade);
    const total = itens.reduce((t, g) => t + valorDe(g), 0);
    let acumulado = 0;
    const linhas = itens.map((g) => {
        acumulado += valorDe(g);
        return { ...g, pct: total ? (valorDe(g) / total) * 100 : 0, acum: total ? (acumulado / total) * 100 : 0 };
    });
    // As classificações que somam até 80% (o "poucos vitais" do Pareto) ficam em destaque
    const vitais = new Set();
    for (const l of linhas) { vitais.add(l.codigo); if (l.acum >= 80) break; }
    barras("g_classificacao", linhas, {
        cores: linhas.map((l) => (vitais.has(l.codigo) ? PETROLEO : "#9fb1bf")),
        aoClicar: (g) => abrirListagem({ classificacao: g.codigo ? String(g.codigo) : "sem" }),
    });
    $("#ra_pareto_sub").text(linhas.length ? `· em escuro, as que somam 80% ${medida() === "custo_total" ? "do custo" : "dos retrabalhos"}` : "");
    $("#t_classificacao").html(linhas.length ? `<table class="table table-sm grid-padrao ra-tabela mb-0">
        <thead><tr><th>Classificação</th><th class="text-right">Qtd.</th><th class="text-right">%</th><th class="text-right">% acum.</th><th class="text-right">Custo</th></tr></thead>
        <tbody>${linhas.map((l) => `<tr${vitais.has(l.codigo) ? ' class="font-weight-bold"' : ""}><td><a href="#" data-classificacao="${l.codigo || "sem"}">${escapar(l.nome)}</a></td>
            <td class="text-right grid-numero">${numero(l.quantidade)}</td><td class="text-right grid-numero">${pct(l.pct)}</td><td class="text-right grid-numero">${pct(l.acum)}</td>
            <td class="text-right grid-numero">${moeda(l.custo_total)}</td></tr>`).join("")}</tbody>
        <tfoot><tr class="font-weight-bold"><td>Total</td><td class="text-right grid-numero">${numero(d.total)}</td><td class="text-right">100%</td><td></td><td class="text-right grid-numero">${moeda(d.custos.total)}</td></tr></tfoot></table>`
        : '<div class="ra-vazio">Nenhum retrabalho com esses filtros.</div>');
}

function desenharMeses(d) {
    const itens = d.por_mes.filter((m) => m.codigo);
    if (graficos.g_mes) graficos.g_mes.destroy();
    const $canvas = $("#g_mes");
    $canvas.parent().find(".ra-vazio").remove();
    if (!itens.length) { $canvas.addClass("d-none").parent().append('<div class="ra-vazio">Nenhum retrabalho com data no período.</div>'); $("#t_mes").html(""); return; }
    $canvas.removeClass("d-none");
    graficos.g_mes = new Chart(document.getElementById("g_mes").getContext("2d"), {
        type: "bar",
        data: { labels: itens.map((m) => mesTexto(m.codigo)), datasets: [{ label: medida() === "custo_total" ? "Custo" : "Retrabalhos", data: itens.map(valorDe), backgroundColor: PETROLEO, maxBarThickness: 36 }] },
        options: {
            maintainAspectRatio: false,
            legend: { display: false },
            tooltips: { callbacks: { label: (t) => { const g = itens[t.index]; return `${numero(g.quantidade)} retrabalho(s) · custo ${moeda(g.custo_total)}`; } } },
            scales: {
                yAxes: [{ ticks: { beginAtZero: true, maxTicksLimit: 6, precision: 0, callback: (v) => (medida() === "custo_total" ? brlCurto(v) : numero(v)) }, gridLines: { color: "#eef1f4" } }],
                xAxes: [{ gridLines: { display: false } }],
            },
        },
    });
    tabelaDetalhe("t_mes", itens.map((m) => ({ ...m, nome: mesTexto(m.codigo) })), "Mês");
}

/** Rankings de projetos: os que têm mais retrabalhos e os de maior custo (cada um na sua medida, sem "Sem projeto"). */
function desenharProjetos(d) {
    const projetos = (d.por_projeto || []).filter((g) => g.codigo);
    const abrir = (g) => abrirListagem({ projetos: [{ codigo: g.codigo, nome: String(g.nome).replace(new RegExp(`^${g.codigo} - `), "") }] });
    for (const [sufixo, campo] of [["qtd", "quantidade"], ["custo", "custo_total"]]) {
        const valor = (g) => Number(g[campo] || 0);
        const outra = campo === "quantidade" ? "custo_total" : "quantidade";
        const itens = projetos.filter((g) => valor(g) > 0).sort((x, y) => valor(y) - valor(x) || y[outra] - x[outra]).slice(0, TOP_PROJETOS);
        barras(`g_projeto_${sufixo}`, itens, { aoClicar: abrir, campo });
        tabelaDetalhe(`t_projeto_${sufixo}`, itens, "Projeto", campo);
        if (!itens.length && projetos.length) {
            $(`#g_projeto_${sufixo}`).parent().find(".ra-vazio").text("Os retrabalhos dos projetos ainda não têm custo lançado.");
        }
    }
}

function desenhar() {
    if (!dados) return;
    const d = dados;
    desenharKpis(d);
    desenharPareto(d);
    desenharProjetos(d);
    desenharMeses(d);
    const ordenar = (lista) => [...lista].sort((a, b) => (a.codigo === "outros") - (b.codigo === "outros") || valorDe(b) - valorDe(a)).slice(0, 11);
    const situacoes = d.por_situacao;
    barras("g_situacao", situacoes, { cores: situacoes.map((s) => CORES[s.codigo]), aoClicar: (g) => abrirListagem({ situacao: g.codigo }) });
    tabelaDetalhe("t_situacao", situacoes, "Situação");
    const dealers = ordenar(d.por_dealer);
    barras("g_dealer", dealers, { aoClicar: (g) => (g.codigo === "outros" ? null : abrirListagem({ dealer: g.codigo ? String(g.codigo) : "sem" })) });
    tabelaDetalhe("t_dealer", d.por_dealer, "Dealer");
    barras("g_cliente", ordenar(d.por_cliente));
    tabelaDetalhe("t_cliente", d.por_cliente, "Cliente");
    barras("g_produto", ordenar(d.por_produto));
    tabelaDetalhe("t_produto", d.por_produto, "Produto");
    barras("g_subgrupo", ordenar(d.por_subgrupo));
    tabelaDetalhe("t_subgrupo", d.por_subgrupo, "Subgrupo");
}

let pedido = 0;
async function carregar() {
    guardar();
    const meu = ++pedido;
    $("#resumo_filtros").text("Carregando…");
    const params = new URLSearchParams(lerFiltros());
    const r = await api_requisicao("GET", `/retrabalho/analise?${params}`);
    if (meu !== pedido) return;
    if (!r.ok) {
        $("#resumo_filtros").text("");
        if (r.status === 422) toastr["warning"]("O filtro avançado tem uma condição inválida. Revise o filtro.");
        else avisarErroApi(r, "Não foi possível montar a análise");
        return;
    }
    dados = r.dados;
    $("#resumo_filtros").text(`${numero(dados.total)} ${dados.total === 1 ? "retrabalho" : "retrabalhos"} · custo ${moeda(dados.custos.total)}`);
    desenhar();
}

$(async function () {
    const catalogo = await api_get("/retrabalho/filtros").catch(() => null);
    const opcoes = (catalogo && catalogo.opcoes) || {};
    (opcoes.dealer || []).forEach((d) => $("#filtro_dealer").append(`<option value="${d.valor}">${escapar(d.texto)}</option>`));
    (opcoes.classificacao || []).forEach((k) => $("#filtro_classificacao").append(`<option value="${k.valor}">${escapar(k.texto)}</option>`));
    iniciarFiltroProjeto(() => carregar());
    aplicarFiltros({ ...PADRAO(), ...(lerSalvo(CHAVE) || {}) });

    filtroAvancado = criarFiltroAvancado({
        tela: "retrabalhos",
        catalogo: "/retrabalho/filtros",
        nomeSingular: "retrabalho",
        nomePlural: "retrabalhos",
        painel: "#painel_filtro_avancado",
        botao: "#btnFiltroAvancado",
        menuSalvos: "#menu_filtros_salvos",
        etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => api_get("/retrabalho", { ...lerFiltros(), avancado: JSON.stringify(definicao), somente_total: 1 })
            .then((r) => (r && r.total !== undefined ? Number(r.total) : null)),
        aoAplicar: carregar,
    });
    await filtroAvancado.restaurar(lerSalvo(CHAVE_AVANCADO));

    let temporizador = null;
    $("#filtro_busca").on("input", () => { clearTimeout(temporizador); temporizador = setTimeout(carregar, 400); });
    $("#filtro_situacao, #filtro_classificacao, #filtro_dealer, #filtro_data_inicio, #filtro_data_fim").on("change", carregar);
    $("#filtro_medida").on("change", () => { guardar(); desenhar(); });
    $("#btnLimparFiltros").on("click", () => { filtroAvancado.limpar(); aplicarFiltros(PADRAO()); carregar(); });
    $("#t_classificacao").on("click", "[data-classificacao]", function (e) { e.preventDefault(); abrirListagem({ classificacao: String($(this).data("classificacao")) }); });
    $("#btnRegistros").on("click", (e) => { e.preventDefault(); abrirListagem({}); });
    if (window.Chart) { Chart.defaults.global.defaultFontFamily = getComputedStyle(document.body).fontFamily; Chart.defaults.global.defaultFontColor = "#4b5563"; }
    carregar();
});


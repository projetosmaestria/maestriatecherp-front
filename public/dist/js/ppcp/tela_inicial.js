import { api_get } from "../helpers/api/get.js";

/*
 * PPCP > Tela inicial (GET /analise_ppcp).
 * Posição de hoje (OPs em aberto, em andamento, atrasadas, urgentes), produção do período comparada com o mês anterior,
 * a lista "Precisa de atenção" (abre a OP na tela de Ordens de produção ou, sem ela, o Painel de operações filtrado),
 * OPs encerradas por mês, produzido × perdido por mês, carga por célula e perdas por motivo.
 * Sem a permissão 424.01 a API responde 403: a página continua aberta (é a tela inicial) com o aviso e os atalhos.
 */

const CHAVE = "ppcp_tela_inicial_filtros";
const base = () => window.base_url || "";
const escapar = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const num = (v, casas = 2) => Number(v || 0).toLocaleString("pt-BR", { maximumFractionDigits: casas });
const pct = (v) => `${num(v, 1)}%`;
const p2 = (n) => String(n).padStart(2, "0");
const iso = (d) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
const dataBr = (v) => (v ? String(v).slice(0, 10).split("-").reverse().join("/") : "");
const dataHoraBr = (v) => (v ? `${dataBr(v)} ${String(v).slice(11, 16)}` : "");
const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
// Paleta categórica validada (slot 1 azul, slot 2 laranja); vermelho só para atraso
const COR = { serie1: "#2a78d6", serie2: "#eb6834", atraso: "#b91c1c", neutro: "#3d5170", grade: "rgba(0,0,0,.06)", texto: "#4b5563" };
const SITUACOES = { programada: ["Programada", "badge-light border"], em_andamento: ["Em andamento", "badge-info"], pausada: ["Pausada", "badge-secondary"] };

const graficos = {};
let dados = null;
// "mês anterior" ou "período anterior" (a API compara com o período anterior do mesmo tamanho)
let comparacao = "mês anterior";

// ---------- Filtros ----------

function periodo() {
    const hoje = new Date();
    const fimDoMes = (a, m) => iso(new Date(a, m + 1, 0));
    switch ($("#ti_periodo").val()) {
        case "mes_anterior":
            return { ini: iso(new Date(hoje.getFullYear(), hoje.getMonth() - 1, 1)), fim: fimDoMes(hoje.getFullYear(), hoje.getMonth() - 1) };
        case "30dias":
            return { ini: iso(new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() - 29)), fim: iso(hoje) };
        case "ano":
            return { ini: `${hoje.getFullYear()}-01-01`, fim: `${hoje.getFullYear()}-12-31` };
        case "12meses":
            return { ini: iso(new Date(hoje.getFullYear(), hoje.getMonth() - 11, 1)), fim: fimDoMes(hoje.getFullYear(), hoje.getMonth()) };
        case "personalizado":
            if ($("#ti_data_inicial").val() && $("#ti_data_final").val()) return { ini: $("#ti_data_inicial").val(), fim: $("#ti_data_final").val() };
        // falls through
        default:
            return { ini: iso(new Date(hoje.getFullYear(), hoje.getMonth(), 1)), fim: fimDoMes(hoje.getFullYear(), hoje.getMonth()) };
    }
}

function parametros() {
    const { ini, fim } = periodo();
    const p = { data_inicial: ini, data_final: fim };
    if ($("#ti_filial").val()) p.filial = $("#ti_filial").val();
    return p;
}

function guardar() {
    try {
        sessionStorage.setItem(CHAVE, JSON.stringify({
            periodo: $("#ti_periodo").val(), ini: $("#ti_data_inicial").val(), fim: $("#ti_data_final").val(), filial: $("#ti_filial").val(),
        }));
    } catch (e) { /* armazenamento indisponível */ }
}

function lerSalvos() {
    try { return JSON.parse(sessionStorage.getItem(CHAVE) || "null") || {}; } catch (e) { return {}; }
}

function descreverFiltros() {
    return $("#ti_filial").val() ? [`Empresa: ${$("#ti_filial option:selected").text()}`] : [];
}

// ---------- Indicadores ----------

function kpi(icone, nome, valor, extra = "", cor = "") {
    return `<div class="kpi">
        <div class="kpi-topo"><span class="kpi-icone" aria-hidden="true"${cor ? ` style="background:${cor}"` : ""}><i class="fas ${icone}"></i></span><span class="kpi-titulo">${nome}</span></div>
        <div class="kpi-valor">${valor}</div>${extra ? `<div class="kpi-var">${extra}</div>` : ""}
    </div>`;
}
const linha = (texto) => `<div class="kpi-neutro">${texto}</div>`;

// sentido: "bom" (subir é melhor), "ruim" (subir é pior) ou "neutro"
function variacao(v, sentido = "neutro") {
    if (v === null || v === undefined) return `<span class="kpi-neutro">sem base no ${comparacao}</span>`;
    let classe = "kpi-neutro";
    if (v !== 0 && sentido !== "neutro") classe = (sentido === "bom" ? v > 0 : v < 0) ? "kpi-sobe" : "kpi-desce";
    return `<span class="${classe}">${v > 0 ? "▲" : v < 0 ? "▼" : "■"} ${num(Math.abs(v), 1)}% vs. ${comparacao}</span>`;
}

// Diferença em pontos percentuais (para indicadores que já são %)
function pontos(i, sentido) {
    if (i.diferenca === null || i.diferenca === undefined) return `<span class="kpi-neutro">sem base no ${comparacao}</span>`;
    const v = i.diferenca;
    let classe = "kpi-neutro";
    if (v !== 0) classe = (sentido === "bom" ? v > 0 : v < 0) ? "kpi-sobe" : "kpi-desce";
    return `<span class="${classe}">${v > 0 ? "▲" : v < 0 ? "▼" : "■"} ${num(Math.abs(v), 1)} ponto(s) vs. ${comparacao}</span>`;
}

function desenharKpis(d) {
    const p = d.posicao;
    $("#ti_kpis_hoje").html([
        kpi("fa-clipboard-list", "OPs em aberto", num(p.abertas, 0), linha(`${num(p.programadas, 0)} programada(s) · ${num(p.em_andamento, 0)} em andamento`) + linha(`quantidade a produzir: ${num(p.quantidade)}`)),
        kpi("fa-play-circle", "Em andamento", num(p.em_andamento, 0), linha(p.pausadas ? `${num(p.pausadas, 0)} pausada(s)` : "nenhuma pausada") + linha("com alguma operação iniciada"), COR.serie1),
        kpi("fa-exclamation-triangle", "Atrasadas", num(p.atrasadas, 0),
            linha(p.atraso_mais_antigo_dias !== null ? `a mais antiga venceu há ${num(p.atraso_mais_antigo_dias, 0)} dia(s)` : "previsão de término vencida")
            + (p.atrasadas_sem_inicio ? linha(`${num(p.atrasadas_sem_inicio, 0)} sem nenhuma operação iniciada`) : ""), p.atrasadas ? COR.atraso : ""),
        kpi("fa-bolt", "Urgentes", num(p.urgentes, 0), linha(p.urgentes_atrasadas ? `${num(p.urgentes_atrasadas, 0)} atrasada(s)` : "nenhuma atrasada")
            + (p.inicio_vencido ? linha(`${num(p.inicio_vencido, 0)} OP(s) com início vencido sem começar`) : "")),
    ].join(""));

    const r = d.producao;
    const anterior = (i, casas = 2) => linha(`${comparacao}: ${num(i.anterior, casas)}`);
    $("#ti_kpis_periodo").html([
        kpi("fa-flag-checkered", "OPs encerradas", num(r.encerradas.valor, 0), variacao(r.encerradas.variacao, "bom") + anterior(r.encerradas, 0)),
        kpi("fa-boxes", "Quantidade produzida", num(r.produzido.valor), variacao(r.produzido.variacao, "bom") + anterior(r.produzido), COR.serie1),
        kpi("fa-trash-alt", "Quantidade perdida", num(r.perdido.valor), variacao(r.perdido.variacao, "ruim") + anterior(r.perdido)
            + linha(r.perdido.de_abertas ? `${num(r.perdido.de_abertas)} em OPs ainda em aberto` : "inclui OPs em aberto apontadas no período"), COR.serie2),
        kpi("fa-percentage", "% de perda", r.perda_pct.valor === null ? "—" : pct(r.perda_pct.valor), pontos(r.perda_pct, "ruim") + linha("perdido ÷ (produzido + perdido)")),
        kpi("fa-calendar-check", "Encerradas no prazo", r.no_prazo_pct.valor === null ? "—" : pct(r.no_prazo_pct.valor), pontos(r.no_prazo_pct, "bom") + linha("término até a previsão")),
    ].join(""));
}

// ---------- Precisa de atenção ----------

// Com a tela de Ordens de produção, abre a OP; sem ela, o Painel de operações já filtrado pela OP
function linkOp(o) {
    if ($(".tela").data("tem-ordens") === 1) return { href: `${base()}/ppcp/production_orders/view/${o.codigo}`, attrs: "" };
    const aviso = $(".tela").attr("data-aviso-painel");
    if (aviso) return { href: "#", attrs: `data-sem-permissao="${escapar(aviso)}"` };
    return { href: `${base()}/ppcp/operations_panel`, attrs: `data-filtro-op="OP-${escapar(o.cod_producao)}"` };
}

function desenharAtencao(d) {
    const lista = d.atencao;
    $("#ti_atencao_total").text(lista.length >= d.atencao_limite ? `· as ${d.atencao_limite} primeiras (atrasadas e urgentes)` : "· OPs em aberto atrasadas ou urgentes");
    if (!lista.length) {
        $("#ti_atencao").html('<p class="text-muted p-3 mb-0"><i class="fas fa-check-circle text-success mr-1"></i> Nenhuma OP em aberto atrasada ou urgente.</p>');
        return;
    }
    const linhas = lista.map((o) => {
        const { href, attrs } = linkOp(o);
        const [rotulo, classe] = SITUACOES[o.situacao] || ["", "badge-light"];
        const progresso = o.operacoes ? Math.round((o.finalizadas / o.operacoes) * 100) : 0;
        const selos = [o.urgente ? '<span class="badge badge-warning"><i class="fas fa-bolt mr-1" aria-hidden="true"></i>Urgente</span>' : "",
            o.atrasada ? `<span class="badge badge-danger"><i class="fas fa-clock mr-1" aria-hidden="true"></i>Atrasada ${num(o.dias_atraso, 0)} dia(s)</span>` : ""].join(" ");
        return `<tr>
            <td><a href="${href}" ${attrs} class="grid-numero font-weight-bold ti-abrir">OP ${escapar(o.cod_producao)}</a><div class="grid-subtitulo">${selos}</div></td>
            <td class="ti-produto"><div class="grid-titulo">${escapar(o.produto_nome || `Produto ${o.produto}`)}</div><div class="grid-subtitulo">quantidade ${num(o.quantidade)}</div></td>
            <td class="grid-numero ${o.atrasada ? "ti-atraso" : ""}">${dataHoraBr(o.previsao)}</td>
            <td><span class="badge ${classe}">${rotulo}</span>${o.celula_atual ? `<div class="grid-subtitulo">${escapar(o.celula_atual)}</div>` : ""}</td>
            <td><div class="grid-subtitulo mb-1">${o.finalizadas} de ${o.operacoes} operações</div><div class="ti-progresso" role="img" aria-label="${progresso}% das operações finalizadas"><span style="width:${progresso}%"></span></div></td>
            <td class="text-right"><a href="${href}" ${attrs} class="btn btn-sm btn-outline-primary ti-abrir">${$(".tela").data("tem-ordens") === 1 ? "Abrir OP" : "Ver no painel"}</a></td>
        </tr>`;
    }).join("");
    $("#ti_atencao").html(`<table class="table table-sm mb-0 grid-padrao ti-tabela"><thead><tr><th>OP</th><th>Produto</th><th>Previsão de término</th><th>Situação</th><th>Andamento</th><th></th></tr></thead><tbody>${linhas}</tbody></table>`);
}

// ---------- Gráficos (Chart.js 2) ----------

function grafico(id, config) {
    if (graficos[id]) graficos[id].destroy();
    graficos[id] = new Chart(document.getElementById(id).getContext("2d"), config);
}

const eixoX = { gridLines: { display: false }, ticks: { maxRotation: 0, autoSkip: true, fontColor: COR.texto } };
const eixoY = (callback) => ({ gridLines: { color: COR.grade, drawBorder: false }, ticks: { beginAtZero: true, maxTicksLimit: 6, precision: 0, fontColor: COR.texto, callback } });
const rotuloMes = (m) => `${MESES[Number(m.slice(5, 7)) - 1]}/${m.slice(2, 4)}`;

function desenharMensal(d) {
    const m = d.mensal;
    grafico("ti_grafico_encerradas", {
        type: "bar",
        data: { labels: m.map((x) => rotuloMes(x.mes)), datasets: [{ label: "OPs encerradas", data: m.map((x) => x.encerradas), backgroundColor: COR.serie1, maxBarThickness: 28 }] },
        options: {
            maintainAspectRatio: false,
            legend: { display: false },
            tooltips: { mode: "index", intersect: false, callbacks: {
                label: (t) => `${num(t.yLabel, 0)} OP(s) encerrada(s)`,
                footer: (t) => {
                    const x = m[t[0].index];
                    return x.encerradas ? [`No prazo: ${num(x.no_prazo, 0)} (${pct((x.no_prazo / x.encerradas) * 100)})`] : [];
                },
            } },
            scales: { xAxes: [eixoX], yAxes: [eixoY((v) => num(v, 0))] },
        },
    });
    grafico("ti_grafico_producao", {
        type: "bar",
        data: {
            labels: m.map((x) => rotuloMes(x.mes)),
            datasets: [
                { label: "Produzido", data: m.map((x) => x.produzido), backgroundColor: COR.serie1, borderColor: "#fff", borderWidth: { top: 2 }, maxBarThickness: 28 },
                { label: "Perdido", data: m.map((x) => x.perdido), backgroundColor: COR.serie2, borderColor: "#fff", borderWidth: { bottom: 2 }, maxBarThickness: 28 },
            ],
        },
        options: {
            maintainAspectRatio: false,
            legend: { position: "top", align: "start", labels: { boxWidth: 12 } },
            tooltips: { mode: "index", intersect: false, callbacks: {
                label: (t, dd) => `${dd.datasets[t.datasetIndex].label}: ${num(t.yLabel)}`,
                footer: (t) => {
                    const x = m[t[0].index];
                    return x.produzido + x.perdido ? [`Perda: ${pct((x.perdido / (x.produzido + x.perdido)) * 100)}`] : [];
                },
            } },
            scales: { xAxes: [{ ...eixoX, stacked: true }], yAxes: [{ ...eixoY((v) => num(v, 0)), stacked: true }] },
        },
    });
}

// Barras horizontais com altura proporcional à quantidade de itens (lista longa não espreme as barras)
function barrasHorizontais(id, caixa, itens, valor, rotulo, tooltip, cor) {
    $(caixa).css("height", `${Math.max(240, itens.length * 34 + 60)}px`);
    grafico(id, {
        type: "horizontalBar",
        data: {
            labels: itens.map((x) => (x.nome.length > 30 ? x.nome.slice(0, 29) + "…" : x.nome)),
            datasets: [{ label: rotulo, data: itens.map(valor), backgroundColor: cor, maxBarThickness: 22 }],
        },
        options: {
            maintainAspectRatio: false,
            legend: { display: false },
            tooltips: { mode: "index", intersect: false, callbacks: { title: (t) => itens[t[0].index].nome, label: (t) => tooltip(itens[t.index]) } },
            scales: { xAxes: [{ ...eixoY((v) => num(v, 1)), gridLines: { color: COR.grade, drawBorder: false } }], yAxes: [{ gridLines: { display: false }, ticks: { fontSize: 11, fontColor: COR.texto } }] },
        },
    });
}

function desenharCelulas(d) {
    const c = d.celulas;
    if (!c.length) {
        if (graficos.ti_grafico_celulas) { graficos.ti_grafico_celulas.destroy(); delete graficos.ti_grafico_celulas; }
        $("#ti_caixa_celulas").css("height", "auto").html('<p class="text-muted mb-0">Nenhuma operação em aberto.</p><canvas id="ti_grafico_celulas" class="d-none"></canvas>');
        return;
    }
    if ($("#ti_grafico_celulas").hasClass("d-none")) $("#ti_caixa_celulas").html('<canvas id="ti_grafico_celulas" role="img" aria-label="Horas previstas por célula de trabalho"></canvas>');
    barrasHorizontais("ti_grafico_celulas", "#ti_caixa_celulas", c, (x) => x.horas, "Horas previstas",
        (x) => [`${num(x.horas, 1)} h previstas`, `${num(x.operacoes, 0)} operação(ões) em ${num(x.ops, 0)} OP(s)`, `${num(x.em_andamento, 0)} em andamento`,
            `${num(x.de_ops_atrasadas, 0)} de OPs atrasadas`], COR.serie1);
}

function desenharMotivos(d) {
    const m = d.motivos;
    if (!m.length) {
        if (graficos.ti_grafico_motivos) { graficos.ti_grafico_motivos.destroy(); delete graficos.ti_grafico_motivos; }
        $("#ti_caixa_motivos").css("height", "auto").html('<p class="text-muted mb-0">Nenhuma perda registrada no período.</p><canvas id="ti_grafico_motivos" class="d-none"></canvas>');
        return;
    }
    if ($("#ti_grafico_motivos").hasClass("d-none")) $("#ti_caixa_motivos").html('<canvas id="ti_grafico_motivos" role="img" aria-label="Registros de perda por motivo"></canvas>');
    barrasHorizontais("ti_grafico_motivos", "#ti_caixa_motivos", m, (x) => x.ocorrencias, "Registros de perda",
        (x) => [`${num(x.ocorrencias, 0)} registro(s) de perda`, `quantidade perdida: ${num(x.quantidade)}`, `${num(x.ops, 0)} OP(s)`], COR.serie2);
}

function desenharAviso(d) {
    const avisos = [];
    if (d.sem_empresa) avisos.push("Nenhuma empresa está liberada para você, então não há ordens de produção para mostrar (peça a liberação em Parâmetros > Colaboradores > Liberação de filial).");
    if (d.so_proprias) avisos.push("Você vê só as ordens de produção que criou. Para ver as de todos, peça a permissão \"Visualiza Todas as Produções\" (Aba PPCP > Cadastro > 400 - Lista de Operações, 400.12).");
    $("#ti_aviso").toggleClass("d-none", !avisos.length).html(avisos.map(escapar).join("<br>"));
}

// ---------- Carregar ----------

let pedido = 0;
async function carregar() {
    guardar();
    const params = new URLSearchParams(parametros());
    const meu = ++pedido;
    $("#ti_resumo").html('<i class="fas fa-spinner fa-spin mr-1"></i> Calculando…');
    let r;
    try {
        const resposta = await fetch(`${window.api_url}/analise_ppcp?${params}`, { headers: window.headers });
        r = { ok: resposta.ok, status: resposta.status, dados: await resposta.json().catch(() => null) };
    } catch (e) {
        r = { ok: false, status: 0, dados: null };
    }
    if (meu !== pedido) return;
    if (!r.ok) {
        const mensagem = (r.dados && r.dados.message) || "";
        $("#ti_resumo").text("");
        if (r.status === 403) {
            $("#ti_painel, #ti_aviso").addClass("d-none");
            $("#ti_sem_acesso").removeClass("d-none").html(mensagem);
        } else if (r.status === 422) {
            Swal.fire({ icon: "warning", title: "Revise o período", text: mensagem });
        } else {
            toastr["error"]("Não foi possível montar a tela inicial do PPCP. Tente novamente.");
        }
        return;
    }
    dados = r.dados;
    comparacao = (dados.comparado_com && dados.comparado_com.rotulo) || "mês anterior";
    $("#ti_sem_acesso").addClass("d-none");
    $("#ti_painel").removeClass("d-none");
    desenharAviso(dados);
    desenharKpis(dados);
    desenharAtencao(dados);
    desenharMensal(dados);
    desenharCelulas(dados);
    desenharMotivos(dados);
    $("#ti_periodo_texto").text(`· OPs encerradas de ${dataBr(dados.data_inicial)} a ${dataBr(dados.data_final)}`);
    $("#ti_resumo").text([`Encerradas de ${dataBr(dados.data_inicial)} a ${dataBr(dados.data_final)}`,
        `comparado com ${dataBr(dados.comparado_com.data_inicial)} a ${dataBr(dados.comparado_com.data_final)}`,
        `posição de ${dataBr(dados.hoje)}`, ...descreverFiltros()].join(" · "));
}

$(async function () {
    const salvos = lerSalvos();
    for (const [id, campo] of [["#ti_periodo", "periodo"], ["#ti_data_inicial", "ini"], ["#ti_data_final", "fim"]]) {
        if (salvos[campo]) $(id).val(salvos[campo]);
    }
    $("#ti_datas").toggleClass("d-none", $("#ti_periodo").val() !== "personalizado");

    // /empresa/ já devolve só as empresas liberadas para o usuário (supervisor vê todas)
    try {
        const empresas = await api_get("/empresa/", { situacao: "A" });
        const lista = Array.isArray(empresas) ? empresas : (empresas && empresas.data) || [];
        $("#ti_filial").append(lista.map((e) => `<option value="${e.codigo}">${e.codigo} - ${escapar(e.nome_fantasia || e.nome_reduz || e.razao_social || "")}</option>`).join(""));
        if (salvos.filial && $(`#ti_filial option[value="${salvos.filial}"]`).length) $("#ti_filial").val(salvos.filial);
    } catch (e) { /* segue com "Todas as minhas" */ }

    $("#ti_periodo").on("change", () => {
        $("#ti_datas").toggleClass("d-none", $("#ti_periodo").val() !== "personalizado");
        if ($("#ti_periodo").val() !== "personalizado") carregar();
    });
    $("#ti_data_inicial, #ti_data_final, #ti_filial").on("change", carregar);
    $("#ti_limpar").on("click", () => {
        $("#ti_periodo").val("mes");
        $("#ti_datas").addClass("d-none");
        $("#ti_filial").val("");
        carregar();
    });
    // Sem a tela de Ordens de produção: o Painel de operações abre filtrado pela OP
    $(document).on("click", "a.ti-abrir[data-filtro-op]", function () {
        try { sessionStorage.setItem("ppcp_painel_filtro_op", $(this).data("filtro-op")); } catch (e) { /* segue sem filtro */ }
    });
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const params = new URLSearchParams({ ...parametros(), filtros_texto: descreverFiltros().join(" · ") });
        const url = `${base()}/ppcp/home/exportar/${$(this).data("formato")}?${params}`;
        if ($(this).data("formato") === "pdf") window.open(url, "_blank");
        else location.href = url;
    });

    carregar();
});

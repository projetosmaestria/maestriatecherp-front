import { corParaHex } from "../general/status/utils/cores.js";
import { abrirTelaFiltrada } from "../helpers/acoes_registro.js";

/*
 * CRM > Painel do CRM (tela inicial do módulo; GET /crm_painel): o que pede atenção hoje (retornos de leads, leads
 * vencidos e sem vendedor, oportunidades com o término vencido, minhas tarefas), os números do período (leads novos,
 * conversão, oportunidades abertas, novas e encerradas), os funis por fase, a evolução de 6 meses e as listas do dia.
 * Filtros (período, visão e estratégia) guardados na sessão do navegador. Bloco sem permissão (191.01 leads, 190.01
 * oportunidades) aparece com cadeado e o clique mostra o caminho da liberação, que vem da API.
 * Os indicadores de atenção abrem a listagem já filtrada (filtro avançado gravado na sessão do navegador).
 */

const CHAVE = "crm_painel_filtros";
const PADRAO = { periodo: "30", pessoa: "", estrategia: "" };
const base = () => window.base_url || "";
const escapar = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const inteiro = (v) => Number(v || 0).toLocaleString("pt-BR");
const brl = (v) => "R$ " + Number(v || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const brlCurto = (v) => {
    const n = Number(v || 0);
    if (Math.abs(n) >= 1e6) return "R$ " + (n / 1e6).toLocaleString("pt-BR", { maximumFractionDigits: 1 }) + " mi";
    if (Math.abs(n) >= 1e3) return "R$ " + (n / 1e3).toLocaleString("pt-BR", { maximumFractionDigits: 1 }) + " mil";
    return brl(n);
};
const percentual = (v) => `${Number(v || 0).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`;
const dataBr = (v) => (v ? String(v).slice(0, 10).split("-").reverse().join("/") : "");
const dataHoraBr = (v) => (v ? `${dataBr(v)}${String(v).length > 10 ? ` ${String(v).slice(11, 16)}` : ""}` : "");
const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const COR = { principal: "#375265", lead: "#2563eb", convertido: "#15803d", oportunidade: "#375265", encerrada: "#b45309", alerta: "#b91c1c", aviso: "#b45309", ok: "#15803d", neutro: "#64748b" };
const COR_PROBABILIDADE = { QUENTE: "#b91c1c", MEDIA: "#d97706", FRIA: "#2563eb" };
const PROBABILIDADE = { QUENTE: "Quente", MEDIA: "Média", FRIA: "Fria" };
const corDaFase = (cor, padrao) => (Number(cor) ? corParaHex(cor) : padrao);
const encurtar = (t, n = 26) => (String(t).length > n ? String(t).slice(0, n - 1) + "…" : String(t));

let dados = null;
let pedido = 0;
const graficos = {};

// ---------- Filtros ----------

const filtros = () => ({ periodo: $("#pc_periodo").val() || PADRAO.periodo, pessoa: $("#pc_pessoa").val() || "", estrategia: $("#pc_estrategia").val() || "" });

function guardar() {
    try { sessionStorage.setItem(CHAVE, JSON.stringify(filtros())); } catch (e) { /* armazenamento indisponível */ }
}

function lerSalvos() {
    try { return { ...PADRAO, ...(JSON.parse(sessionStorage.getItem(CHAVE) || "null") || {}) }; } catch (e) { return { ...PADRAO }; }
}

/** Grava o valor no select (os botões do seletor segmentado acompanham sozinhos; valor inválido volta ao primeiro). */
function definir(seletor, valor) {
    const $s = $(seletor);
    $s.val(valor);
    if ($s.val() === null) $s.val($s.find("option").first().val());
}

// ---------- Peças ----------

function grafico(id, config) {
    if (graficos[id]) graficos[id].destroy();
    const el = document.getElementById(id);
    if (el) graficos[id] = new Chart(el.getContext("2d"), config);
}

const cadeado = () => '<span class="pc-cadeado" title="Sem permissão"><i class="fas fa-lock" aria-hidden="true"></i><span class="sr-only">Sem permissão</span></span>';

/** Indicador: clicável quando tem ação (data-acao) ou aviso de permissão (data-sem-permissao). */
function kpi({ icone, nome, valor, extra = "", cor = "", classeExtra = "kpi-neutro", acao = "", bloqueio = "" }) {
    const miolo = `
        <div class="kpi-topo"><span class="kpi-icone" aria-hidden="true"${cor ? ` style="background:${cor}"` : ""}><i class="fas ${icone}"></i></span><span class="kpi-titulo">${nome}</span></div>
        <div class="kpi-valor">${bloqueio ? cadeado() : valor}</div>${extra && !bloqueio ? `<div class="kpi-var ${classeExtra}">${extra}</div>` : ""}`;
    if (bloqueio) return `<button type="button" class="kpi" data-sem-permissao="${escapar(bloqueio)}">${miolo}</button>`;
    if (acao) return `<button type="button" class="kpi" data-acao="${acao}" title="Abrir a lista">${miolo}</button>`;
    return `<div class="kpi">${miolo}</div>`;
}

function variacao(v, anterior) {
    if (v === null || v === undefined) return { texto: anterior ? "" : "sem registros no período anterior", classe: "kpi-neutro" };
    const sinal = v > 0 ? "+" : "";
    return { texto: `${sinal}${percentual(v)} sobre o período anterior (${inteiro(anterior)})`, classe: v > 0 ? "kpi-sobe" : v < 0 ? "kpi-desce" : "kpi-neutro" };
}

const bloqueado = (mensagem) => `<div class="pc-bloqueado"><p class="mb-2"><i class="fas fa-lock fa-lg" aria-hidden="true"></i></p>
    <button type="button" class="btn btn-sm btn-outline-secondary" data-sem-permissao="${escapar(mensagem)}">Sem permissão: ver como liberar</button></div>`;
const vazio = (texto) => `<div class="pc-vazio">${escapar(texto)}</div>`;

/** Barras em HTML (rótulo, valor à direita e a barra proporcional ao maior). */
function barras(itens, { valor, texto, cor }) {
    if (!itens.length) return "";
    const maior = Math.max(...itens.map(valor), 0);
    return `<div class="pc-barras">${itens.map((i) => `
        <div>
            <div class="pc-barra-topo"><span>${escapar(i.rotulo)}</span><span>${texto(i)}</span></div>
            <div class="pc-barra" aria-hidden="true"><span style="width:${maior > 0 ? Math.max((valor(i) / maior) * 100, valor(i) > 0 ? 2 : 0) : 0}%;background:${cor(i)}"></span></div>
        </div>`).join("")}</div>`;
}

function lista(itens, desenhar, textoVazio) {
    return itens.length ? `<ul class="pc-lista">${itens.map(desenhar).join("")}</ul>` : vazio(textoVazio);
}

// ---------- Desenho ----------

function desenharAtencao(d) {
    const l = d.leads;
    const o = d.oportunidades;
    const t = d.tarefas;
    const alerta = (n) => (n > 0 ? COR.alerta : COR.ok);
    const cartoes = [];
    if (l.bloqueado) {
        cartoes.push(kpi({ icone: "fa-user-clock", nome: "Leads", bloqueio: l.mensagem }));
    } else {
        cartoes.push(
            kpi({ icone: "fa-phone", nome: "Retornos de leads atrasados", valor: inteiro(l.retornos_atrasados), extra: `${inteiro(l.retornos_hoje)} para hoje`, cor: alerta(l.retornos_atrasados), acao: "retornos" }),
            kpi({ icone: "fa-hourglass-end", nome: "Leads vencidos", valor: inteiro(l.vencidos), extra: "em aberto com o vencimento passado", cor: alerta(l.vencidos), acao: "vencidos" }),
            kpi({ icone: "fa-user-slash", nome: "Leads sem vendedor", valor: inteiro(l.sem_vendedor), extra: "em aberto, à espera de atribuição", cor: l.sem_vendedor > 0 ? COR.aviso : COR.ok, acao: "sem_vendedor" }),
        );
    }
    if (o.bloqueado) {
        cartoes.push(kpi({ icone: "fa-handshake", nome: "Oportunidades", bloqueio: o.mensagem }));
    } else {
        cartoes.push(kpi({ icone: "fa-calendar-times", nome: "Oportunidades com o término vencido", valor: inteiro(o.atrasadas), extra: brl(o.valor_atrasado), cor: alerta(o.atrasadas), acao: "atrasadas" }));
    }
    if (t.disponivel) {
        cartoes.push(kpi({ icone: "fa-tasks", nome: "Minhas tarefas atrasadas", valor: inteiro(t.atrasadas), extra: `${inteiro(t.abertas)} em aberto · ${inteiro(t.hoje)} para hoje`, cor: alerta(t.atrasadas), acao: "tarefas" }));
    }
    $("#pc_atencao").html(cartoes.join(""));
}

function desenharKpis(d) {
    const l = d.leads;
    const o = d.oportunidades;
    const cartoes = [];
    if (!l.bloqueado) {
        const v = variacao(l.novos_variacao, l.novos_anterior);
        cartoes.push(
            kpi({ icone: "fa-user-plus", nome: "Leads novos", valor: inteiro(l.novos), extra: v.texto, classeExtra: v.classe, cor: COR.lead }),
            kpi({ icone: "fa-user-check", nome: "Conversão dos leads novos", valor: l.taxa_conversao === null ? "—" : percentual(l.taxa_conversao), extra: `${inteiro(l.novos_convertidos)} de ${inteiro(l.novos)} já viraram clientes`, cor: COR.convertido }),
            kpi({ icone: "fa-users", nome: "Leads em aberto", valor: inteiro(l.abertos), extra: `${inteiro(l.quentes)} quente(s)`, cor: COR.lead }),
        );
    }
    if (!o.bloqueado) {
        const v = variacao(o.novas_variacao, o.novas_anterior);
        cartoes.push(
            kpi({ icone: "fa-hand-holding-usd", nome: "Valor em negociação", valor: brlCurto(o.valor_aberto), extra: `${inteiro(o.abertas)} oportunidade(s) em aberto · média ${brlCurto(o.ticket_medio)}`, cor: COR.oportunidade }),
            kpi({ icone: "fa-handshake", nome: "Oportunidades novas", valor: inteiro(o.novas), extra: [brlCurto(o.valor_novas), v.texto].filter(Boolean).join(" · "), classeExtra: v.classe, cor: COR.oportunidade }),
            kpi({ icone: "fa-flag-checkered", nome: "Oportunidades encerradas", valor: inteiro(o.encerradas), extra: brlCurto(o.valor_encerradas), cor: COR.encerrada }),
        );
    }
    $("#pc_kpis").html(cartoes.join("")).toggleClass("d-none", !cartoes.length);
    $("#pc_titulo_periodo").text(`No período · ${dataBr(d.periodo.de)} a ${dataBr(d.periodo.ate)}`).toggleClass("d-none", !cartoes.length);
}

function barrasHorizontais(id, itens, { valores, cores, rotuloValor, eixo }) {
    grafico(id, {
        type: "horizontalBar",
        data: { labels: itens.map((x) => encurtar(x.rotulo)), datasets: [{ data: valores, backgroundColor: cores, maxBarThickness: 26 }] },
        options: {
            maintainAspectRatio: false, legend: { display: false },
            tooltips: { callbacks: { title: (t) => itens[t[0].index].rotulo, label: (t) => rotuloValor(itens[t.index]) } },
            scales: { xAxes: [{ ticks: { beginAtZero: true, ...eixo } }], yAxes: [{ ticks: { fontSize: 11 } }] },
        },
    });
}

/** Devolve o canvas ao card (depois de um bloqueio ou de "sem dados") e informa se há o que desenhar. */
function prepararGrafico(seletorCard, idCanvas, rotulo, { bloqueio = "", semDados = "" }) {
    if (graficos[idCanvas]) { graficos[idCanvas].destroy(); delete graficos[idCanvas]; }
    if (bloqueio) { $(seletorCard).html(bloqueado(bloqueio)); return false; }
    if (semDados) { $(seletorCard).html(vazio(semDados)); return false; }
    $(seletorCard).html(`<div class="pc-grafico"><canvas id="${idCanvas}" role="img" aria-label="${escapar(rotulo)}"></canvas></div>`);
    return true;
}

function desenharGraficos(d) {
    const l = d.leads;
    const o = d.oportunidades;

    const fasesOp = o.bloqueado ? [] : o.por_fase;
    if (prepararGrafico("#pc_op_fase", "pc_grafico_op_fase", "Valor das oportunidades em aberto por fase",
        { bloqueio: o.bloqueado ? o.mensagem : "", semDados: fasesOp.length ? "" : "Nenhuma oportunidade em aberto." })) {
        barrasHorizontais("pc_grafico_op_fase", fasesOp, {
            valores: fasesOp.map((f) => f.total), cores: fasesOp.map((f) => corDaFase(f.cor, COR.oportunidade)),
            rotuloValor: (f) => `${brl(f.total)} · ${inteiro(f.quantidade)} oportunidade(s)`,
            eixo: { callback: (v) => brlCurto(v) },
        });
    }

    const fasesLead = l.bloqueado ? [] : l.por_fase;
    if (prepararGrafico("#pc_lead_fase", "pc_grafico_lead_fase", "Quantidade de leads em aberto por fase",
        { bloqueio: l.bloqueado ? l.mensagem : "", semDados: fasesLead.length ? "" : "Nenhum lead em aberto." })) {
        barrasHorizontais("pc_grafico_lead_fase", fasesLead, {
            valores: fasesLead.map((f) => f.quantidade), cores: fasesLead.map((f) => corDaFase(f.cor, COR.lead)),
            rotuloValor: (f) => `${inteiro(f.quantidade)} lead(s)`, eixo: { precision: 0 },
        });
    }

    const origens = l.bloqueado ? [] : l.por_origem;
    if (prepararGrafico("#pc_lead_origem", "pc_grafico_origem", "Leads novos e convertidos por mídia",
        { bloqueio: l.bloqueado ? l.mensagem : "", semDados: origens.length ? "" : "Nenhum lead novo no período." })) {
        grafico("pc_grafico_origem", {
            type: "horizontalBar",
            data: {
                labels: origens.map((x) => encurtar(x.rotulo, 22)),
                datasets: [
                    { label: "Leads novos", data: origens.map((x) => x.quantidade), backgroundColor: COR.lead, maxBarThickness: 16 },
                    { label: "Já convertidos", data: origens.map((x) => x.convertidos), backgroundColor: COR.convertido, maxBarThickness: 16 },
                ],
            },
            options: {
                maintainAspectRatio: false, legend: { position: "top", align: "start" },
                tooltips: { mode: "index", intersect: false, callbacks: { title: (t) => origens[t[0].index].rotulo } },
                scales: { xAxes: [{ ticks: { beginAtZero: true, precision: 0 } }], yAxes: [{ ticks: { fontSize: 11 } }] },
            },
        });
    }

    const ev = d.evolucao;
    const series = [];
    if (!l.bloqueado) {
        series.push({ label: "Leads novos", data: ev.map((x) => x.leads_novos), backgroundColor: COR.lead },
            { label: "Leads convertidos", data: ev.map((x) => x.leads_convertidos), backgroundColor: COR.convertido });
    }
    if (!o.bloqueado) {
        series.push({ label: "Oportunidades novas", data: ev.map((x) => x.oportunidades_novas), backgroundColor: COR.oportunidade },
            { label: "Oportunidades encerradas", data: ev.map((x) => x.oportunidades_encerradas), backgroundColor: COR.encerrada });
    }
    grafico("pc_grafico_evolucao", {
        type: "bar",
        data: { labels: ev.map((x) => `${MESES[Number(x.mes.slice(5, 7)) - 1]}/${x.mes.slice(2, 4)}`), datasets: series },
        options: {
            maintainAspectRatio: false, legend: { position: "top", align: "start" },
            tooltips: { mode: "index", intersect: false },
            scales: { yAxes: [{ ticks: { beginAtZero: true, precision: 0 } }], xAxes: [{ ticks: { fontSize: 11 } }] },
        },
    });
}

function desenharQuebras(d) {
    const o = d.oportunidades;
    if (o.bloqueado) {
        $("#pc_colaboradores, #pc_probabilidades, #pc_status").html(bloqueado(o.mensagem));
        return;
    }
    const valorQtd = (i) => `${brlCurto(i.total)} · ${inteiro(i.quantidade)}`;
    $("#pc_colaboradores").html(barras(o.por_colaborador, { valor: (i) => i.total, texto: valorQtd, cor: () => COR.oportunidade }) || vazio("Nenhuma oportunidade em aberto."));
    const probabilidades = o.por_probabilidade.filter((p) => p.quantidade > 0);
    $("#pc_probabilidades").html(barras(probabilidades, { valor: (i) => i.total, texto: valorQtd, cor: (i) => COR_PROBABILIDADE[i.valor] || COR.neutro }) || vazio("Nenhuma oportunidade em aberto."));
    $("#pc_status").html(barras(o.por_status, { valor: (i) => i.quantidade, texto: (i) => `${inteiro(i.quantidade)} · ${brlCurto(i.total)}`, cor: (i) => corDaFase(i.cor, COR.encerrada) })
        || vazio("Nenhuma oportunidade encerrada no período."));
}

function desenharListas(d) {
    const l = d.leads;
    const o = d.oportunidades;
    const t = d.tarefas;
    const selo = (p) => (PROBABILIDADE[p] ? ` · ${PROBABILIDADE[p]}` : "");

    $("#pc_proximas").html(o.bloqueado ? bloqueado(o.mensagem) : lista(o.proximas, (x) => `
        <li><a href="${base()}/crm/oportunidades/view/${x.codigo}">
            <span class="pc-item"><span class="grid-titulo">${escapar(x.descricao || `Oportunidade nº ${x.codigo}`)}</span>
                <span class="grid-subtitulo">${escapar([x.cliente, x.fase].filter(Boolean).join(" · "))}${selo(x.probabilidade)}</span></span>
            <span class="pc-lado"><span class="grid-numero d-block">${brlCurto(x.total)}</span>
                <small class="${x.atrasada === "S" ? "pc-atraso" : "text-muted"}">${x.atrasada === "S" ? "venceu em " : ""}${dataBr(x.previsao)}</small></span>
        </a></li>`, "Nenhuma oportunidade em aberto com previsão de término."));

    $("#pc_retornos").html(l.bloqueado ? bloqueado(l.mensagem) : lista(l.retornos, (x) => `
        <li><a href="${base()}/crm/leads/view/${x.codigo}">
            <span class="pc-item"><span class="grid-titulo">${escapar(x.nome || `Lead nº ${x.codigo}`)}</span>
                <span class="grid-subtitulo">Lead nº ${x.codigo}${selo(x.probabilidade)}</span></span>
            <span class="pc-lado"><small class="${x.atrasado === "S" ? "pc-atraso" : "text-muted"}">${x.atrasado === "S" ? "atrasado · " : ""}${dataHoraBr(x.retorno)}</small></span>
        </a></li>`, "Nenhum retorno pendente até hoje."));

    $("#pc_tarefas").html(!t.disponivel ? vazio("As tarefas do CRM ainda não estão disponíveis nesta base.") : lista(t.proximas, (x) => `
        <li><a href="${base()}/${x.link}">
            <span class="pc-item"><span class="grid-titulo">${escapar(x.titulo)}</span><span class="grid-subtitulo">${escapar(x.origem)}</span></span>
            <span class="pc-lado"><small class="${x.atrasada === "S" ? "pc-atraso" : "text-muted"}">${x.prazo ? `${x.atrasada === "S" ? "atrasada · " : ""}${dataBr(x.prazo)}` : "sem prazo"}</small></span>
        </a></li>`, "Você não tem tarefas do CRM em aberto."));
}

function desenharResumo(d) {
    const partes = [`Últimos ${d.periodo.dias} dias`];
    if (d.filtros.pessoa === "eu") partes.push("só os meus");
    if (d.filtros.estrategia) partes.push(`Estratégia: ${$("#pc_estrategia option:selected").text().trim()}`);
    $("#pc_resumo").text(partes.join(" · "));
    $("#pc_nota").text("Lead em aberto: não convertido e fora de fase que encerra a estratégia. Oportunidade em aberto: sem término efetivo, fora de fase e de status que encerram. "
        + "Os números seguem o que você pode ver (leads de outros colaboradores, leads vencidos e empresas liberadas). \"Precisa de atenção\" e as listas não dependem do período.");
}

function preencherEstrategias(d) {
    const atual = $("#pc_estrategia").val() || lerSalvos().estrategia || "";
    $("#pc_estrategia").html('<option value="">Todas</option>' + d.estrategias.map((e) => `<option value="${e.codigo}">${escapar(e.nome)}</option>`).join(""));
    $("#pc_estrategia").val(d.filtros.estrategia ? String(d.filtros.estrategia) : "");
    if (atual && !d.filtros.estrategia) guardar();
}

// ---------- Carga ----------

async function carregar() {
    guardar();
    const meu = ++pedido;
    $("#pc_resumo").html('<i class="fas fa-spinner fa-spin mr-1"></i> Calculando…');
    const params = new URLSearchParams(Object.fromEntries(Object.entries(filtros()).filter(([, v]) => v !== "")));
    let r;
    try {
        const resposta = await fetch(`${window.api_url}/crm_painel?${params}`, { headers: window.headers });
        r = { ok: resposta.ok, dados: await resposta.json().catch(() => null) };
    } catch (e) {
        r = { ok: false, dados: null };
    }
    if (meu !== pedido) return;
    if (!r.ok || !r.dados) {
        $("#pc_resumo").text("");
        toastr["error"]((r.dados && r.dados.message) || "Não foi possível carregar o painel do CRM. Tente novamente.");
        return;
    }
    dados = r.dados;
    $("#pc_painel").removeClass("d-none");
    preencherEstrategias(dados);
    desenharResumo(dados);
    desenharAtencao(dados);
    desenharKpis(dados);
    desenharGraficos(dados);
    desenharQuebras(dados);
    desenharListas(dados);
}

// ---------- Ações dos indicadores ----------

const CONDICOES = {
    retornos: { chave: "crm_leads", rota: "crm/leads", condicao: { op: "E", itens: [{ campo: "data_retorno", operador: "mais_de_dias", valor: 0 }, { campo: "retorno_concluido", operador: "nao" }, { campo: "convertido", operador: "nao" }, { campo: "encerrado", operador: "nao" }] } },
    vencidos: { chave: "crm_leads", rota: "crm/leads", condicao: { op: "E", itens: [{ campo: "vencido", operador: "sim" }, { campo: "convertido", operador: "nao" }, { campo: "encerrado", operador: "nao" }] } },
    sem_vendedor: { chave: "crm_leads", rota: "crm/leads", condicao: { op: "E", itens: [{ campo: "vendedor", operador: "vazio" }, { campo: "convertido", operador: "nao" }, { campo: "encerrado", operador: "nao" }] } },
    atrasadas: { chave: "crm_oportunidades", rota: "crm/oportunidades", condicao: { op: "E", itens: [{ campo: "atrasada", operador: "sim" }] } },
};

function abrir(acao) {
    if (acao === "tarefas") { location.href = `${base()}/project/my_tasks`; return; }
    const destino = CONDICOES[acao];
    if (!destino) return;
    const estrategia = dados && dados.filtros.estrategia ? { estrategia: String(dados.filtros.estrategia) } : null;
    abrirTelaFiltrada({ ...destino, filtros: estrategia });
}

$(function () {
    const salvos = lerSalvos();
    definir("#pc_periodo", salvos.periodo);
    definir("#pc_pessoa", salvos.pessoa);
    if (salvos.estrategia) $("#pc_estrategia").append(`<option value="${escapar(salvos.estrategia)}" selected></option>`);

    $("#pc_periodo, #pc_pessoa, #pc_estrategia").on("change", () => carregar());
    $("#pc_atualizar").on("click", () => carregar());
    $("#pc_limpar").on("click", () => {
        definir("#pc_periodo", PADRAO.periodo);
        definir("#pc_pessoa", PADRAO.pessoa);
        $("#pc_estrategia").val("");
        carregar();
    });
    $("#pc_atencao").on("click", "[data-acao]", function () { abrir($(this).data("acao")); });
    carregar();
});

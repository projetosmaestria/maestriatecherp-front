import { api_get } from "../helpers/api/get.js";
import { abrirExportacao } from "../helpers/exportacao.js";

/*
 * CRM e BI > PPCP > Ordens de produção (GET /analise_ordens_producao, /lista e /:id/operacoes).
 * OPs do período (pela data de início ou pela previsão de término): indicadores comparados com o período anterior,
 * operações por etapa e situação (barras empilhadas, com as finalizadas opcionais), abertas × encerradas e a lista
 * das OPs, que se expande nas operações (carregadas ao abrir), com "Carregar mais".
 */

const CHAVE = "analise_ordens_producao_filtros";
const base = () => window.base_url || "";
const escapar = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const num = (v, casas = 2) => Number(v || 0).toLocaleString("pt-BR", { maximumFractionDigits: casas });
const p2 = (n) => String(n).padStart(2, "0");
const iso = (d) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
const dataBr = (v) => (v ? String(v).slice(0, 10).split("-").reverse().join("/") : "");
const dataHoraBr = (v) => (v ? `${dataBr(v)} ${String(v).slice(11, 16)}` : "");
// Paleta categórica validada (azul, laranja, aqua) e cinza neutro para "não iniciada"; vermelho só para atraso
const COR = { em_andamento: "#2a78d6", pausada: "#eb6834", nao_iniciada: "#9ca3af", finalizada: "#1baf7a", aberta: "#2a78d6", encerrada: "#1baf7a", atraso: "#b91c1c", grade: "rgba(0,0,0,.06)", texto: "#4b5563" };
const SITUACOES_OPERACAO = [
    ["em_andamento", "Em andamento", "badge-primary"],
    ["pausada", "Pausada", "badge-warning"],
    ["nao_iniciada", "Não iniciada", "badge-light border"],
    ["finalizada", "Finalizada", "badge-success"],
];
const POR_PAGINA = 30;

const graficos = {};
let dados = null;
let comparacao = "mês anterior";

// ---------- Filtros ----------

function periodo() {
    const hoje = new Date();
    const fimDoMes = (a, m) => iso(new Date(a, m + 1, 0));
    switch ($("#op_periodo").val()) {
        case "mes_anterior":
            return { ini: iso(new Date(hoje.getFullYear(), hoje.getMonth() - 1, 1)), fim: fimDoMes(hoje.getFullYear(), hoje.getMonth() - 1) };
        case "ano":
            return { ini: `${hoje.getFullYear()}-01-01`, fim: `${hoje.getFullYear()}-12-31` };
        case "12meses":
            return { ini: iso(new Date(hoje.getFullYear(), hoje.getMonth() - 11, 1)), fim: fimDoMes(hoje.getFullYear(), hoje.getMonth()) };
        case "personalizado":
            if ($("#op_data_inicial").val() && $("#op_data_final").val()) return { ini: $("#op_data_inicial").val(), fim: $("#op_data_final").val() };
        // falls through
        default:
            return { ini: iso(new Date(hoje.getFullYear(), hoje.getMonth(), 1)), fim: fimDoMes(hoje.getFullYear(), hoje.getMonth()) };
    }
}

function parametros() {
    const { ini, fim } = periodo();
    const p = { data_inicial: ini, data_final: fim, data_base: $("#op_data_base").val() };
    if ($("#op_situacao").val()) p.situacao = $("#op_situacao").val();
    if ($("#op_filial").val()) p.filial = $("#op_filial").val();
    return p;
}

function guardar() {
    try {
        sessionStorage.setItem(CHAVE, JSON.stringify({
            periodo: $("#op_periodo").val(), ini: $("#op_data_inicial").val(), fim: $("#op_data_final").val(), data_base: $("#op_data_base").val(),
            situacao: $("#op_situacao").val(), filial: $("#op_filial").val(), finalizadas: $("#op_finalizadas").is(":checked"),
        }));
    } catch (e) { /* armazenamento indisponível */ }
}

function lerSalvos() {
    try { return JSON.parse(sessionStorage.getItem(CHAVE) || "null") || {}; } catch (e) { return {}; }
}

function descreverFiltros() {
    return [["Situação", "#op_situacao"], ["Empresa", "#op_filial"]]
        .filter(([, id]) => $(id).val()).map(([rotulo, id]) => `${rotulo}: ${$(`${id} option:selected`).text()}`);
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

function desenharKpis(d) {
    const r = d.resumo;
    const anterior = (i) => linha(`${comparacao}: ${num(i.anterior)}`);
    $("#op_kpis").html([
        kpi("fa-clipboard-list", "Ordens de produção", num(r.ordens.valor, 0), variacao(r.ordens.variacao) + anterior(r.ordens)
            + linha(`${num(r.abertas, 0)} aberta(s) · ${num(r.encerradas, 0)} encerrada(s)`)),
        kpi("fa-boxes", "Quantidade a produzir", num(r.a_produzir.valor), variacao(r.a_produzir.variacao) + anterior(r.a_produzir)),
        kpi("fa-check-double", "Quantidade produzida", num(r.produzida.valor), variacao(r.produzida.variacao, "bom") + anterior(r.produzida)
            + linha(r.produzida_pct === null ? "das OPs encerradas" : `${num(r.produzida_pct, 1)}% do total a produzir (OPs encerradas)`), COR.finalizada),
        kpi("fa-exclamation-triangle", "OPs em atraso", num(r.atrasadas.valor, 0), variacao(r.atrasadas.variacao, "ruim") + anterior(r.atrasadas)
            + linha(r.urgentes ? `${num(r.urgentes, 0)} urgente(s) em aberto` : "previsão de término vencida"), r.atrasadas.valor ? COR.atraso : ""),
    ].join(""));
}

// ---------- Gráficos (Chart.js 2) ----------

function grafico(id, config) {
    if (graficos[id]) graficos[id].destroy();
    graficos[id] = new Chart(document.getElementById(id).getContext("2d"), config);
}

function desenharEtapas(d) {
    const itens = d.por_operacao;
    const series = SITUACOES_OPERACAO.filter(([chave]) => chave !== "finalizada" || d.finalizadas);
    if (!itens.length) {
        if (graficos.op_grafico_etapas) { graficos.op_grafico_etapas.destroy(); delete graficos.op_grafico_etapas; }
        $("#op_caixa_etapas").css("height", "auto").html('<p class="text-muted mb-0">Nenhuma operação nas OPs do período' + (d.finalizadas ? "." : " (fora as finalizadas).") + '</p><canvas id="op_grafico_etapas" class="d-none"></canvas>');
        return;
    }
    if ($("#op_grafico_etapas").hasClass("d-none")) $("#op_caixa_etapas").html('<canvas id="op_grafico_etapas" role="img" aria-label="Operações por etapa e situação"></canvas>');
    $("#op_caixa_etapas").css("height", `${Math.max(260, itens.length * 30 + 80)}px`);
    grafico("op_grafico_etapas", {
        type: "horizontalBar",
        data: {
            labels: itens.map((x) => (x.nome.length > 32 ? x.nome.slice(0, 31) + "…" : x.nome)),
            datasets: series.map(([chave, rotulo]) => ({
                label: rotulo, data: itens.map((x) => x[chave]), backgroundColor: COR[chave], borderColor: "#fff", borderWidth: 1, maxBarThickness: 20,
            })),
        },
        options: {
            maintainAspectRatio: false,
            legend: { position: "top", align: "start", labels: { boxWidth: 12 } },
            tooltips: { mode: "index", intersect: false, filter: (t) => Number(t.xLabel) > 0, callbacks: {
                title: (t) => itens[t[0].index].nome,
                label: (t, dd) => `${dd.datasets[t.datasetIndex].label}: ${num(t.xLabel, 0)}`,
                footer: (t) => [`Total: ${num(series.reduce((s, [k]) => s + itens[t[0].index][k], 0), 0)} operação(ões)`],
            } },
            scales: {
                xAxes: [{ stacked: true, gridLines: { color: COR.grade, drawBorder: false }, ticks: { beginAtZero: true, precision: 0, maxTicksLimit: 6, fontColor: COR.texto } }],
                yAxes: [{ stacked: true, gridLines: { display: false }, ticks: { fontSize: 11, fontColor: COR.texto } }],
            },
        },
    });
}

function desenharSituacao(d) {
    const s = d.por_situacao;
    const total = s.reduce((t, x) => t + x.ordens, 0);
    grafico("op_grafico_situacao", {
        type: "doughnut",
        data: {
            labels: s.map((x) => `${x.nome}: ${num(x.ordens, 0)}${total ? ` (${num((x.ordens / total) * 100, 1)}%)` : ""}`),
            datasets: [{ data: s.map((x) => x.ordens), backgroundColor: [COR.aberta, COR.encerrada], borderColor: "#fff", borderWidth: 2 }],
        },
        options: {
            maintainAspectRatio: false,
            cutoutPercentage: 60,
            legend: { position: "bottom", labels: { boxWidth: 12 } },
            tooltips: { callbacks: { label: (i) => `${s[i.index].nome}: ${num(s[i.index].ordens, 0)} OP(s)${total ? ` · ${num((s[i.index].ordens / total) * 100, 1)}%` : ""}` } },
        },
    });
}

function desenharAviso(d) {
    const avisos = [];
    if (d.sem_empresa) avisos.push("Nenhuma empresa está liberada para você, então não há ordens de produção para mostrar (peça a liberação em Parâmetros > Colaboradores > Liberação de filial).");
    if (d.so_proprias) avisos.push("Você vê só as ordens de produção que criou. Para ver as de todos, peça a permissão \"Visualiza Todas as Produções\" (Aba PPCP > Cadastro > 400 - Lista de Operações, 400.12).");
    $("#op_aviso").toggleClass("d-none", !avisos.length).html(avisos.map(escapar).join("<br>"));
}

// ---------- Lista ----------

let offsetLista = 0;
let totalLista = 0;
let pedidoLista = 0;

function selosOp(o) {
    return [
        o.situacao === "encerrada" ? '<span class="badge badge-success">Encerrada</span>' : '<span class="badge badge-info">Aberta</span>',
        o.atrasada ? '<span class="badge badge-danger"><i class="fas fa-clock mr-1" aria-hidden="true"></i>Em atraso</span>' : "",
        o.urgente ? '<span class="badge badge-warning"><i class="fas fa-bolt mr-1" aria-hidden="true"></i>Urgente</span>' : "",
    ].join(" ");
}

function itemOp(o) {
    const data = $("#op_data_base").val() === "previsao" ? o.previsao : o.inicio;
    const progresso = o.operacoes ? Math.round((o.finalizadas / o.operacoes) * 100) : 0;
    return `<div class="op-item" data-codigo="${o.codigo}">
        <div class="op-cabeca" role="button" tabindex="0" aria-expanded="false">
            <i class="fas fa-chevron-right op-seta" aria-hidden="true"></i>
            <span class="op-data grid-numero">${dataBr(data)}</span>
            <span class="op-codigo grid-numero font-weight-bold">OP ${escapar(o.cod_producao)}</span>
            <span class="op-produto"><span class="grid-titulo">${escapar(o.produto_nome || `Produto ${o.produto}`)}</span>
                <span class="grid-subtitulo d-block">quantidade ${num(o.quantidade)} · previsão ${dataHoraBr(o.previsao) || "—"}${o.termino ? ` · término ${dataHoraBr(o.termino)}` : ""}</span></span>
            <span class="op-selos">${selosOp(o)}<div class="grid-subtitulo mt-1">${o.finalizadas} de ${o.operacoes} operações <span class="op-progresso" aria-hidden="true"><span style="width:${progresso}%"></span></span></div></span>
        </div>
        <div class="op-detalhe"></div>
    </div>`;
}

async function carregarLista(reiniciar) {
    if (reiniciar) offsetLista = 0;
    const meu = ++pedidoLista;
    const params = new URLSearchParams({ ...parametros(), limit: POR_PAGINA, offset: offsetLista });
    let r;
    try {
        const resposta = await fetch(`${window.api_url}/analise_ordens_producao/lista?${params}`, { headers: window.headers });
        r = resposta.ok ? await resposta.json() : null;
    } catch (e) { r = null; }
    if (meu !== pedidoLista) return;
    if (!r) {
        if (reiniciar) $("#op_lista").html('<p class="text-muted p-3 mb-0">Não foi possível carregar as ordens de produção agora.</p>');
        return;
    }
    totalLista = r.total;
    const itens = r.data.map(itemOp).join("");
    if (!offsetLista) $("#op_lista").html(r.data.length ? itens : '<p class="text-muted p-3 mb-0">Nenhuma ordem de produção nestes filtros.</p>');
    else $("#op_lista").append(itens);
    offsetLista += r.data.length;
    $("#op_lista_total").text(`· ${r.total.toLocaleString("pt-BR")} OP(s) · quantidade ${num(r.quantidade)}`);
    $("#op_mais").toggleClass("d-none", offsetLista >= r.total);
}

const ROTULO_SITUACAO = Object.fromEntries(SITUACOES_OPERACAO.map(([k, rotulo, classe]) => [k, [rotulo, classe]]));

async function abrirOperacoes($item) {
    const $detalhe = $item.find(".op-detalhe");
    const aberto = !$item.hasClass("aberto");
    $item.toggleClass("aberto", aberto).find(".op-cabeca").attr("aria-expanded", aberto);
    if (!aberto || $detalhe.data("carregado")) return;
    const codigo = $item.data("codigo");
    $detalhe.html('<p class="text-muted mb-0"><i class="fas fa-spinner fa-spin mr-1"></i> Carregando as operações…</p>');
    let r;
    try {
        const resposta = await fetch(`${window.api_url}/analise_ordens_producao/${codigo}/operacoes`, { headers: window.headers });
        r = { ok: resposta.ok, dados: await resposta.json().catch(() => null) };
    } catch (e) { r = { ok: false, dados: null }; }
    const abrir = `<a href="${base()}/ppcp/production_orders/view/${codigo}" class="btn btn-sm btn-outline-primary mt-2"><i class="fas fa-external-link-alt mr-1"></i> Abrir a OP</a>`;
    if (!r.ok) {
        $detalhe.html(`<p class="text-muted mb-0">${escapar((r.dados && r.dados.message) || "Não foi possível carregar as operações agora.")}</p>${abrir}`);
        return;
    }
    $detalhe.data("carregado", true);
    const ops = r.dados.data;
    const quando = (valor, apontado) => (valor ? (apontado ? dataHoraBr(valor) : `<span class="op-previsto" title="Previsto">${dataHoraBr(valor)} (prev.)</span>`) : "—");
    $detalhe.html((ops.length ? `<div class="table-responsive"><table class="table table-sm mb-0 grid-padrao"><thead><tr><th class="text-right">Seq.</th><th>Operação</th><th>Situação</th><th>Início</th><th>Término</th><th>Célula</th></tr></thead><tbody>
        ${ops.map((o) => {
            const [rotulo, classe] = ROTULO_SITUACAO[o.situacao] || ["", "badge-light"];
            return `<tr><td class="text-right grid-numero">${o.sequencia}</td><td>${escapar(o.descricao)}</td><td><span class="badge ${classe}">${rotulo}</span></td>
                <td class="grid-numero">${quando(o.inicio, o.inicio_apontado)}</td><td class="grid-numero">${quando(o.termino, o.termino_apontado)}</td><td>${escapar(o.celula || "—")}</td></tr>`;
        }).join("")}</tbody></table></div>` : '<p class="text-muted mb-0">Esta OP não tem operações (roteiro) cadastradas.</p>') + abrir);
}

// ---------- Carregar ----------

let pedido = 0;
async function carregar() {
    guardar();
    const params = new URLSearchParams({ ...parametros(), finalizadas: $("#op_finalizadas").is(":checked") ? 1 : 0 });
    const meu = ++pedido;
    $("#op_resumo").html('<i class="fas fa-spinner fa-spin mr-1"></i> Calculando…');
    let r;
    try {
        const resposta = await fetch(`${window.api_url}/analise_ordens_producao?${params}`, { headers: window.headers });
        r = { ok: resposta.ok, status: resposta.status, dados: await resposta.json().catch(() => null) };
    } catch (e) {
        r = { ok: false, status: 0, dados: null };
    }
    if (meu !== pedido) return;
    if (!r.ok) {
        const mensagem = (r.dados && r.dados.message) || "";
        $("#op_resumo").text("");
        if (r.status === 403) {
            $("#op_painel, #op_aviso").addClass("d-none");
            $("#op_sem_acesso").removeClass("d-none").html(mensagem);
        } else if (r.status === 422) {
            Swal.fire({ icon: "warning", title: "Revise o período", text: mensagem });
        } else {
            toastr["error"]("Não foi possível montar o acompanhamento das ordens de produção. Tente novamente.");
        }
        return;
    }
    dados = r.dados;
    comparacao = (dados.comparado_com && dados.comparado_com.rotulo) || "mês anterior";
    $("#op_sem_acesso").addClass("d-none");
    $("#op_painel").removeClass("d-none");
    desenharAviso(dados);
    desenharKpis(dados);
    desenharEtapas(dados);
    desenharSituacao(dados);
    carregarLista(true);
    $("#op_resumo").text([`${dados.data_base === "previsao" ? "Previsão de término" : "Início da OP"} de ${dataBr(dados.data_inicial)} a ${dataBr(dados.data_final)}`,
        `comparado com ${dataBr(dados.comparado_com.data_inicial)} a ${dataBr(dados.comparado_com.data_final)}`, ...descreverFiltros()].join(" · "));
}

$(async function () {
    const salvos = lerSalvos();
    for (const [id, campo] of [["#op_periodo", "periodo"], ["#op_data_inicial", "ini"], ["#op_data_final", "fim"], ["#op_data_base", "data_base"], ["#op_situacao", "situacao"]]) {
        if (salvos[campo]) $(id).val(salvos[campo]);
    }
    $("#op_finalizadas").prop("checked", Boolean(salvos.finalizadas));
    $("#op_datas").toggleClass("d-none", $("#op_periodo").val() !== "personalizado");

    // /empresa/ já devolve só as empresas liberadas para o usuário (supervisor vê todas)
    try {
        const empresas = await api_get("/empresa/", { situacao: "A" });
        const lista = Array.isArray(empresas) ? empresas : (empresas && empresas.data) || [];
        $("#op_filial").append(lista.map((e) => `<option value="${e.codigo}">${e.codigo} - ${escapar(e.nome_fantasia || e.nome_reduz || e.razao_social || "")}</option>`).join(""));
        if (salvos.filial && $(`#op_filial option[value="${salvos.filial}"]`).length) $("#op_filial").val(salvos.filial);
    } catch (e) { /* segue com "Todas as minhas" */ }

    $("#op_periodo").on("change", () => {
        $("#op_datas").toggleClass("d-none", $("#op_periodo").val() !== "personalizado");
        if ($("#op_periodo").val() !== "personalizado") carregar();
    });
    $("#op_data_inicial, #op_data_final, #op_data_base, #op_situacao, #op_filial, #op_finalizadas").on("change", carregar);
    $("#op_limpar").on("click", () => {
        $("#op_periodo").val("mes");
        $("#op_datas").addClass("d-none");
        $("#op_data_base").val("inicio");
        $("#op_situacao, #op_filial").val("");
        $("#op_finalizadas").prop("checked", false);
        carregar();
    });
    $("#op_mais").on("click", () => carregarLista(false));
    $(document).on("click", ".op-cabeca", function () { abrirOperacoes($(this).closest(".op-item")); });
    $(document).on("keydown", ".op-cabeca", function (e) {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); abrirOperacoes($(this).closest(".op-item")); }
    });
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const params = new URLSearchParams({ ...parametros(), finalizadas: $("#op_finalizadas").is(":checked") ? 1 : 0, filtros_texto: descreverFiltros().join(" · ") });
        const url = `${base()}/crm/production_orders/exportar/${$(this).data("formato")}?${params}`;
        if ($(this).data("formato") === "pdf") window.open(url, "_blank");
        else location.href = url;
    });
    $(".btn-exportar-lista").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const params = new URLSearchParams({ ...parametros(), filtros_texto: descreverFiltros().join(" · ") });
        abrirExportacao({ url: `${base()}/crm/production_orders/lista/exportar/${formato}?${params}`, formato, total: totalLista, titulo: "Ordens de produção" });
    });

    carregar();
});

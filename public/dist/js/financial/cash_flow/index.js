import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { abrirBusca } from "../../helpers/modal_busca.js";

/*
 * Financeiro > Movimento de contas > Fluxo de caixa (TForm_FluxoCaixa e TForm_FluxoDetalhes do SAX desktop).
 * Previsto: títulos em aberto pela data prevista, cheques, cartões e (opcional) pedidos, com a linha de atrasados.
 * Realizado: regra da view do desktop (recebido e pago pela data de pagamento, cartões pela data de crédito).
 * Saldo acumulado a partir do saldo inicial (nenhum, do sistema ou conciliado) das contas marcadas. Clique num valor
 * abre os registros (GET /fluxo_caixa/detalhes). Os filtros ficam guardados neste navegador.
 */

const CHAVE = "fluxo_caixa_filtros";
const urlBase = () => window.base_url || "";
const escapar = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const moeda = (v) => (Number(v) || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const brl = (v) => "R$ " + moeda(v);
const dataBr = (d) => (d && String(d).slice(0, 10) > "1900-01-01" ? String(d).slice(0, 10).split("-").reverse().join("/") : "");
const p2 = (x) => String(x).padStart(2, "0");
const iso = (d) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
const DIAS = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
const diaSemana = (d) => DIAS[new Date(`${d}T12:00:00`).getDay()];

const ROTULOS = {
    previsto: { receber: "Receber", cheques_receb: "Cheques receb.", cartoes: "Cartões receb.", pedidos_venda: "Pedidos de venda", pagar: "Pagar", cheques_emit: "Cheques emit.", pedidos_compra: "Pedidos de compra" },
    realizado: { receber: "Recebido", cheques_receb: "Cheques receb.", cartoes: "Cartões receb.", pagar: "Pagos", cheques_emit: "Cheques emit." },
};
const DICAS = {
    previsto: {
        receber: "Títulos a receber em aberto, pela data prevista (vencimento + compensação do tipo de recebimento)",
        cheques_receb: "Cheques recebidos em carteira, pelo vencimento", cartoes: "Cartões a creditar (valor líquido), pela data de crédito, das contas marcadas",
        pedidos_venda: "Parcelas de pedidos de venda aprovados ou faturados em parte (informativo: fora do total e do saldo)",
        pagar: "Títulos a pagar em aberto, pelo vencimento", cheques_emit: "Cheques emitidos em aberto, pelo vencimento",
        pedidos_compra: "Parcelas de pedidos de compra aprovados ou faturados em parte (informativo: fora do total e do saldo)",
    },
    realizado: {
        receber: "Valor recebido na data do pagamento (sem a parte paga com cartão, que entra pela data de crédito)",
        cheques_receb: "Cheques recebidos compensados (informativo: o título pago com cheque já está no Recebido)",
        cartoes: "Cartões creditados (valor bruto), pela data de crédito, das contas marcadas",
        pagar: "Valor pago na data do pagamento", cheques_emit: "Cheques emitidos compensados (informativo: o título pago com cheque já está em Pagos)",
    },
};
const TITULOS_DETALHE = { receber: "Contas a receber", cheques_receb: "Cheques recebidos", cartoes: "Cartões recebidos", pedidos_venda: "Pedidos de venda", pagar: "Contas a pagar", cheques_emit: "Cheques emitidos", pedidos_compra: "Pedidos de compra" };

const estado = {
    hoje: iso(new Date()),
    empresas: [],
    empresasMarcadas: null, // null = todas
    contasMarcadas: null, // null = todas
    dados: null,
    grafico: null,
    pedido: 0,
};

// ---------- filtros guardados ----------

function lerGuardados() {
    try { return JSON.parse(localStorage.getItem(CHAVE) || "{}") || {}; } catch (e) { return {}; }
}
function guardar() {
    const g = {
        modo: $("#modo").val(), saldo_inicial: $("#saldo_inicial").val(), atrasados: $("#atrasados").val(), conciliacao: $("#conciliacao").val(),
        tipo_conta: $("#tipo_conta").val(), clientes_vencidos: $("#clientes_vencidos").val(),
        marcas: Object.fromEntries(["cartorio", "caucao", "perdido", "pedidos", "pedidos_sem_empresa", "limite", "contas_inativas"].map((id) => [id, $(`#${id}`).is(":checked")])),
        empresas: estado.empresasMarcadas,
    };
    try { localStorage.setItem(CHAVE, JSON.stringify(g)); } catch (e) { /* navegador sem armazenamento */ }
}
function restaurar() {
    const g = lerGuardados();
    if (g.modo) $("#modo").val(g.modo);
    if (g.saldo_inicial) $("#saldo_inicial").val(g.saldo_inicial);
    if (g.atrasados) $("#atrasados").val(g.atrasados);
    if (g.conciliacao) $("#conciliacao").val(g.conciliacao);
    if (g.tipo_conta !== undefined) $("#tipo_conta").val(g.tipo_conta);
    if (g.clientes_vencidos) $("#clientes_vencidos").val(g.clientes_vencidos);
    Object.entries(g.marcas || {}).forEach(([id, v]) => $(`#${id}`).prop("checked", !!v));
    if (Array.isArray(g.empresas)) estado.empresasMarcadas = g.empresas;
    periodoPadrao();
}

function periodoPadrao() {
    const hoje = new Date(`${estado.hoje}T12:00:00`);
    if ($("#modo").val() === "realizado") {
        $("#data_inicial").val(iso(new Date(hoje.getFullYear(), hoje.getMonth(), 1)));
        $("#data_final").val(estado.hoje);
    } else {
        const fim = new Date(hoje); fim.setDate(fim.getDate() + 15); // como o desktop
        $("#data_inicial").val(estado.hoje);
        $("#data_final").val(iso(fim));
    }
}

// ---------- campos de busca ----------

function campoBusca(id, { valor, texto }) {
    const $t = $(`#${id}-texto`);
    $(`#${id}_id`).val(valor ?? "");
    $t.text(texto || $t.data("vazio") || "").toggleClass("text-muted", !texto);
    $(`#${id}-limpar`).toggleClass("d-none", !valor);
}
const valorCampo = (id) => parseInt($(`#${id}_id`).val(), 10) || 0;
function configCampo(id, formatar, depois) {
    return {
        aoSelecionar: (r) => { campoBusca(id, formatar(r)); if (depois) depois(); atualizarMaisFiltros(); carregar(); },
        aoLimpar: () => { campoBusca(id, { valor: "", texto: "" }); if (depois) depois(); atualizarMaisFiltros(); carregar(); },
        temValor: () => !!$(`#${id}_id`).val(),
    };
}
const BUSCAS = {
    centro_custo: () => abrirBusca({
        titulo: "Centro de custo", endpoint: "/centro_custo/", params: { ativo: "S" }, placeholder: "Nome ou código", ordem: { campo: "nome", ordem: "asc" },
        item: (r) => ({ codigo: r.codigo, titulo: r.nome }), ...configCampo("centro_custo", (r) => ({ valor: r.codigo, texto: `${r.codigo} - ${r.nome}` })),
    }),
    projeto: () => abrirBusca({
        titulo: "Projeto", endpoint: "/projeto/", params: { ativo: "S" }, placeholder: "Descrição do projeto", ordem: { campo: "id_projeto", ordem: "desc" },
        item: (r) => ({ codigo: r.id_projeto, titulo: r.descricao }),
        ...configCampo("projeto", (r) => ({ valor: r.id_projeto, texto: `${r.id_projeto} - ${r.descricao}` }), () => campoBusca("atividade", { valor: "", texto: "" })),
    }),
    atividade: () => {
        const projeto = valorCampo("projeto");
        if (!projeto) return toastr.info("Escolha o projeto antes da atividade.");
        return abrirBusca({
            titulo: `Atividades do projeto ${projeto}`, endpoint: "/projeto_atividade/", params: () => ({ id_projeto: projeto }), placeholder: "Descrição da atividade",
            ordem: { campo: "id_atividade", ordem: "desc" }, item: (r) => ({ codigo: r.id_atividade, titulo: r.descricao }),
            ...configCampo("atividade", (r) => ({ valor: r.id_atividade, texto: `${r.id_atividade} - ${r.descricao}` })),
        });
    },
};
function ligarBuscas() {
    Object.entries(BUSCAS).forEach(([id, abrir]) => {
        $(`#${id}-buscar`).on("click", abrir);
        $(`#${id}-texto`).on("click keydown", (e) => {
            if (e.type === "keydown" && e.key !== "Enter" && e.key !== " ") return;
            e.preventDefault();
            abrir();
        });
        $(`#${id}-limpar`).on("click", () => {
            campoBusca(id, { valor: "", texto: "" });
            if (id === "projeto") campoBusca("atividade", { valor: "", texto: "" });
            atualizarMaisFiltros();
            carregar();
        });
        campoBusca(id, { valor: "", texto: "" });
    });
}

// ---------- empresas ----------

function desenharEmpresas() {
    const marcadas = estado.empresasMarcadas;
    const itens = estado.empresas.map((e) => `<div class="custom-control custom-checkbox py-1">
        <input type="checkbox" class="custom-control-input marcar-empresa" id="emp_${escapar(e.codigo)}" value="${escapar(e.codigo)}" ${!marcadas || marcadas.includes(Number(e.codigo)) ? "checked" : ""}>
        <label class="custom-control-label font-weight-normal" for="emp_${escapar(e.codigo)}">${escapar(e.codigo)} - ${escapar(e.nome)}</label></div>`).join("");
    $("#lista_empresas").html(`<div class="custom-control custom-checkbox py-1 border-bottom mb-1">
        <input type="checkbox" class="custom-control-input" id="emp_todas" ${!marcadas ? "checked" : ""}><label class="custom-control-label" for="emp_todas">Todas</label></div>${itens}`);
    textoEmpresas();
}
function textoEmpresas() {
    const m = estado.empresasMarcadas;
    let texto = "Todas";
    if (m && !m.length) texto = "Nenhuma";
    else if (m && m.length === 1) texto = (estado.empresas.find((e) => Number(e.codigo) === m[0]) || { nome: m[0] }).nome;
    else if (m) texto = `${m.length} empresas`;
    $("#btnEmpresas").text(texto).attr("title", texto);
}
let atrasoEmpresas = null;
function empresasMudaram() {
    const marcadas = $(".marcar-empresa:checked").map((_, el) => Number(el.value)).get();
    estado.empresasMarcadas = marcadas.length === estado.empresas.length ? null : marcadas;
    $("#emp_todas").prop("checked", !estado.empresasMarcadas);
    textoEmpresas();
    clearTimeout(atrasoEmpresas);
    atrasoEmpresas = setTimeout(() => { estado.contasMarcadas = null; carregar(); }, 500);
}

// ---------- parâmetros ----------

function parametros() {
    const p = {
        modo: $("#modo").val(), data_inicial: $("#data_inicial").val(), data_final: $("#data_final").val(),
        saldo_inicial: $("#saldo_inicial").val(), tipo_conta: $("#tipo_conta").val(),
    };
    if (p.modo === "previsto") {
        p.atrasados = $("#atrasados").val();
        const n = parseInt($("#clientes_vencidos").val(), 10);
        if (n > 0) p.clientes_vencidos = n;
        if ($("#pedidos").is(":checked")) { p.pedidos = "S"; if ($("#pedidos_sem_empresa").is(":checked")) p.pedidos_sem_empresa = "S"; }
    } else {
        p.conciliacao = $("#conciliacao").val();
    }
    ["cartorio", "caucao", "perdido", "limite", "contas_inativas"].forEach((id) => { if ($(`#${id}`).is(":checked")) p[id] = "S"; });
    if (estado.empresasMarcadas) p.filiais = estado.empresasMarcadas.length ? estado.empresasMarcadas.join(",") : "0";
    if (estado.contasMarcadas) p.contas = estado.contasMarcadas.length ? estado.contasMarcadas.join(",") : "0";
    ["centro_custo", "projeto", "atividade"].forEach((id) => { if (valorCampo(id)) p[id] = valorCampo(id); });
    Object.keys(p).forEach((k) => { if (p[k] === "" || p[k] === undefined) delete p[k]; });
    return p;
}
const query = (p) => new URLSearchParams(p).toString();

function atualizarMaisFiltros() {
    const extras = ["centro_custo", "projeto"].filter((id) => valorCampo(id)).length
        + ($("#tipo_conta").val() ? 1 : 0)
        + (parseInt($("#clientes_vencidos").val(), 10) > 0 && $("#modo").val() === "previsto" ? 1 : 0)
        + ["cartorio", "caucao", "perdido", "limite", "contas_inativas"].filter((id) => $(`#${id}`).is(":checked")).length
        + ($("#pedidos").is(":checked") && $("#modo").val() === "previsto" ? 1 : 0);
    $("#qtd_mais_filtros").text(extras).toggleClass("d-none", !extras);
}

function ajustarModo() {
    const realizado = $("#modo").val() === "realizado";
    $(".so-previsto").toggleClass("d-none", realizado);
    $(".so-realizado").toggleClass("d-none", !realizado);
    // Como o desktop: com a data inicial antes de hoje não há atrasados
    const passado = ($("#data_inicial").val() || estado.hoje) < estado.hoje;
    $("#atrasados").prop("disabled", passado || realizado);
    if (passado) $("#atrasados").val("N");
    $("#pedidos_sem_empresa").prop("disabled", !$("#pedidos").is(":checked"));
    atualizarMaisFiltros();
}

// ---------- carga ----------

async function carregar() {
    ajustarModo();
    guardar();
    const p = parametros();
    if (!p.data_inicial || !p.data_final) return;
    const pedido = ++estado.pedido;
    const r = await api_requisicao("GET", `/fluxo_caixa?${query(p)}`);
    if (pedido !== estado.pedido) return;
    if (!r.ok) {
        $("#grade tbody").html('<tr><td class="text-center text-muted py-4">Não foi possível montar o fluxo de caixa.</td></tr>');
        $("#grade thead, #grade tfoot").empty();
        return avisarErroApi(r, "Fluxo de caixa");
    }
    estado.dados = r.dados;
    if (estado.contasMarcadas === null && r.dados.contas.some((c) => !c.selecionada)) {
        estado.contasMarcadas = r.dados.contas.filter((c) => c.selecionada).map((c) => c.codigo);
    }
    desenharResumo();
    desenharGrade();
    desenharContas();
    desenharGrafico();
}

// ---------- desenho ----------

function indicador(rotulo, valor, sub = "", classe = "") {
    return `<div class="pd-indicador"><small>${rotulo}</small><strong class="${classe}">${valor}</strong>${sub ? `<small class="font-weight-normal">${sub}</small>` : ""}</div>`;
}
const sinal = (v) => (v < -0.004 ? "fc-negativo" : "");

function desenharResumo() {
    const d = estado.dados;
    const s = d.saldos_contas;
    const realizado = d.modo === "realizado";
    const corte = realizado ? `até ${dataBr(diaAnterior(d.data_inicial))}` : `até ${dataBr(d.data_inicial)}`;
    const usado = { nenhum: "não somado ao saldo", sistema: "somado ao saldo", conciliado: "somado ao saldo" };
    $("#resumo").html([
        indicador("Saldo inicial do sistema", brl(s.sistema), `${corte}${$("#saldo_inicial").val() === "sistema" ? " · somado" : ""}`, sinal(s.sistema)),
        indicador("Saldo inicial conciliado", brl(s.conciliado), `${corte}${$("#saldo_inicial").val() === "conciliado" ? " · somado" : ""}`, sinal(s.conciliado)),
        indicador("Pendências", brl(s.pendencia), "sistema − conciliado", sinal(s.pendencia)),
        indicador(realizado ? "Entradas" : "Créditos", brl(d.totais.total_credito), d.atrasados ? "com os atrasados" : "", "fc-positivo"),
        indicador(realizado ? "Saídas" : "Débitos", brl(d.totais.total_debito), d.atrasados ? "com os atrasados" : "", "fc-negativo"),
        indicador("Saldo final", brl(d.saldo_final), d.saldo_inicial ? `partindo de ${brl(d.saldo_inicial)}` : usado.nenhum, d.saldo_final < -0.004 ? "fc-negativo" : "fc-positivo"),
    ].join(""));
    const textos = realizado
        ? "Realizado: recebido e pago pela data do pagamento; cartões pela data de crédito. Cheques recebidos e emitidos aparecem só para conferência (o título pago com cheque já está no Recebido e em Pagos)."
        : "Previsto: títulos em aberto pela data prevista (vencimento + dias de compensação do tipo de recebimento), cheques em carteira, cartões a creditar e cheques emitidos em aberto."
            + ($("#pedidos").is(":checked") ? " Pedidos de venda e de compra são informativos: ficam fora dos totais e do saldo, como no SAX desktop." : "");
    $("#explicacao").text(textos);
}
function diaAnterior(d) {
    const x = new Date(`${d}T12:00:00`); x.setDate(x.getDate() - 1); return iso(x);
}

function ordemColunas(d) {
    // Grade do desktop: créditos, total de crédito, débitos, total de débito, saldo
    const creditos = d.colunas.filter((c) => ["receber", "cheques_receb", "cartoes", "pedidos_venda"].includes(c));
    const debitos = d.colunas.filter((c) => ["pagar", "cheques_emit", "pedidos_compra"].includes(c));
    return [...creditos, "total_credito", ...debitos, "total_debito", "saldo"];
}

function desenharGrade() {
    const d = estado.dados;
    const rot = ROTULOS[d.modo];
    const colunas = ordemColunas(d);
    const informativa = (c) => !["total_credito", "total_debito", "saldo"].includes(c) && !d.creditos.includes(c) && !d.debitos.includes(c);
    const cab = colunas.map((c) => {
        if (c === "total_credito") return '<th class="text-right fc-total">Total crédito</th>';
        if (c === "total_debito") return '<th class="text-right fc-total">Total débito</th>';
        if (c === "saldo") return '<th class="text-right fc-total">Saldo</th>';
        return `<th class="text-right${informativa(c) ? " fc-info" : ""}" title="${escapar(DICAS[d.modo][c])}">${escapar(rot[c])}${informativa(c) ? ' <i class="fas fa-info-circle small" aria-hidden="true"></i>' : ""}</th>`;
    }).join("");
    $("#grade thead").html(`<tr><th>${d.modo === "realizado" ? "Pagamento" : "Data"}</th>${cab}</tr>`);

    const celula = (l, c, chave) => {
        const v = Number(l[c]) || 0;
        if (c === "saldo") return `<td class="text-right grid-numero fc-total ${v < -0.004 ? "fc-negativo" : ""}">${moeda(v)}</td>`;
        if (c === "total_credito" || c === "total_debito") return `<td class="text-right grid-numero fc-total">${Math.abs(v) < 0.005 ? "" : moeda(v)}</td>`;
        if (Math.abs(v) < 0.005) return `<td class="text-right grid-numero${informativa(c) ? " fc-info" : ""}"></td>`;
        return `<td class="text-right grid-numero fc-valor${informativa(c) ? " fc-info" : ""}" tabindex="0" role="button" data-coluna="${c}" data-chave="${chave}"
            title="${escapar(`${rot[c]}: ver os registros`)}">${moeda(v)}</td>`;
    };
    const linhas = [];
    if (d.atrasados) {
        linhas.push(`<tr class="fc-atrasados"><td><strong>Atrasados</strong><div class="grid-subtitulo">antes de ${dataBr(d.hoje)}</div></td>${colunas.map((c) => celula(d.atrasados, c, "atrasados")).join("")}</tr>`);
    }
    d.linhas.forEach((l) => {
        const hoje = l.data === d.hoje ? ' <span class="badge badge-info">hoje</span>' : "";
        linhas.push(`<tr><td class="text-nowrap">${dataBr(l.data)} <span class="text-muted small">${diaSemana(l.data)}</span>${hoje}</td>${colunas.map((c) => celula(l, c, l.data)).join("")}</tr>`);
    });
    if (!linhas.length) linhas.push(`<tr><td colspan="${colunas.length + 1}" class="text-center text-muted py-4">Nada ${d.modo === "realizado" ? "recebido ou pago" : "a receber ou a pagar"} no período com estes filtros.</td></tr>`);
    $("#grade tbody").html(linhas.join(""));
    const t = d.totais;
    $("#grade tfoot").html(`<tr><td>Total</td>${colunas.map((c) => (c === "saldo"
        ? `<td class="text-right grid-numero ${d.saldo_final < -0.004 ? "fc-negativo" : ""}">${moeda(d.saldo_final)}</td>`
        : `<td class="text-right grid-numero${informativa(c) ? " fc-info" : ""}">${moeda(t[c])}</td>`)).join("")}</tr>`);
}

function desenharContas() {
    const d = estado.dados;
    const linhas = d.contas.map((c) => `<tr class="${c.selecionada ? "selected" : ""}">
        <td class="text-center"><input type="checkbox" class="marcar-conta" value="${c.codigo}" ${c.selecionada ? "checked" : ""} aria-label="Usar a conta ${escapar(c.nome)}"></td>
        <td class="text-wrap" title="${escapar([c.banco && `Banco ${c.banco}`, c.agencia && `ag. ${c.agencia}`, c.numero && `c/c ${c.numero}`].filter(Boolean).join(" · "))}"><div class="grid-titulo">${escapar(c.nome)}</div><div class="grid-subtitulo">${escapar(c.tipo_nome)} · empresa ${escapar(c.filial)}${c.ativa ? "" : ' · <span class="badge badge-secondary">Inativa</span>'}${c.limite ? ` · limite ${brl(c.limite)}` : ""}</div></td>
        <td class="text-right grid-numero ${sinal(c.saldo_sistema)}">${moeda(c.saldo_sistema)}</td>
        <td class="text-right grid-numero ${sinal(c.saldo_conciliado)}">${moeda(c.saldo_conciliado)}</td>
        <td class="text-right grid-numero ${sinal(c.pendencia)}">${moeda(c.pendencia)}</td></tr>`);
    $("#grade_contas tbody").html(linhas.join("") || '<tr><td colspan="5" class="text-center text-muted py-3">Nenhuma conta bancária ou financeira liberada para você nas empresas escolhidas.</td></tr>');
    $("#marcar_contas").prop("checked", d.contas.length > 0 && d.contas.every((c) => c.selecionada));
}

let atrasoContas = null;
function contasMudaram() {
    const todas = estado.dados.contas.map((c) => c.codigo);
    const marcadas = $(".marcar-conta:checked").map((_, el) => Number(el.value)).get();
    estado.contasMarcadas = marcadas.length === todas.length ? null : marcadas;
    $("#marcar_contas").prop("checked", marcadas.length === todas.length);
    clearTimeout(atrasoContas);
    atrasoContas = setTimeout(carregar, 600);
}

function desenharGrafico() {
    const d = estado.dados;
    if (typeof Chart === "undefined") return;
    $("#grafico_vazio").toggleClass("d-none", d.linhas.length > 0);
    $(".fc-grafico").toggleClass("d-none", !d.linhas.length);
    if (!d.linhas.length) { if (estado.grafico) { estado.grafico.destroy(); estado.grafico = null; } return; }
    const rotulos = d.linhas.map((l) => dataBr(l.data).slice(0, 5));
    const config = {
        type: "bar",
        data: {
            labels: rotulos,
            datasets: [
                { type: "line", label: "Saldo acumulado", data: d.linhas.map((l) => l.saldo), borderColor: "#3d5170", backgroundColor: "rgba(61,81,112,.08)", fill: false, lineTension: 0.15, pointRadius: 2, yAxisID: "y" },
                { label: d.modo === "realizado" ? "Entradas" : "Créditos", data: d.linhas.map((l) => l.total_credito), backgroundColor: "rgba(21,128,61,.55)", yAxisID: "y" },
                { label: d.modo === "realizado" ? "Saídas" : "Débitos", data: d.linhas.map((l) => -l.total_debito), backgroundColor: "rgba(185,28,28,.5)", yAxisID: "y" },
            ],
        },
        options: {
            maintainAspectRatio: false, legend: { position: "bottom" },
            tooltips: { mode: "index", intersect: false, callbacks: { label: (it, dt) => `${dt.datasets[it.datasetIndex].label}: ${brl(Math.abs(it.yLabel))}` } },
            scales: {
                xAxes: [{ stacked: true, gridLines: { display: false } }],
                yAxes: [{ id: "y", stacked: false, ticks: { callback: (v) => (Math.abs(v) >= 1000 ? `${(v / 1000).toLocaleString("pt-BR")} mil` : v) } }],
            },
        },
    };
    if (estado.grafico) estado.grafico.destroy();
    estado.grafico = new Chart(document.getElementById("grafico").getContext("2d"), config);
}

// ---------- detalhe ----------

const DETALHES = {
    receber: (realizado) => [
        ["Título", (l) => `${escapar(l.codigo)}<div class="grid-subtitulo">${escapar(l.documento || "")}</div>`],
        ["Cliente", (l) => `${escapar(l.pessoa_nome || "")}<div class="grid-subtitulo">${escapar(l.pessoa || "")} · empresa ${escapar(l.filial)}</div>`],
        ["Vencimento", (l) => dataBr(l.vencimento)],
        [realizado ? "Pagamento" : "Previsto", (l) => dataBr(l.data)],
        ["Classificação", classificacao],
        [realizado ? "Valor recebido" : "Valor", (l) => moeda(l.valor), "text-right grid-numero"],
    ],
    pagar: (realizado) => [
        ["Título", (l) => `${escapar(l.codigo)}<div class="grid-subtitulo">${escapar(l.documento || "")}</div>`],
        ["Fornecedor", (l) => `${escapar(l.pessoa_nome || "")}<div class="grid-subtitulo">${escapar(l.pessoa || "")} · empresa ${escapar(l.filial)}</div>`],
        ["Vencimento", (l) => dataBr(l.vencimento)],
        ...(realizado ? [["Pagamento", (l) => dataBr(l.data)]] : []),
        ["Classificação", classificacao],
        [realizado ? "Valor pago" : "Valor", (l) => moeda(l.valor), "text-right grid-numero"],
    ],
    cheques_receb: (realizado) => [
        ["Cheque", (l) => `${escapar(l.numero || "")}<div class="grid-subtitulo">código ${escapar(l.codigo)}</div>`],
        ["Cliente", (l) => `${escapar(l.pessoa_nome || "")}<div class="grid-subtitulo">${escapar(l.pessoa || "")}</div>`],
        ["Emitente", (l) => escapar(l.emitente || "")],
        ["Vencimento", (l) => dataBr(l.vencimento)],
        ...(realizado ? [["Compensação", (l) => dataBr(l.data)]] : []),
        ["Valor", (l) => moeda(l.valor), "text-right grid-numero"],
    ],
    cheques_emit: (realizado) => [
        ["Cheque", (l) => `${escapar(l.numero || "")}<div class="grid-subtitulo">código ${escapar(l.codigo)}</div>`],
        ["Fornecedor", (l) => `${escapar(l.pessoa_nome || "")}<div class="grid-subtitulo">${escapar(l.historico || "")}</div>`],
        ["Conta", (l) => escapar(l.conta_nome || l.conta || "")],
        ["Vencimento", (l) => dataBr(l.vencimento)],
        ...(realizado ? [["Compensação", (l) => dataBr(l.data)]] : []),
        ["Valor", (l) => moeda(l.valor), "text-right grid-numero"],
    ],
    cartoes: () => [
        ["Conta / cartão", (l) => `${escapar(l.conta_nome || l.conta || "")}<div class="grid-subtitulo">${escapar(l.cartao_nome || l.cartao || "")}</div>`],
        ["Documento", (l) => `${escapar(l.documento || "")}${l.parcela ? `<div class="grid-subtitulo">parcela ${escapar(l.parcela)}</div>` : ""}`],
        ["Lançamento", (l) => dataBr(l.lancamento)],
        ["Crédito", (l) => dataBr(l.data)],
        ["Valor", (l) => moeda(l.valor), "text-right grid-numero"],
    ],
    pedidos_venda: () => [
        ["Pedido", (l) => `${escapar(l.codigo)}${l.id_interna ? `<div class="grid-subtitulo">interno ${escapar(l.id_interna)}</div>` : ""}`],
        ["Cliente", (l) => `${escapar(l.pessoa_nome || "")}<div class="grid-subtitulo">${escapar(l.contato || "")}</div>`],
        ["Vendedor", (l) => escapar(l.vendedor_nome || "")],
        ["Empresa", (l) => escapar(l.filial)],
        ["Situação", (l) => (l.situacao === "FP" ? "Faturado em parte" : "Aprovado")],
        ["Previsão de entrega", (l) => dataBr(l.previsao_entrega)],
        ["Parcela", (l) => `${escapar(l.parcela)} · ${dataBr(l.data)}`],
        ["Valor", (l) => moeda(l.valor), "text-right grid-numero"],
    ],
    pedidos_compra: () => [
        ["Pedido", (l) => `${escapar(l.codigo)}${l.numero ? `<div class="grid-subtitulo">número ${escapar(l.numero)}</div>` : ""}`],
        ["Fornecedor", (l) => `${escapar(l.pessoa_nome || "")}<div class="grid-subtitulo">${escapar(l.pessoa || "")}</div>`],
        ["Empresa", (l) => escapar(l.filial)],
        ["Situação", (l) => (l.situacao === "FP" ? "Faturado em parte" : "Aprovado")],
        ["Pedido em", (l) => dataBr(l.pedido_em)],
        ["Parcela", (l) => `${escapar(l.parcela)} · ${dataBr(l.data)}`],
        ["Valor", (l) => moeda(l.valor), "text-right grid-numero"],
    ],
};
function classificacao(l) {
    const partes = [l.plano_nome ? escapar(l.plano_nome) : "", l.centro_nome ? `<div class="grid-subtitulo">${escapar(l.centro_nome)}</div>` : ""];
    if (l.projeto) partes.push(`<div class="grid-subtitulo">projeto ${escapar(l.projeto)}${l.atividade ? ` · atividade ${escapar(l.atividade)}` : ""}</div>`);
    return partes.join("") || '<span class="text-muted">—</span>';
}

async function abrirDetalhe(coluna, chave) {
    const d = estado.dados;
    const p = { ...parametros(), coluna };
    if (chave === "atrasados") p.atrasados = "S"; else p.data = chave;
    const r = await api_requisicao("GET", `/fluxo_caixa/detalhes?${query(p)}`);
    if (!r.ok) return avisarErroApi(r, "Detalhes do fluxo de caixa");
    const realizado = d.modo === "realizado";
    const cols = DETALHES[coluna](realizado);
    const quando = chave === "atrasados" ? `atrasados (antes de ${dataBr(d.hoje)})` : dataBr(chave);
    $("#modal_detalhe_titulo").text(`${TITULOS_DETALHE[coluna]} · ${quando}`);
    $("#grade_detalhe thead").html(`<tr>${cols.map(([t, , cl]) => `<th class="${cl ? "text-right" : ""}">${t}</th>`).join("")}</tr>`);
    $("#grade_detalhe tbody").html(r.dados.linhas.map((l) => `<tr>${cols.map(([, f, cl]) => `<td class="${cl || "text-wrap"}">${f(l)}</td>`).join("")}</tr>`).join("")
        || `<tr><td colspan="${cols.length}" class="text-center text-muted py-3">Nenhum registro.</td></tr>`);
    $("#grade_detalhe tfoot").html(`<tr><td colspan="${cols.length - 1}"><strong>${r.dados.total} registro(s)</strong></td><td class="text-right grid-numero"><strong>${moeda(r.dados.valor)}</strong></td></tr>`);
    $("#modal_detalhe").modal("show");
}

// ---------- exportação ----------

function exportar(formato) {
    window.open(`${urlBase()}/financial/cash_flow/exportar/${formato}?${query(parametros())}`, "_blank");
}

// ---------- início ----------

async function iniciar() {
    ligarBuscas();
    const r = await api_requisicao("GET", "/fluxo_caixa/opcoes");
    if (!r.ok) {
        $("#grade tbody").html('<tr><td class="text-center text-muted py-4">Não foi possível abrir o fluxo de caixa.</td></tr>');
        return avisarErroApi(r, "Fluxo de caixa");
    }
    estado.hoje = r.dados.hoje || estado.hoje;
    estado.empresas = r.dados.empresas || [];
    restaurar();
    if (estado.empresasMarcadas) {
        const validas = estado.empresas.map((e) => Number(e.codigo));
        estado.empresasMarcadas = estado.empresasMarcadas.filter((c) => validas.includes(c));
        if (estado.empresasMarcadas.length === validas.length || !estado.empresasMarcadas.length) estado.empresasMarcadas = null;
    }
    desenharEmpresas();

    $("#modo").on("change", () => { periodoPadrao(); estado.contasMarcadas = null; carregar(); });
    $("#data_inicial, #data_final").on("change", () => carregar());
    // Tipo de conta e contas inativas mudam a lista de contas: volta a marcar todas
    $("#tipo_conta, #contas_inativas").on("change", () => { estado.contasMarcadas = null; });
    $("#saldo_inicial, #atrasados, #conciliacao, #tipo_conta").on("change", () => carregar());
    $("#cartorio, #caucao, #perdido, #pedidos, #pedidos_sem_empresa, #limite, #contas_inativas").on("change", () => carregar());
    let atrasoVencidos = null;
    $("#clientes_vencidos").on("input", () => { clearTimeout(atrasoVencidos); atrasoVencidos = setTimeout(carregar, 700); });
    $("#btnAtualizar").on("click", () => carregar());
    $("#lista_empresas").on("click", (e) => e.stopPropagation());
    $("#lista_empresas").on("change", ".marcar-empresa", empresasMudaram);
    $("#lista_empresas").on("change", "#emp_todas", function () {
        $(".marcar-empresa").prop("checked", this.checked);
        empresasMudaram();
    });
    $("#grade_contas").on("change", ".marcar-conta", contasMudaram);
    $("#marcar_contas").on("change", function () {
        $(".marcar-conta").prop("checked", this.checked);
        contasMudaram();
    });
    $("#grade").on("click keydown", "td.fc-valor", function (e) {
        if (e.type === "keydown" && e.key !== "Enter" && e.key !== " ") return;
        e.preventDefault();
        abrirDetalhe(this.dataset.coluna, this.dataset.chave);
    });
    $(".btn-exportar").on("click", function (e) { e.preventDefault(); exportar(this.dataset.formato); });
    carregar();
}

iniciar();

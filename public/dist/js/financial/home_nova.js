import {
    escapar, brl, brlCurto, inteiro, pct, iso, dataBr, rotuloMes, COR,
    andamento, comparar, linhaAndamento, cartao, cartaoBloqueado,
    tooltipMarca, eixoX, eixoY, legendaMarca, grafico, apagarGrafico, ligarSegmentos, marcarSegmento, carregarEmpresas, lerSalvos, guardarSalvos, consultar,
} from "../helpers/tela_inicial.js";

/*
 * Financeiro > Tela inicial (visual aprovado para Vendas). Indicadores só com os endpoints que já existem:
 *  - GET /analise_contas_receber (102.01; sem 102.14 só os títulos do próprio vendedor; 142.04 esconde os baixados);
 *  - GET /analise_contas_pagar (115.01; sem 115.23 só os aprovados).
 * As duas aplicam as empresas liberadas. Sem a permissão de um lado, os cartões dele ficam com o cadeado (o clique
 * mostra o caminho da permissão devolvido pela API) e o resto da tela segue normal.
 * Comparação justa: a API compara com o mesmo período um mês antes; sem base fica em cinza e, com o período em
 * andamento, os valores realizados (recebido, pago, vencido) ainda vão mudar, então aparecem só com o valor de
 * comparação, em cinza.
 */

const CHAVE = "financeiro_tela_inicial_filtros";
let tipoPeriodo = "mes";

function periodo() {
    const h = new Date();
    const desloc = tipoPeriodo === "mes_anterior" ? -1 : tipoPeriodo === "proximo" ? 1 : 0;
    return { ini: iso(new Date(h.getFullYear(), h.getMonth() + desloc, 1)), fim: iso(new Date(h.getFullYear(), h.getMonth() + desloc + 1, 0)) };
}

const ROTULO = "mês anterior";

function linhas(sit, atual, anterior, formato, opcoes = {}) {
    return [comparar({ atual, anterior, rotulo: ROTULO, formato, situacao: sit, ...opcoes })];
}

function desenharReceber(r, sit) {
    if (!r.ok) {
        const aviso = r.mensagem || "Você não tem permissão para consultar o contas a receber.";
        $("#tf_kpis_receber").html(["A receber no período", "Recebido", "Vencido", "% recebido"].map((t, i) =>
            cartaoBloqueado(["fa-hand-holding-usd", "fa-check-circle", "fa-exclamation-triangle", "fa-percent"][i], t, aviso)).join(""));
        return;
    }
    const s = r.dados.resumo;
    const andam = sit.emCurso ? linhaAndamento(sit) : null;
    $("#tf_kpis_receber").html([
        cartao("fa-hand-holding-usd", "A receber no período", brl(s.a_receber.valor),
            [...linhas(sit, s.a_receber.valor, s.a_receber.anterior, brl, { sentido: "bom", situacao: sit.curto ? sit : null }), { html: `${inteiro(s.titulos)} título(s)` }]),
        cartao("fa-check-circle", "Recebido", brl(s.recebido.valor),
            [...linhas(sit, s.recebido.valor, s.recebido.anterior, brl, { sentido: "bom", realizado: true }), andam], "O que já foi baixado dos títulos que vencem no período"),
        cartao("fa-exclamation-triangle", "Vencido", brl(s.vencido.valor),
            [...linhas(sit, s.vencido.valor, s.vencido.anterior, brl, { sentido: "ruim", realizado: true }), { html: `${inteiro(s.clientes_vencidos)} cliente(s)` }],
            "Títulos do período em aberto com o vencimento antes de hoje"),
        cartao("fa-percent", "% recebido", s.percentual_recebido === null ? "—" : pct(s.percentual_recebido),
            [{ html: s.percentual_em_dia === null ? "nada recebido ainda" : `${pct(s.percentual_em_dia)} recebido em dia` },
                { html: s.atraso_medio === null ? "" : `atraso médio de ${String(s.atraso_medio).replace(".", ",")} dia(s)` }].filter((l) => l.html)),
    ].join(""));
}

function desenharPagar(r, sit) {
    if (!r.ok) {
        const aviso = r.mensagem || "Você não tem permissão para consultar o contas a pagar.";
        $("#tf_kpis_pagar").html(["A pagar no período", "Pago", "Vencido", "A vencer"].map((t, i) =>
            cartaoBloqueado(["fa-money-bill-wave", "fa-check-circle", "fa-exclamation-triangle", "fa-calendar-alt"][i], t, aviso)).join(""));
        return;
    }
    const s = r.dados.resumo;
    const andam = sit.emCurso ? linhaAndamento(sit) : null;
    $("#tf_kpis_pagar").html([
        cartao("fa-money-bill-wave", "A pagar no período", brl(s.a_pagar.valor),
            [...linhas(sit, s.a_pagar.valor, s.a_pagar.anterior, brl, { sentido: "ruim", situacao: sit.curto ? sit : null }), { html: `${inteiro(s.titulos)} título(s)` }]),
        cartao("fa-check-circle", "Pago", brl(s.pago.valor),
            [...linhas(sit, s.pago.valor, s.pago.anterior, brl, { sentido: "neutro", realizado: true }), andam], "O que já foi baixado dos títulos que vencem no período"),
        cartao("fa-exclamation-triangle", "Vencido", brl(s.vencido.valor),
            [...linhas(sit, s.vencido.valor, s.vencido.anterior, brl, { sentido: "ruim", realizado: true }), { html: `${inteiro(s.fornecedores_vencidos)} fornecedor(es)` }],
            "Títulos do período em aberto com o vencimento antes de hoje"),
        cartao("fa-calendar-alt", "A vencer", brl(s.a_vencer.valor),
            linhas(sit, s.a_vencer.valor, s.a_vencer.anterior, brl, { sentido: "neutro", realizado: true }), "Títulos do período em aberto que vencem a partir de hoje"),
    ].join(""));
}

function semDados(caixa, id, texto) {
    apagarGrafico(id);
    $(caixa).css("height", "auto").html(`<p class="ti-sem-dados">${texto}</p>`);
}
function prepararCaixa(caixa, id, rotulo) {
    if (!$(`#${id}`).length) $(caixa).css("height", "").html(`<canvas id="${id}" role="img" aria-label="${rotulo}"></canvas>`);
}

function desenharMensal(rec, pag) {
    const base = (rec.ok ? rec.dados.mensal : pag.ok ? pag.dados.mensal : null);
    if (!base) return semDados("#tf_caixa_mensal", "tf_grafico_mensal", '<i class="fas fa-lock mr-1"></i> Sem permissão para ver o contas a receber e o contas a pagar.');
    prepararCaixa("#tf_caixa_mensal", "tf_grafico_mensal", "Valor a receber e a pagar por mês de vencimento");
    const datasets = [];
    if (rec.ok) datasets.push({ label: "A receber", data: rec.dados.mensal.map((m) => m.a_receber), backgroundColor: COR.atual, hoverBackgroundColor: COR.tooltip, maxBarThickness: 22 });
    if (pag.ok) datasets.push({ label: "A pagar", data: pag.dados.mensal.map((m) => m.a_pagar), backgroundColor: COR.neutro, hoverBackgroundColor: COR.atual, maxBarThickness: 22 });
    grafico("tf_grafico_mensal", {
        type: "bar",
        data: { labels: base.map((m) => rotuloMes(m.mes)), datasets },
        options: {
            maintainAspectRatio: false,
            legend: { display: false },
            tooltips: tooltipMarca({
                mode: "index", intersect: false, displayColors: true,
                callbacks: {
                    label: (t, d) => `${d.datasets[t.datasetIndex].label}: ${brl(t.yLabel)}`,
                    footer: (t) => {
                        const i = t[0].index;
                        const extra = [];
                        if (rec.ok) extra.push(`Recebido: ${brl(rec.dados.mensal[i].recebido)}`);
                        if (pag.ok) extra.push(`Pago: ${brl(pag.dados.mensal[i].pago)}`);
                        return extra;
                    },
                },
            }),
            scales: { xAxes: eixoX({ maxRotation: 0, autoSkip: true }), yAxes: eixoY({ maxTicksLimit: 5, callback: (v) => brlCurto(v) }) },
        },
    });
}

function desenharFaixas(rec, pag) {
    const base = rec.ok ? rec.dados.posicao_hoje : pag.ok ? pag.dados.posicao_hoje : null;
    if (!base) return semDados("#tf_caixa_faixas", "tf_grafico_faixas", '<i class="fas fa-lock mr-1"></i> Sem permissão para ver os títulos vencidos.');
    const faixas = base.filter((f) => f.chave !== "a_vencer");
    const valores = (r) => faixas.map((f) => (r.dados.posicao_hoje.find((x) => x.chave === f.chave) || {}).valor || 0);
    const qtd = (r, i) => (r.dados.posicao_hoje.find((x) => x.chave === faixas[i].chave) || {}).titulos || 0;
    const datasets = [];
    if (rec.ok) datasets.push({ label: "A receber", data: valores(rec), backgroundColor: COR.atual, hoverBackgroundColor: COR.tooltip, maxBarThickness: 16, origem: rec });
    if (pag.ok) datasets.push({ label: "A pagar", data: valores(pag), backgroundColor: COR.neutro, hoverBackgroundColor: COR.atual, maxBarThickness: 16, origem: pag });
    if (!datasets.some((d) => d.data.some((v) => v))) return semDados("#tf_caixa_faixas", "tf_grafico_faixas", '<i class="fas fa-check-circle mr-1"></i> Nenhum título vencido em aberto.');
    prepararCaixa("#tf_caixa_faixas", "tf_grafico_faixas", "Títulos vencidos por faixa de atraso");
    grafico("tf_grafico_faixas", {
        type: "horizontalBar",
        data: { labels: faixas.map((f) => f.nome), datasets },
        options: {
            maintainAspectRatio: false,
            legend: { display: false },
            tooltips: tooltipMarca({
                mode: "index", intersect: false, displayColors: true,
                callbacks: { label: (t, d) => `${d.datasets[t.datasetIndex].label}: ${brl(t.xLabel)} · ${inteiro(qtd(d.datasets[t.datasetIndex].origem, t.index))} título(s)` },
            }),
            scales: {
                xAxes: eixoY({ maxTicksLimit: 5, callback: (v) => brlCurto(v) }),
                yAxes: eixoX({ fontSize: 11 }),
            },
        },
    });
}

function desenharSemanas(pag) {
    if (!pag.ok) return semDados("#tf_caixa_semanas", "tf_grafico_semanas", '<i class="fas fa-lock mr-1"></i> Sem permissão para ver o contas a pagar.');
    const s = pag.dados.proximas_semanas;
    prepararCaixa("#tf_caixa_semanas", "tf_grafico_semanas", "Valor a pagar por semana nas próximas 8 semanas");
    grafico("tf_grafico_semanas", {
        type: "bar",
        data: { labels: s.map((x) => dataBr(x.inicio).slice(0, 5)), datasets: [{ label: "A pagar", data: s.map((x) => x.valor), backgroundColor: COR.atual, hoverBackgroundColor: COR.tooltip, maxBarThickness: 36 }] },
        options: {
            maintainAspectRatio: false,
            legend: { display: false },
            tooltips: tooltipMarca({
                callbacks: {
                    title: (t) => `${dataBr(s[t[0].index].inicio)} a ${dataBr(s[t[0].index].fim)}`,
                    label: (t) => `${brl(t.yLabel)} · ${inteiro(s[t.index].titulos)} título(s)`,
                },
            }),
            scales: { xAxes: eixoX({ maxRotation: 0 }), yAxes: eixoY({ maxTicksLimit: 5, callback: (v) => brlCurto(v) }) },
        },
    });
}

function tabela(lista, cabecalho, linha, vazio) {
    if (!lista.length) return `<p class="ti-vazio">${vazio}</p>`;
    return `<table class="table table-sm ti-tabela"><thead><tr>${cabecalho}</tr></thead><tbody>${lista.map(linha).join("")}</tbody></table>`;
}

function desenharRankings(rec, pag) {
    const bloqueado = (r, texto) => `<p class="ti-vazio"><i class="fas fa-lock mr-1"></i> ${escapar(texto)} <button type="button" class="ti-kpi-bloqueado" data-aviso="${escapar(r.mensagem || texto)}">Ver o caminho da permissão</button></p>`;
    $("#tf_devedores").html(!rec.ok ? bloqueado(rec, "Sem permissão para ver o contas a receber.") : tabela(rec.dados.devedores.slice(0, 6),
        '<th>Cliente</th><th class="ti-num">Vencido</th><th class="ti-num">Títulos</th><th class="ti-num">Maior atraso</th>',
        (d) => `<tr><td class="ti-produto">${escapar(d.nome)}${d.razao && d.razao !== d.nome ? `<span class="ti-sub">${escapar(d.razao)}</span>` : ""}</td>
            <td class="ti-num">${brl(d.valor)}</td><td class="ti-num">${inteiro(d.titulos)}</td><td class="ti-num ${d.maior_atraso > 30 ? "ti-atraso" : ""}">${inteiro(d.maior_atraso)} dia(s)</td></tr>`,
        "Nenhum cliente com título vencido em aberto."));
    $("#tf_fornecedores").html(!pag.ok ? bloqueado(pag, "Sem permissão para ver o contas a pagar.") : tabela(pag.dados.fornecedores.slice(0, 6),
        '<th>Fornecedor</th><th class="ti-num">Em aberto</th><th class="ti-num">Vencido</th><th class="ti-num">Próximo venc.</th>',
        (f) => `<tr><td class="ti-produto">${escapar(f.nome)}${f.razao && f.razao !== f.nome ? `<span class="ti-sub">${escapar(f.razao)}</span>` : ""}</td>
            <td class="ti-num">${brl(f.valor)}</td><td class="ti-num ${f.vencido ? "ti-atraso" : ""}">${f.vencido ? brl(f.vencido) : "—"}</td><td class="ti-num">${f.proximo_vencimento ? dataBr(f.proximo_vencimento) : "—"}</td></tr>`,
        "Nenhum título a pagar em aberto."));
}

function desenharAvisos(rec, pag) {
    const avisos = [];
    if (rec.ok && rec.dados.restrito_ao_proprio) avisos.push("Contas a receber: você vê só os títulos em que é o vendedor (sem a permissão 102.14).");
    if (rec.ok && rec.dados.ocultar_baixados) avisos.push("Contas a receber: os títulos baixados não aparecem para você (142.04).");
    if (pag.ok && pag.dados.somente_aprovados) avisos.push("Contas a pagar: você vê só os títulos aprovados (sem a permissão 115.23).");
    if (pag.ok && pag.dados.sem_empresa) avisos.push("Nenhuma empresa está liberada para você (Parâmetros > Colaboradores > Liberação de filial).");
    $("#tf_avisos").toggleClass("d-none", !avisos.length).html(avisos.map(escapar).join("<br>"));
}

// ---------- Carregar ----------

let pedido = 0;
async function carregar() {
    guardarSalvos(CHAVE, { periodo: tipoPeriodo, filial: $("#tf_filial").val() });
    const p = periodo();
    const params = new URLSearchParams({ data_inicial: p.ini, data_final: p.fim });
    if ($("#tf_filial").val()) params.set("filial", $("#tf_filial").val());
    const meu = ++pedido;
    $("#tf_resumo").html('<i class="fas fa-spinner fa-spin mr-1"></i> Calculando…');
    $("#tf_atualizar i").addClass("fa-spin");
    const [rec, pag] = await Promise.all([consultar(`/analise_contas_receber?${params}`), consultar(`/analise_contas_pagar?${params}`)]);
    if (meu !== pedido) return;
    $("#tf_atualizar i").removeClass("fa-spin");
    const erro = [rec, pag].find((r) => !r.ok && r.status !== 403);
    if (erro) {
        $("#tf_resumo").text("");
        return Swal.fire({ icon: "error", title: "Tela inicial do Financeiro", text: erro.mensagem || "Não foi possível calcular os números agora. Tente novamente." });
    }
    const sit = andamento(p.ini, p.fim);
    desenharAvisos(rec, pag);
    desenharReceber(rec, sit);
    desenharPagar(pag, sit);
    desenharMensal(rec, pag);
    desenharFaixas(rec, pag);
    desenharSemanas(pag);
    desenharRankings(rec, pag);
    const ok = rec.ok ? rec.dados : pag.ok ? pag.dados : null;
    const partes = [`Vencimento de ${dataBr(p.ini)} a ${dataBr(p.fim)}`];
    if (ok) partes.push(`comparado com ${dataBr(ok.comparado_com.data_inicial)} a ${dataBr(ok.comparado_com.data_final)}`, `posição de ${dataBr(ok.hoje)}`);
    if (sit.emCurso) partes.push("mês em andamento: recebido, pago e vencido comparados só no fim do mês");
    if ($("#tf_filial").val()) partes.push(`empresa ${$("#tf_filial option:selected").text()}`);
    $("#tf_resumo").text(partes.join(" · "));
}

$(async function () {
    const salvos = lerSalvos(CHAVE);
    if (["mes", "mes_anterior", "proximo"].includes(salvos.periodo)) tipoPeriodo = salvos.periodo;
    marcarSegmento(".tf-periodo", "periodo", tipoPeriodo);
    await carregarEmpresas("#tf_filial", salvos.filial);

    let espera = null;
    const recarregar = () => { clearTimeout(espera); espera = setTimeout(carregar, 300); };
    ligarSegmentos(".tf-periodo", "periodo", (v) => { tipoPeriodo = v; recarregar(); });
    $("#tf_filial").on("change", recarregar);
    $("#tf_atualizar").on("click", carregar);
    carregar();
});

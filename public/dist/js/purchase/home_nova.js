import {
    base, brl, brlCurto, inteiro, pct, iso, hoje, dataBr, rotuloMes, COR,
    periodoAnterior, andamento, comparar, linhaAndamento, cartao,
    tooltipMarca, eixoX, eixoY, larguraEixo, grafico, ligarSegmentos, marcarSegmento, carregarEmpresas, lerSalvos, guardarSalvos, consultar,
} from "../helpers/tela_inicial.js";

/*
 * Compras > Tela inicial (visual aprovado para Vendas). Indicadores só com o endpoint que já existe:
 * GET /orcamentos_compra?somente_total=1 (total e valor_total), que exige 027.01 e aplica as empresas liberadas e os
 * fornecedores da lista do colaborador. Sem a permissão, a API responde 403: a tela continua com as ações e os
 * atalhos e mostra o aviso no lugar dos números.
 * Comparação justa (regra de Vendas): o período é comparado com o mesmo trecho do mês anterior (ou do ano anterior, em
 * "Este ano"); sem base e período em andamento há até 3 dias ficam em cinza.
 */

const CHAVE = "compras_tela_inicial_filtros";
const APROVADOS = "AI,AP,FP,FI";
let tipoPeriodo = "mes";

function periodo() {
    const h = new Date();
    if (tipoPeriodo === "mes_anterior") {
        return { ini: iso(new Date(h.getFullYear(), h.getMonth() - 1, 1)), fim: iso(new Date(h.getFullYear(), h.getMonth(), 0)), unidade: "mes", rotulo: "mês anterior" };
    }
    if (tipoPeriodo === "ano") return { ini: `${h.getFullYear()}-01-01`, fim: hoje(), unidade: "ano", rotulo: "ano anterior" };
    // Este mês: até hoje (nada é lançado no futuro), para comparar com o mesmo trecho do mês anterior
    return { ini: iso(new Date(h.getFullYear(), h.getMonth(), 1)), fim: hoje(), unidade: "mes", rotulo: "mês anterior" };
}

/** Totais de /orcamentos_compra (quantidade e valor) com os filtros da tela. */
async function totais(extra) {
    const p = new URLSearchParams({ somente_total: "1", ...extra });
    if ($("#tc_filial").val()) p.set("filial", $("#tc_filial").val());
    const r = await consultar(`/orcamentos_compra?${p}`);
    if (!r.ok) throw r;
    return { total: Number(r.dados.total || 0), valor: Number(r.dados.valor_total || 0) };
}

function dozeMeses(fim) {
    const f = new Date(`${fim}T12:00:00`);
    const meses = [];
    for (let i = 11; i >= 0; i--) {
        const ini = new Date(f.getFullYear(), f.getMonth() - i, 1);
        const ult = new Date(f.getFullYear(), f.getMonth() - i + 1, 0);
        meses.push({ mes: iso(ini).slice(0, 7), ini: iso(ini), fim: iso(ult) > hoje() ? hoje() : iso(ult) });
    }
    return meses;
}

// ---------- Desenho ----------

function desenharHoje(d) {
    $("#tc_kpis_hoje").html([
        cartao("fa-hourglass-half", "Aguardando aprovação", inteiro(d.abertos.total), [
            { html: `${brl(d.abertos.valor)} em orçamentos em aberto` },
            { classe: d.abertosAntigos.total ? "ti-desce" : "ti-neutro", html: d.abertosAntigos.total ? `<b>${inteiro(d.abertosAntigos.total)}</b> lançado(s) há mais de 7 dias` : "nenhum há mais de 7 dias" },
        ]),
        cartao("fa-truck-loading", "Aprovados a receber", inteiro(d.aprovados.total + d.parciais.total + d.faturadosParcial.total), [
            { html: `${brl(d.aprovados.valor + d.parciais.valor + d.faturadosParcial.valor)}` },
            { html: `${inteiro(d.aprovados.total)} aprovado(s) · ${inteiro(d.parciais.total)} parcial(is) · ${inteiro(d.faturadosParcial.total)} faturado(s) parcial` },
        ], "Aprovados, aprovados parcialmente e faturados parcialmente"),
    ].join(""));
}

function desenharPeriodo(d, p) {
    const sit = andamento(p.ini, p.fim);
    // "Este mês"/"Este ano" terminam hoje: em curso; o trecho já passado é que se compara
    const nome = tipoPeriodo === "ano" ? "ano" : "mês";
    const linhas = (atual, anterior, formato, opcoes = {}) => {
        const l = [comparar({ atual, anterior, rotulo: p.rotulo, formato, situacao: sit, ...opcoes })];
        if (sit.curto) l.push(linhaAndamento(sit, nome));
        return l;
    };
    const taxa = (x) => (x.lancados.total ? (x.aprovadosPeriodo.total / x.lancados.total) * 100 : null);
    const taxaAtual = taxa(d.atual), taxaAnterior = taxa(d.anterior);
    $("#tc_kpis_periodo").html([
        cartao("fa-file-invoice-dollar", "Orçamentos lançados", inteiro(d.atual.lancados.total), linhas(d.atual.lancados.total, d.anterior.lancados.total, inteiro, { sentido: "neutro" })),
        cartao("fa-dollar-sign", "Valor lançado", brl(d.atual.lancados.valor), linhas(d.atual.lancados.valor, d.anterior.lancados.valor, brl, { sentido: "neutro" }),
            "Total geral dos orçamentos lançados no período, em qualquer situação"),
        cartao("fa-check-double", "Já aprovados", inteiro(d.atual.aprovadosPeriodo.total),
            [{ html: `${brl(d.atual.aprovadosPeriodo.valor)}` }, ...linhas(d.atual.aprovadosPeriodo.total, d.anterior.aprovadosPeriodo.total, inteiro, { sentido: "neutro" })],
            "Lançados no período que já foram aprovados (inteiros ou parciais), faturados parcialmente ou finalizados"),
        cartao("fa-percent", "Aprovação dos lançados", taxaAtual === null ? "—" : pct(taxaAtual),
            linhas(taxaAtual, taxaAnterior, (v) => (v === null ? "—" : pct(v)), { pontos: true, semBase: taxaAtual === null || taxaAnterior === null })),
    ].join(""));
}

function desenharMeses(meses) {
    const rotulos = meses.map((m) => rotuloMes(m.mes));
    const emCurso = meses.map((m) => m.mes === hoje().slice(0, 7));
    const opcoes = (formato, rotulo, curto) => ({
        maintainAspectRatio: false,
        legend: { display: false },
        tooltips: tooltipMarca({
            callbacks: {
                title: (t) => `${rotulos[t[0].index]}${emCurso[t[0].index] ? " (em andamento)" : ""}`,
                label: (t) => `${rotulo}: ${formato(t.yLabel)}`,
            },
        }),
        scales: { xAxes: eixoX({ autoSkip: true, maxRotation: 0 }), yAxes: eixoY({ maxTicksLimit: 4, precision: 0, callback: curto }, larguraEixo()) },
    });
    grafico("tc_grafico_valor", {
        type: "bar",
        data: { labels: rotulos, datasets: [{ label: "Valor lançado", data: meses.map((m) => m.valor), backgroundColor: emCurso.map((c) => (c ? COR.anterior : COR.atual)), hoverBackgroundColor: COR.tooltip, maxBarThickness: 36 }] },
        options: opcoes(brl, "Valor lançado", (v) => brlCurto(v)),
    });
    grafico("tc_grafico_qtd", {
        type: "bar",
        data: { labels: rotulos, datasets: [{ label: "Orçamentos", data: meses.map((m) => m.total), backgroundColor: COR.neutro, hoverBackgroundColor: COR.atual, maxBarThickness: 36 }] },
        options: opcoes(inteiro, "Orçamentos", (v) => inteiro(v)),
    });
}

function desenharAcompanhar(d) {
    // Orçamentos em aberto na tela de orçamentos; aprovados e faturados em parte na de pedidos (telas separadas)
    const orcamentos = `${base()}/purchase/purchase_quotes`;
    const pedidos = `${base()}/purchase/purchase_orders`;
    // [quantidade, título, detalhe, pede atenção, tela]
    const itens = [
        [d.abertosAntigos.total, "Em aberto há mais de 7 dias", "aguardando aprovação", true, orcamentos],
        [d.aprovados.total, "Aprovados", "aguardando a entrega", false, pedidos],
        [d.parciais.total, "Aprovados parcialmente", "com itens ainda por aprovar", false, pedidos],
        [d.faturadosParcial.total, "Faturados parcialmente", "com itens ainda por receber", false, pedidos],
    ];
    $("#tc_acompanhar").html(itens.map(([qtd, titulo, detalhe, atencao, link]) => `<a href="${link}">
        <span class="ti-hoje-num${!qtd ? " ti-zero" : atencao ? " ti-atencao" : ""}">${inteiro(qtd)}</span>
        <span class="ti-hoje-texto"><strong>${titulo}</strong><small>${detalhe}</small></span></a>`).join(""));
}

// ---------- Carregar ----------

let pedido = 0;
async function carregar() {
    guardarSalvos(CHAVE, { periodo: tipoPeriodo, filial: $("#tc_filial").val() });
    const p = periodo();
    const ant = periodoAnterior(p.ini, p.fim, p.unidade);
    const seteDias = new Date(); seteDias.setDate(seteDias.getDate() - 8);
    const meses = dozeMeses(p.fim);
    const meu = ++pedido;
    $("#tc_resumo").html('<i class="fas fa-spinner fa-spin mr-1"></i> Calculando…');
    $("#tc_atualizar i").addClass("fa-spin");
    try {
        const [abertos, abertosAntigos, aprovados, parciais, faturadosParcial, lancados, aprovadosPeriodo, lancadosAnt, aprovadosAnt, ...porMes] = await Promise.all([
            totais({ situacao: "EA" }),
            totais({ situacao: "EA", data_fim: iso(seteDias) }),
            totais({ situacao: "AI" }),
            totais({ situacao: "AP" }),
            totais({ situacao: "FP" }),
            totais({ situacao: "todas", data_inicio: p.ini, data_fim: p.fim }),
            totais({ situacao: APROVADOS, data_inicio: p.ini, data_fim: p.fim }),
            totais({ situacao: "todas", data_inicio: ant.ini, data_fim: ant.fim }),
            totais({ situacao: APROVADOS, data_inicio: ant.ini, data_fim: ant.fim }),
            ...meses.map((m) => totais({ situacao: "todas", data_inicio: m.ini, data_fim: m.fim })),
        ]);
        if (meu !== pedido) return;
        const d = {
            abertos, abertosAntigos, aprovados, parciais, faturadosParcial,
            atual: { lancados, aprovadosPeriodo }, anterior: { lancados: lancadosAnt, aprovadosPeriodo: aprovadosAnt },
        };
        $("#tc_sem_acesso").addClass("d-none");
        $("#tc_painel").removeClass("d-none");
        desenharHoje(d);
        desenharPeriodo(d, p);
        desenharMeses(meses.map((m, i) => ({ ...m, ...porMes[i] })));
        desenharAcompanhar(d);
        $("#tc_periodo_texto").text(`· ${dataBr(p.ini)} a ${dataBr(p.fim)}`);
        const partes = [`Lançados de ${dataBr(p.ini)} a ${dataBr(p.fim)}`, `comparado com ${dataBr(ant.ini)} a ${dataBr(ant.fim)}`];
        if (andamento(p.ini, p.fim).curto) partes.push("período em andamento: comparação em % a partir do 4º dia");
        if ($("#tc_filial").val()) partes.push(`empresa ${$("#tc_filial option:selected").text()}`);
        $("#tc_resumo").text(partes.join(" · "));
    } catch (r) {
        if (meu !== pedido) return;
        $("#tc_resumo").text("");
        if (r && r.status === 403) {
            $("#tc_painel").addClass("d-none");
            $("#tc_sem_acesso").removeClass("d-none").html(r.mensagem || "Você não tem permissão para consultar os orçamentos de compra.");
        } else {
            Swal.fire({ icon: "error", title: "Tela inicial de Compras", text: "Não foi possível calcular os números agora. Tente novamente." });
        }
    } finally {
        if (meu === pedido) $("#tc_atualizar i").removeClass("fa-spin");
    }
}

$(async function () {
    const salvos = lerSalvos(CHAVE);
    if (["mes", "mes_anterior", "ano"].includes(salvos.periodo)) tipoPeriodo = salvos.periodo;
    marcarSegmento(".tc-periodo", "periodo", tipoPeriodo);
    await carregarEmpresas("#tc_filial", salvos.filial);

    let espera = null;
    const recarregar = () => { clearTimeout(espera); espera = setTimeout(carregar, 300); };
    ligarSegmentos(".tc-periodo", "periodo", (v) => { tipoPeriodo = v; recarregar(); });
    $("#tc_filial").on("change", recarregar);
    $("#tc_atualizar").on("click", carregar);
    carregar();
});

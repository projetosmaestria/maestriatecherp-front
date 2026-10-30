import { escapar, quantidade, moeda, inteiro, data } from "./formato.js";

/*
 * Painel da Movimentação de estoque: fórmula do estoque real, indicadores da posição e do período,
 * gráfico de entradas x saídas por dia e lista por tipo de movimentação.
 */

// Séries do gráfico (validadas para daltonismo): entradas azul, saídas laranja
const COR_ENTRADA = "#2a78d6";
const COR_SAIDA = "#eb6834";

let grafico = null;

/** Número grande em forma curta (1,5 mi / 320 mil); o valor completo fica no title do cartão. */
function compacto(valor, { prefixo = "", casas = 2 } = {}) {
    const v = Number(valor) || 0;
    const abs = Math.abs(v);
    const curto = (n, sufixo) => `${prefixo}${(v / n).toLocaleString("pt-BR", { maximumFractionDigits: 2 })} ${sufixo}`;
    if (abs >= 1e9) return curto(1e9, "bi");
    if (abs >= 1e6) return curto(1e6, "mi");
    return prefixo ? moeda(v) : quantidade(v, casas);
}

function indicador({ rotulo, valor, detalhe = "", situacao = "", icone = "", aviso = "", completo = "" }) {
    const conteudo = `
        <div class="indicador-rotulo">${icone ? `<i class="fas ${icone}" aria-hidden="true"></i>` : ""}${escapar(rotulo)}</div>
        <div class="indicador-valor"${completo ? ` title="${escapar(completo)}"` : ""}>${valor}</div>
        ${detalhe ? `<div class="indicador-detalhe">${detalhe}</div>` : ""}`;
    if (aviso) return `<button type="button" class="indicador" data-sem-permissao="${escapar(aviso)}">${conteudo}</button>`;
    if (situacao) return `<button type="button" class="indicador" data-situacao="${situacao}" title="Ver na posição por produto">${conteudo}</button>`;
    return `<div class="indicador">${conteudo}</div>`;
}

function renderFormula(formula) {
    // Estoque real = estoque atual (base, sempre) + ou − as partes marcadas em Parâmetros
    const ativos = formula.componentes.filter((c) => c.ativo);
    $("#formula_texto").html(ativos.map((c, i) => `${i ? (c.sinal < 0 ? "− " : "+ ") : ""}${escapar(c.nome)}`).join(" "));
    $("#formula_alerta").empty();

    const situacao = (c) => c.base
        ? '<span class="badge badge-dark">Base do cálculo</span>'
        : c.ativo ? '<span class="badge badge-primary">Entra no cálculo</span>' : '<span class="badge badge-light border">Não marcado</span>';
    $("#formula_componentes").html(formula.componentes.map((c) => `
        <tr class="${c.ativo ? "" : "text-muted"}">
            <td class="text-nowrap">${c.base ? "" : c.sinal < 0 ? "(−) " : "(+) "}${escapar(c.nome)}</td>
            <td>${escapar(c.descricao)}</td>
            <td class="text-right grid-numero">${quantidade(c.total)}</td>
            <td>${situacao(c)}</td>
        </tr>`).join(""));
}

function renderPosicao(p, verCustos, avisoCustos, situacaoAtual) {
    const cartoes = [
        indicador({ rotulo: "Produtos no estoque", valor: inteiro(p.com_estoque), detalhe: `${inteiro(p.produtos)} cadastrados nos setores`, icone: "fa-boxes" }),
        indicador({ rotulo: "Estoque positivo", valor: inteiro(p.positivos), detalhe: "produtos com saldo", icone: "fa-arrow-up", situacao: "positivo" }),
        indicador({ rotulo: "Estoque negativo", valor: inteiro(p.negativos), detalhe: "saldo abaixo de zero", icone: "fa-exclamation-circle", situacao: "negativo" }),
        indicador({ rotulo: "Estoque zerado", valor: inteiro(p.zerados), detalhe: "cadastrados sem saldo", icone: "fa-circle", situacao: "zerado" }),
        indicador({ rotulo: "Estoque atual", valor: compacto(p.estoque_atual), completo: quantidade(p.estoque_atual), detalhe: "soma das quantidades", icone: "fa-warehouse" }),
        indicador({ rotulo: "Estoque real", valor: compacto(p.estoque_real), completo: quantidade(p.estoque_real), detalhe: `${inteiro(p.real_negativo)} produto(s) com real negativo`, icone: "fa-calculator", situacao: "real_negativo" }),
        indicador({ rotulo: "Abaixo do mínimo", valor: inteiro(p.abaixo_minimo), detalhe: "estoque menor que o mínimo", icone: "fa-level-down-alt", situacao: "abaixo_minimo" }),
        verCustos
            ? indicador({ rotulo: "Valor do estoque", valor: compacto(p.valor_estoque, { prefixo: "R$ " }), completo: moeda(p.valor_estoque), detalhe: "saldo positivo × custo médio", icone: "fa-dollar-sign" })
            : indicador({ rotulo: "Valor do estoque", valor: '<i class="fas fa-lock"></i>', detalhe: "sem permissão para ver custos", icone: "fa-dollar-sign", aviso: avisoCustos }),
    ];
    $("#indicadores_posicao").html(cartoes.join(""));
    marcarSituacao(situacaoAtual);
}

function renderPeriodo(periodo, filtros) {
    $("#periodo_texto").text(`de ${data(filtros.data_inicial)} a ${data(filtros.data_final)}`);
    $("#indicadores_periodo").html([
        indicador({ rotulo: "Entradas", valor: compacto(periodo.entradas), completo: quantidade(periodo.entradas), detalhe: "quantidade que entrou", icone: "fa-sign-in-alt" }),
        indicador({ rotulo: "Saídas", valor: compacto(periodo.saidas), completo: quantidade(periodo.saidas), detalhe: "quantidade que saiu", icone: "fa-sign-out-alt" }),
        indicador({ rotulo: "Saldo do período", valor: `${periodo.saldo > 0 ? "+" : ""}${compacto(periodo.saldo)}`, completo: quantidade(periodo.saldo), detalhe: "entradas − saídas", icone: "fa-balance-scale" }),
        indicador({ rotulo: "Movimentações", valor: inteiro(periodo.movimentos), detalhe: `${inteiro(periodo.produtos)} produto(s) movimentado(s)`, icone: "fa-exchange-alt", situacao: "movimentados" }),
    ].join(""));
}

const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

/** Rótulo do eixo (dd/mm ou jan/26) e título da dica (dd/mm/aaaa ou janeiro de 2026) de cada ponto. */
function rotulosPeriodo(d, porMes) {
    if (!porMes) return { eixo: data(d).slice(0, 5), dica: data(d) };
    const [ano, mes] = String(d).split("-");
    const nome = MESES[parseInt(mes, 10) - 1] || mes;
    return { eixo: `${nome.slice(0, 3)}/${ano.slice(2)}`, dica: `${nome} de ${ano}` };
}

// agrupamento "dia" (até um mês) ou "mes" (períodos maiores: soma dos dias de cada mês)
function renderGrafico(porDia, agrupamento = "dia") {
    const porMes = agrupamento === "mes";
    const rotulos = porDia.map((d) => rotulosPeriodo(d.data, porMes));
    $("#grafico_titulo").text(porMes ? "Entradas e saídas por mês" : "Entradas e saídas por dia");
    $("#grafico_dias").attr("aria-label", porMes ? "Gráfico de entradas e saídas por mês" : "Gráfico de entradas e saídas por dia");
    const vazio = !porDia.length;
    $("#grafico_dias_vazio").prop("hidden", !vazio);
    $("#grafico_dias").closest(".grafico-area").prop("hidden", vazio);
    if (grafico) {
        grafico.destroy();
        grafico = null;
    }
    if (vazio || typeof Chart === "undefined") return;

    const serie = (rotulo, cor, campo) => ({
        label: rotulo, data: porDia.map((d) => d[campo]), backgroundColor: cor, hoverBackgroundColor: cor,
        borderColor: "#ffffff", borderWidth: 1, barPercentage: 0.9, categoryPercentage: 0.8, maxBarThickness: 28,
    });
    grafico = new Chart(document.getElementById("grafico_dias"), {
        type: "bar",
        data: {
            labels: rotulos.map((r) => r.eixo),
            datasets: [serie("Entradas", COR_ENTRADA, "entradas"), serie("Saídas", COR_SAIDA, "saidas")],
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            animation: { duration: 0 },
            legend: { position: "top", align: "end", labels: { boxWidth: 12, fontColor: "#4b5563" } },
            tooltips: {
                mode: "index", intersect: false,
                callbacks: {
                    title: (itens) => rotulos[itens[0].index].dica,
                    label: (item, d) => `${d.datasets[item.datasetIndex].label}: ${quantidade(item.yLabel)}`,
                    footer: (itens) => `${inteiro(porDia[itens[0].index].movimentos)} movimentação(ões)`,
                },
            },
            scales: {
                xAxes: [{ gridLines: { display: false }, ticks: { fontColor: "#6b7280", autoSkip: true, maxRotation: 0 } }],
                yAxes: [{
                    gridLines: { color: "#eef0f3", zeroLineColor: "#d1d5db" },
                    ticks: { beginAtZero: true, precision: 0, fontColor: "#6b7280", maxTicksLimit: 6, callback: (v) => quantidade(v, 0) },
                }],
            },
        },
    });
}

function renderTipos(porTipo) {
    if (!porTipo.length) {
        $("#lista_tipos").html('<li class="text-muted">Nenhuma movimentação no período.</li>');
        return;
    }
    const maior = Math.max(...porTipo.map((t) => t.entradas + t.saidas), 1);
    $("#lista_tipos").html(porTipo.map((t) => `
        <li>
            <div class="barra-rotulo">
                <span class="font-weight-bold">${escapar(t.nome)}</span>
                <span class="text-muted text-nowrap">${inteiro(t.movimentos)} mov.</span>
            </div>
            <div class="barra-rotulo small text-muted">
                <span><span class="legenda-serie serie-entrada"></span>Entradas ${quantidade(t.entradas)}</span>
                <span><span class="legenda-serie serie-saida"></span>Saídas ${quantidade(t.saidas)}</span>
            </div>
            <div class="barra-trilho" aria-hidden="true">
                ${t.entradas ? `<span class="barra serie-entrada" style="width:${(t.entradas / maior) * 100}%"></span>` : ""}
                ${t.saidas ? `<span class="barra serie-saida" style="width:${(t.saidas / maior) * 100}%"></span>` : ""}
            </div>
        </li>`).join(""));
}

/** Destaca o cartão correspondente à situação filtrada na grid de produtos. */
function marcarSituacao(situacao) {
    $(".indicador[data-situacao]").removeClass("ativo").attr({ title: "Ver na posição por produto", "aria-pressed": "false" })
        .filter(`[data-situacao="${situacao}"]`).addClass("ativo").attr({ title: "Clique de novo para desmarcar", "aria-pressed": "true" });
}

function renderPainel(resumo, { avisoCustos, situacao }) {
    renderFormula(resumo.formula);
    renderPosicao(resumo.posicao, resumo.ver_custos, avisoCustos, situacao);
    renderPeriodo(resumo.periodo, resumo.filtros);
    renderTipos(resumo.periodo.por_tipo); // antes do gráfico, que ocupa a altura do cartão da lista
    renderGrafico(resumo.periodo.por_periodo, resumo.periodo.agrupamento);
}

function painelCarregando() {
    const esqueleto = '<div class="indicador"><div class="indicador-rotulo">&nbsp;</div><div class="indicador-valor text-muted">…</div></div>';
    $("#indicadores_posicao").html(esqueleto.repeat(8));
    $("#indicadores_periodo").html(esqueleto.repeat(4));
}

/** Ajusta o gráfico ao tamanho atual (desenhado com a área recolhida, ele fica com largura zero). */
function redimensionarGrafico() {
    if (grafico) grafico.resize();
}

export { renderPainel, painelCarregando, marcarSituacao, redimensionarGrafico };

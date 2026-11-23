import { escapar, quantidade, moeda, inteiro, data } from "./formato.js";

/*
 * Painel da Movimentação de estoque: fórmula do estoque real, indicadores da posição e do período e gráficos.
 * O usuário escolhe quais indicadores e gráficos aparecem e a ordem ("Personalizar painel", tela estoque_painel em
 * GET /grid_preferencia); sem escolha vale o padrão (o painel original). Os indicadores ficam no bloco deles
 * (posição ou período), na ordem escolhida; os gráficos, lado a lado na ordem escolhida.
 * Valores em reais seguem a permissão de custos (009.11): sem ela, o cadeado no lugar do valor.
 */

// Itens do painel original (padrão quando a preferência do usuário não carrega)
const ITENS_PADRAO = [
    "pos_produtos", "pos_positivo", "pos_negativo", "pos_zerado", "pos_estoque_atual", "pos_estoque_real", "pos_abaixo_minimo", "pos_valor_estoque",
    "per_entradas", "per_saidas", "per_saldo", "per_movimentos", "graf_periodo", "graf_tipos",
];
// Gráficos que pedem dados a mais à API (GET /movimentacao_estoque/resumo?graficos=...)
const GRAFICOS_API = { graf_valor_setor: "valor_setor", graf_saidas_grupo: "saidas_grupo" };

// Séries do gráfico (validadas para daltonismo): entradas azul, saídas laranja
const COR_ENTRADA = "#2a78d6";
const COR_SAIDA = "#eb6834";

let grafico = null;

/** Número grande em forma curta (1,5 mi / 320 mil); o valor completo fica no title do cartão. */
function compacto(valor, { prefixo = "", casas } = {}) {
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

/** Cartões da posição do estoque, por chave do item do painel. */
function cartoesPosicao(p, verCustos, avisoCustos) {
    return {
        pos_produtos: () => indicador({ rotulo: "Produtos no estoque", valor: inteiro(p.com_estoque), detalhe: `${inteiro(p.produtos)} cadastrados nos setores`, icone: "fa-boxes" }),
        pos_positivo: () => indicador({ rotulo: "Estoque positivo", valor: inteiro(p.positivos), detalhe: "produtos com saldo", icone: "fa-arrow-up", situacao: "positivo" }),
        pos_negativo: () => indicador({ rotulo: "Estoque negativo", valor: inteiro(p.negativos), detalhe: "saldo abaixo de zero", icone: "fa-exclamation-circle", situacao: "negativo" }),
        pos_zerado: () => indicador({ rotulo: "Estoque zerado", valor: inteiro(p.zerados), detalhe: "cadastrados sem saldo", icone: "fa-circle", situacao: "zerado" }),
        pos_estoque_atual: () => indicador({ rotulo: "Estoque atual", valor: compacto(p.estoque_atual), completo: quantidade(p.estoque_atual), detalhe: "soma das quantidades", icone: "fa-warehouse" }),
        pos_estoque_real: () => indicador({ rotulo: "Estoque real", valor: compacto(p.estoque_real), completo: quantidade(p.estoque_real), detalhe: `${inteiro(p.real_negativo)} produto(s) com real negativo`, icone: "fa-calculator", situacao: "real_negativo" }),
        pos_abaixo_minimo: () => indicador({ rotulo: "Abaixo do mínimo", valor: inteiro(p.abaixo_minimo), detalhe: "estoque menor que o mínimo", icone: "fa-level-down-alt", situacao: "abaixo_minimo" }),
        pos_valor_estoque: () => (verCustos
            ? indicador({ rotulo: "Valor do estoque", valor: compacto(p.valor_estoque, { prefixo: "R$ " }), completo: moeda(p.valor_estoque), detalhe: "saldo positivo × custo médio", icone: "fa-dollar-sign" })
            : indicador({ rotulo: "Valor do estoque", valor: '<i class="fas fa-lock"></i>', detalhe: "sem permissão para ver custos", icone: "fa-dollar-sign", aviso: avisoCustos })),
    };
}

/** Cartões das movimentações do período, por chave do item do painel. */
function cartoesPeriodo(periodo) {
    return {
        per_entradas: () => indicador({ rotulo: "Entradas", valor: compacto(periodo.entradas), completo: quantidade(periodo.entradas), detalhe: "quantidade que entrou", icone: "fa-sign-in-alt" }),
        per_saidas: () => indicador({ rotulo: "Saídas", valor: compacto(periodo.saidas), completo: quantidade(periodo.saidas), detalhe: "quantidade que saiu", icone: "fa-sign-out-alt" }),
        per_saldo: () => indicador({ rotulo: "Saldo do período", valor: `${periodo.saldo > 0 ? "+" : ""}${compacto(periodo.saldo)}`, completo: quantidade(periodo.saldo), detalhe: "entradas − saídas", icone: "fa-balance-scale" }),
        per_movimentos: () => indicador({ rotulo: "Movimentações", valor: inteiro(periodo.movimentos), detalhe: `${inteiro(periodo.produtos)} produto(s) movimentado(s)`, icone: "fa-exchange-alt", situacao: "movimentados" }),
    };
}

/** Desenha os cartões escolhidos de um bloco (na ordem escolhida); o bloco some quando não tem nenhum. */
function renderBloco(seletor, cartoes, itens) {
    const escolhidos = itens.filter((i) => cartoes[i]);
    $(seletor).html(escolhidos.map((i) => cartoes[i]()).join("")).prop("hidden", !escolhidos.length);
    $(seletor).prev(".painel-titulo").prop("hidden", !escolhidos.length);
}

function renderPosicao(p, verCustos, avisoCustos, situacaoAtual, itens) {
    renderBloco("#indicadores_posicao", cartoesPosicao(p, verCustos, avisoCustos), itens);
    marcarSituacao(situacaoAtual);
}

function renderPeriodo(periodo, filtros, itens) {
    $("#periodo_texto").text(`de ${data(filtros.data_inicial)} a ${data(filtros.data_final)}`);
    renderBloco("#indicadores_periodo", cartoesPeriodo(periodo), itens);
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
    if (!$("#lista_tipos").length) return;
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

/** Lista com barras (ranking) no mesmo formato da lista por tipo: rótulo, valores em texto e barras de apoio. */
function listaBarras(linhas, { vazio, maior }) {
    if (!linhas.length) return `<li class="text-muted">${escapar(vazio)}</li>`;
    const topo = Math.max(...linhas.map(maior), 1);
    return linhas.map((l) => `
        <li>
            <div class="barra-rotulo">
                <span class="font-weight-bold">${escapar(l.titulo)}</span>
                <span class="text-muted text-nowrap">${l.direita || ""}</span>
            </div>
            ${l.detalhe ? `<div class="barra-rotulo small text-muted">${l.detalhe}</div>` : ""}
            <div class="barra-trilho" aria-hidden="true">
                ${l.barras.filter((b) => b.valor > 0).map((b) => `<span class="barra ${b.classe}" style="width:${(b.valor / topo) * 100}%"></span>`).join("")}
            </div>
        </li>`).join("");
}

const cadeadoValor = (aviso) => `<button type="button" class="btn btn-sm btn-link text-muted p-0 align-baseline" data-sem-permissao="${escapar(aviso)}" title="Sem permissão para ver custos"><i class="fas fa-lock"></i></button>`;

function renderMaisMovimentados(lista) {
    $("#lista_mais_movimentados").html(listaBarras((lista || []).map((p) => ({
        titulo: `${p.produto} - ${p.descricao}`,
        direita: `${inteiro(p.movimentos)} mov.`,
        detalhe: `<span><span class="legenda-serie serie-entrada"></span>Entradas ${quantidade(p.entradas)}${p.unidade ? ` ${escapar(p.unidade)}` : ""}</span>
            <span><span class="legenda-serie serie-saida"></span>Saídas ${quantidade(p.saidas)}${p.unidade ? ` ${escapar(p.unidade)}` : ""}</span>`,
        barras: [{ classe: "serie-entrada", valor: p.entradas }, { classe: "serie-saida", valor: p.saidas }],
    })), { vazio: "Nenhuma movimentação no período.", maior: (l) => l.barras[0].valor + l.barras[1].valor }));
}

// Valor do estoque por setor: com custos, as barras são o valor; sem, a quantidade (o valor mostra o cadeado)
function renderValorSetor(lista, verCustos, avisoCustos) {
    $("#lista_valor_setor").html(listaBarras((lista || []).map((s) => ({
        titulo: s.nome,
        direita: verCustos ? moeda(s.valor) : cadeadoValor(avisoCustos),
        detalhe: `<span>Estoque atual ${quantidade(s.quantidade)}</span>`,
        barras: [{ classe: "serie-entrada", valor: verCustos ? s.valor : Math.max(s.quantidade, 0) }],
    })), { vazio: "Nenhum setor com estoque.", maior: (l) => l.barras[0].valor }));
}

// Saídas do período por grupo: quantidade para todos; o valor (custo das saídas) só com custos
function renderSaidasGrupo(lista, total, verCustos, avisoCustos) {
    const linhas = (lista || []).map((g) => ({
        titulo: g.nome,
        direita: verCustos ? moeda(g.valor) : cadeadoValor(avisoCustos),
        detalhe: `<span><span class="legenda-serie serie-saida"></span>Saídas ${quantidade(g.saidas)}</span><span>${inteiro(g.movimentos)} mov.</span>`,
        barras: [{ classe: "serie-saida", valor: verCustos ? g.valor : g.saidas }],
    }));
    $("#lista_saidas_grupo").html(listaBarras(linhas, { vazio: "Nenhuma saída no período.", maior: (l) => l.barras[0].valor })
        + (total > linhas.length ? `<li class="small text-muted">Os ${linhas.length} maiores de ${inteiro(total)} grupos.</li>` : ""));
}

/*
 * Cartões dos gráficos: largura (colunas do Bootstrap em telas grandes) e corpo. Os novos ficam fora do padrão e o
 * usuário inclui em "Personalizar painel".
 */
const GRAFICOS = {
    graf_periodo: {
        classe: "col-lg-8",
        html: () => `
            <div class="card-header"><h3 class="card-title" id="grafico_titulo">Entradas e saídas por dia</h3></div>
            <div class="card-body painel-grafico">
                <div class="grafico-area"><canvas id="grafico_dias" aria-label="Gráfico de entradas e saídas por dia" role="img"></canvas></div>
                <div class="ajuda mt-2" id="grafico_dias_vazio" hidden>Nenhuma movimentação no período.</div>
            </div>`,
    },
    graf_tipos: {
        classe: "col-lg-4",
        html: () => `<div class="card-header"><h3 class="card-title">Por tipo de movimentação</h3></div><div class="card-body"><ul class="barras-lista" id="lista_tipos"></ul></div>`,
    },
    graf_mais_movimentados: {
        classe: "col-lg-4",
        html: () => `<div class="card-header"><h3 class="card-title">Produtos mais movimentados</h3></div><div class="card-body"><ul class="barras-lista" id="lista_mais_movimentados"></ul></div>`,
    },
    graf_valor_setor: {
        classe: "col-lg-4",
        html: () => `<div class="card-header"><h3 class="card-title">Valor do estoque por setor</h3></div><div class="card-body"><ul class="barras-lista" id="lista_valor_setor"></ul></div>`,
    },
    graf_saidas_grupo: {
        classe: "col-lg-4",
        html: () => `<div class="card-header"><h3 class="card-title">Saídas por grupo de produto</h3></div><div class="card-body"><ul class="barras-lista" id="lista_saidas_grupo"></ul></div>`,
    },
};

/** Monta os cartões dos gráficos escolhidos, na ordem (só quando a escolha muda, para não piscar a cada filtro). */
let graficosMontados = "";
function montarGraficos(itens) {
    const escolhidos = itens.filter((i) => GRAFICOS[i]);
    const chave = escolhidos.join(",");
    if (chave === graficosMontados) return;
    graficosMontados = chave;
    if (grafico) {
        grafico.destroy();
        grafico = null;
    }
    $("#graficos_estoque").html(escolhidos.map((i) => `<div class="${GRAFICOS[i].classe} painel-coluna" data-item="${i}"><div class="card">${GRAFICOS[i].html()}</div></div>`).join(""))
        .prop("hidden", !escolhidos.length);
}

/** Gráficos escolhidos que pedem dados a mais à API (parâmetro graficos do resumo). */
function graficosDaApi(itens) {
    return (itens || ITENS_PADRAO).filter((i) => GRAFICOS_API[i]).map((i) => GRAFICOS_API[i]).join(",");
}

function renderPainel(resumo, { avisoCustos, situacao, itens }) {
    const lista = itens || ITENS_PADRAO;
    renderFormula(resumo.formula);
    renderPosicao(resumo.posicao, resumo.ver_custos, avisoCustos, situacao, lista);
    renderPeriodo(resumo.periodo, resumo.filtros, lista);
    montarGraficos(lista);
    renderTipos(resumo.periodo.por_tipo); // antes do gráfico, que ocupa a altura do cartão da lista
    if ($("#grafico_dias").length) renderGrafico(resumo.periodo.por_periodo, resumo.periodo.agrupamento);
    if ($("#lista_mais_movimentados").length) renderMaisMovimentados(resumo.periodo.mais_movimentados);
    if ($("#lista_valor_setor").length) renderValorSetor(resumo.posicao.por_setor, resumo.ver_custos, avisoCustos);
    if ($("#lista_saidas_grupo").length) renderSaidasGrupo(resumo.periodo.saidas_por_grupo, resumo.periodo.saidas_grupos_total, resumo.ver_custos, avisoCustos);
}

function painelCarregando(itens) {
    const lista = itens || ITENS_PADRAO;
    const esqueleto = '<div class="indicador"><div class="indicador-rotulo">&nbsp;</div><div class="indicador-valor text-muted">…</div></div>';
    const qtd = (prefixo) => lista.filter((i) => i.startsWith(prefixo)).length;
    $("#indicadores_posicao").html(esqueleto.repeat(qtd("pos_")));
    $("#indicadores_periodo").html(esqueleto.repeat(qtd("per_")));
}

/** Ajusta o gráfico ao tamanho atual (desenhado com a área recolhida, ele fica com largura zero). */
function redimensionarGrafico() {
    if (grafico) grafico.resize();
}

export { renderPainel, painelCarregando, marcarSituacao, redimensionarGrafico, graficosDaApi, ITENS_PADRAO };

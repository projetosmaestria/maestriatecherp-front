import { escapar } from "../../../helpers/acoes_registro.js";

/*
 * Gráfico de um relatório do gerador (Chart.js 2): os pontos vêm prontos da API (services/relatorios/grafico.js). Uma série
 * só, numa cor; na pizza, cinco cores e o cinza de "Outros". A tabela logo abaixo traz os mesmos números.
 */

const AZUL = "#257de0";
const PIZZA = ["#257de0", "#f47230", "#00b894", "#f2a600", "#ee7fac", "#008a17"];
const CINZA = "#8a94a0";
const TEXTO = "#5b6775";
const curto = (t, n = 26) => (t.length > n ? `${t.slice(0, n - 1)}…` : t);

export function htmlGrafico(g) {
    if (!g || !g.pontos.length) return "";
    const altura = g.tipo === "barras" ? Math.max(140, g.pontos.length * 26 + 50) : 300;
    const nome = `${g.rotulo} por ${g.grupo.toLowerCase()}`;
    return `<figure class="cr-grafico">
        <figcaption>${escapar(nome)}</figcaption>
        <div style="height:${altura}px"><canvas role="img" aria-label="Gráfico: ${escapar(nome)}. Os valores estão na tabela abaixo."></canvas></div>
        ${g.nota ? `<p class="ajuda mb-0">${escapar(g.nota)}.</p>` : ""}
    </figure>`;
}

export function desenharGrafico($alvo, g, formatar) {
    const anterior = $alvo.data("grafico");
    if (anterior) { anterior.destroy(); $alvo.removeData("grafico"); }
    const tela = $alvo.find(".cr-grafico canvas")[0];
    if (!tela || !window.Chart) return;

    const fontFamily = getComputedStyle(document.body).fontFamily;
    const valor = (v) => formatar(v, g.tipo_valor, true);
    const pizza = g.tipo === "pizza";
    const deitado = g.tipo === "barras";
    const soma = g.pontos.reduce((s, p) => s + Number(p.valor), 0);
    const parte = (v) => `${(soma ? (v / soma) * 100 : 0).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`;
    const cor = (p, i) => (p.outros ? CINZA : pizza ? PIZZA[i] : AZUL);

    const serie = { label: g.rotulo, data: g.pontos.map((p) => Number(p.valor)) };
    if (g.tipo === "linha") Object.assign(serie, { borderColor: AZUL, backgroundColor: AZUL, fill: false, lineTension: 0, borderWidth: 2, pointRadius: g.pontos.length > 31 ? 0 : 4, pointHitRadius: 12, pointHoverRadius: 5 });
    else Object.assign(serie, { backgroundColor: g.pontos.map(cor), borderColor: "#ffffff", borderWidth: pizza ? 2 : 0, maxBarThickness: 34 });

    const eixoValor = [{ ticks: { beginAtZero: true, fontFamily, fontColor: TEXTO, maxTicksLimit: 6, callback: (v) => Number(v).toLocaleString("pt-BR", { notation: "compact", maximumFractionDigits: 1 }) }, gridLines: { color: "#edf0f3", zeroLineColor: "#c5ccd4", drawBorder: false } }];
    const eixoNome = [{ ticks: { fontFamily, fontColor: TEXTO, autoSkip: !deitado, maxRotation: 45, callback: (t) => curto(String(t), window.innerWidth < 576 ? 16 : 26) }, gridLines: { display: false } }];
    $alvo.data("grafico", new window.Chart(tela.getContext("2d"), {
        type: { colunas: "bar", barras: "horizontalBar", linha: "line", pizza: "pie" }[g.tipo],
        data: { labels: g.pontos.map((p) => p.texto), datasets: [serie] },
        options: {
            responsive: true, maintainAspectRatio: false, animation: { duration: 0 },
            legend: pizza ? {
                position: window.innerWidth < 576 ? "bottom" : "right", onClick: () => {},
                labels: { fontFamily, fontColor: "#1f2933", boxWidth: 12, generateLabels: () => g.pontos.map((p, i) => ({ text: `${curto(p.texto)} · ${parte(p.valor)}`, fillStyle: cor(p, i), strokeStyle: "#ffffff", index: i })) },
            } : { display: false },
            tooltips: {
                titleFontFamily: fontFamily, bodyFontFamily: fontFamily,
                mode: pizza ? "nearest" : "index", intersect: pizza, axis: deitado ? "y" : "x",
                callbacks: {
                    title: (itens) => (itens.length ? g.pontos[itens[0].index].texto : ""),
                    label: (item) => `${g.rotulo}: ${valor(g.pontos[item.index].valor)}${pizza ? ` (${parte(g.pontos[item.index].valor)})` : ""}`,
                },
            },
            scales: pizza ? {} : { xAxes: deitado ? eixoValor : eixoNome, yAxes: deitado ? eixoNome : eixoValor },
        },
    }));
}

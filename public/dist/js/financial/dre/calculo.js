/*
 * Recalcula as linhas do DRE na tela quando o usuário digita uma variável. Igual a calcularPeriodo() e
 * montarLinhas() de services/financeiro/dre_calculo.js da API (que é a fonte do número gravado e exportado):
 * mantenha os dois iguais.
 *   - contas/variável: sinal "-" deixa sempre negativo (−|valor|); "+" mantém;
 *   - fórmula (só blocos anteriores): "+" soma o valor do bloco; "-" abate −|valor| de contas/variável e −valor de
 *     outro bloco com fórmula;
 *   - misto: contas + variáveis + fórmula, com o sinal do bloco sobre o total.
 */

const arred = (v) => Math.round(v * 100) / 100 || 0; // sem -0

function valorDaReferencia(linha, ref, valores, porOrdem) {
    const r = Number(ref.bloco_ordem);
    if (!(r < Number(linha.ordem))) return 0;
    const v = valores[r] || 0;
    if (ref.operador !== "-") return v;
    const origem = porOrdem.get(r);
    const resultado = origem && (origem.tipo === "formula" || (origem.tipo === "misto" && (origem.formula || []).length > 0));
    return resultado ? -v : -Math.abs(v);
}

export function calcularPeriodo(linhas, brutos) {
    const valores = {};
    const porOrdem = new Map(linhas.map((l) => [Number(l.ordem), l]));
    const somaDaFormula = (l) => (l.formula || []).reduce((soma, ref) => soma + valorDaReferencia(l, ref, valores, porOrdem), 0);
    linhas.forEach((l) => {
        let valor = 0;
        if (l.tipo === "formula") {
            valor = somaDaFormula(l);
        } else {
            const v = (Number(brutos[l.ordem]) || 0) + (l.tipo === "misto" ? somaDaFormula(l) : 0);
            valor = l.sinal === "-" ? -Math.abs(v) : v;
        }
        valores[l.ordem] = arred(valor);
    });
    return valores;
}

/** Composição do bloco misto (contas, variáveis e fórmula com o sinal), igual a comporMisto() da API. */
function comporMisto(linha, linhas, periodos) {
    const c = linha.composicao;
    const porOrdem = new Map(linhas.map((l) => [Number(l.ordem), l]));
    periodos.forEach((p) => {
        const valores = Object.fromEntries(linhas.map((l) => [l.ordem, l.valores[p]]));
        const refs = (linha.formula || []).map((ref) => valorDaReferencia(linha, ref, valores, porOrdem));
        const contas = Number(c.contas_brutas[p]) || 0;
        const variaveis = (Number(linha.brutos[p]) || 0) - contas;
        const formula = refs.reduce((s, v) => s + v, 0);
        const total = arred(contas + variaveis + formula);
        const fatorDe = (t) => (linha.sinal === "-" && t > 0 ? -1 : 1);
        const fator = fatorDe(total);
        // O total mudou de lado: as contas da árvore trocam de sinal junto
        if (fator !== fatorDe(c.totais[p])) inverterContas(linha.arvore, p, periodos);
        c.contas[p] = arred(contas * fator);
        c.variaveis[p] = arred(variaveis * fator);
        c.formula[p] = arred(formula * fator);
        c.totais[p] = total;
        refs.forEach((v, i) => { c.referencias[i].valores[p] = arred(v * fator); });
    });
}

function inverterContas(nos, periodo, periodos) {
    (nos || []).forEach((n) => {
        n.valores[periodo] = arred(-(n.valores[periodo] || 0));
        n.acumulado = arred(periodos.reduce((s, p) => s + (n.valores[p] || 0), 0));
        inverterContas(n.filhos, periodo, periodos);
    });
}

const percentual = (valor, base) => (base ? Math.round((valor / base) * 10000) / 100 : null);

/** Recalcula valores, percentuais e acumulados das linhas (já vindas da API) com os brutos atuais. */
export function recalcular(dre) {
    const porPeriodo = {};
    dre.periodos.forEach((p) => {
        const brutos = {};
        dre.linhas.forEach((l) => { brutos[l.ordem] = l.brutos[p]; });
        porPeriodo[p] = calcularPeriodo(dre.linhas, brutos);
    });
    const base = dre.base;
    const totalBase = base === null ? 0 : dre.periodos.reduce((s, p) => s + (porPeriodo[p][base] || 0), 0);
    dre.linhas.forEach((l) => {
        let acumulado = 0;
        dre.periodos.forEach((p) => {
            l.valores[p] = porPeriodo[p][l.ordem] || 0;
            l.percentuais[p] = percentual(l.valores[p], base === null ? 0 : porPeriodo[p][base]);
            acumulado += l.valores[p];
        });
        l.acumulado = arred(acumulado);
        l.percentual_acumulado = percentual(l.acumulado, totalBase);
    });
    dre.linhas.filter((l) => l.composicao).forEach((l) => comporMisto(l, dre.linhas, dre.periodos));
    return dre;
}

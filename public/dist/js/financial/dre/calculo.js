/*
 * Recalcula as linhas do DRE na tela quando o usuário digita uma variável. Igual a calcularPeriodo() e
 * montarLinhas() de services/financeiro/dre_calculo.js da API (que é a fonte do número gravado e exportado):
 * mantenha os dois iguais.
 *   - contas/variável: sinal "-" deixa sempre negativo (−|valor|); "+" mantém;
 *   - fórmula (só blocos anteriores): "+" soma o valor do bloco; "-" abate −|valor| de contas/variável e −valor de
 *     outra fórmula.
 */

const arred = (v) => Math.round(v * 100) / 100;

export function calcularPeriodo(linhas, brutos) {
    const valores = {};
    const porOrdem = new Map(linhas.map((l) => [Number(l.ordem), l]));
    linhas.forEach((l) => {
        let valor = 0;
        if (l.tipo === "formula") {
            valor = (l.formula || []).reduce((soma, ref) => {
                const r = Number(ref.bloco_ordem);
                if (!(r < Number(l.ordem))) return soma;
                const v = valores[r] || 0;
                const origem = porOrdem.get(r);
                if (ref.operador === "-") return soma + (origem && origem.tipo === "formula" ? -v : -Math.abs(v));
                return soma + v;
            }, 0);
        } else {
            const v = Number(brutos[l.ordem]) || 0;
            valor = l.sinal === "-" ? -Math.abs(v) : v;
        }
        valores[l.ordem] = arred(valor);
    });
    return valores;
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
    return dre;
}

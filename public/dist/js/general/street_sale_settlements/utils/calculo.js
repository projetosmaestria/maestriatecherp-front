/*
 * Cálculo do acerto na tela, igual ao da API (services/vendas/acerto_ambulante/regras.js), só para mostrar os totais
 * enquanto o usuário digita; a API refaz tudo ao gravar.
 *   quantidade vendida = estoque − contagem; total = quantidade × preço − desconto;
 *   com produto vendido, os totais vêm dos produtos; sem, valem os digitados; saldo = líquido ± despesas.
 */

const r2 = (v) => Math.round((Number(v) || 0) * 100) / 100;
const r6 = (v) => Math.round((Number(v) || 0) * 1e6) / 1e6;

/** Número digitado ("1.234,56", "1234.56"); NaN quando inválido; vazio = `vazio`. */
export function numero(v, vazio = 0) {
    const s = String(v ?? "").trim();
    if (!s) return vazio;
    const n = Number(s.includes(",") ? s.replace(/\./g, "").replace(",", ".") : s);
    return Number.isFinite(n) ? n : NaN;
}

export function linha(p) {
    const quantidade = r6(p.estoque - p.contagem);
    return { ...p, quantidade, total: r2(quantidade * p.preco - p.desconto) };
}

/** produtos: [{ estoque, contagem, preco, desconto }]; despesas: [{ sinal, valor }]; manuais: { total_produtos, total_descontos }. */
export function calcular(produtos, despesas, manuais) {
    const linhas = produtos.map(linha);
    const comVenda = linhas.some((l) => l.total > 0);
    const totalProdutos = comVenda ? r2(linhas.reduce((s, l) => s + l.quantidade * l.preco, 0)) : r2(manuais.total_produtos);
    const totalDescontos = comVenda ? r2(linhas.reduce((s, l) => s + l.desconto, 0)) : r2(manuais.total_descontos);
    const outros = r2(despesas.reduce((s, d) => s + (d.sinal === "N" ? -1 : 1) * (Number(d.valor) || 0), 0));
    const liquido = r2(totalProdutos - totalDescontos);
    return { linhas, comVenda, totalProdutos, totalDescontos, liquido, outros, saldo: r2(liquido + outros) };
}

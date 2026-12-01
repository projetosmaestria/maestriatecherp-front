/*
 * Quantidades "Comprar" editadas na grid da Necessidade de compra: ficam no sessionStorage (por aba, junto com os
 * filtros), valem para as ações em lote e para a exportação, e "Limpar" ou "voltar ao sugerido" apagam.
 * Chave = código do produto; valor = quantidade na unidade de compra.
 */

const CHAVE = "necessidade_compra_editados";

function ler() {
    try { return JSON.parse(sessionStorage.getItem(CHAVE) || "{}") || {}; } catch (e) { return {}; }
}
function gravar(mapa) {
    try { sessionStorage.setItem(CHAVE, JSON.stringify(mapa)); } catch (e) { /* só não lembra ao voltar */ }
}

export const editados = () => ler();
export const editado = (produto) => Object.prototype.hasOwnProperty.call(ler(), String(produto));

/** Quantidade que vale para o produto: a editada ou a sugerida pela conta. */
export function quantidadeComprar(o) {
    const m = ler();
    return Object.prototype.hasOwnProperty.call(m, String(o.produto)) ? Number(m[String(o.produto)]) : Number(o.comprar) || 0;
}

/** Grava a quantidade digitada (igual à sugerida = apaga a edição). */
export function definir(produto, valor, sugerido) {
    const m = ler();
    const v = Math.max(Number(String(valor).replace(",", ".")) || 0, 0);
    if (Math.abs(v - (Number(sugerido) || 0)) < 1e-9) delete m[String(produto)];
    else m[String(produto)] = v;
    gravar(m);
}

export function voltar(produto) {
    const m = ler();
    delete m[String(produto)];
    gravar(m);
}

export function limpar() {
    gravar({});
}

export const quantos = () => Object.keys(ler()).length;

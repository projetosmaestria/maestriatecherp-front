/*
 * Quantidades "Montar" editadas na grid das Necessidades de montagem: ficam no sessionStorage (por aba, junto com os
 * filtros), valem para gerar ou completar o lote e para a exportação; "Limpar" ou "voltar ao sugerido" apagam.
 * Chave = "pedido:sequencia"; valor = quantidade na unidade base do produto.
 */

const CHAVE = "necessidade_montagem_montar";

function ler() {
    try { return JSON.parse(sessionStorage.getItem(CHAVE) || "{}") || {}; } catch (e) { return {}; }
}
function gravar(mapa) {
    try { sessionStorage.setItem(CHAVE, JSON.stringify(mapa)); } catch (e) { /* só não lembra ao voltar */ }
}

export const editados = () => ler();
export const editado = (chave) => Object.prototype.hasOwnProperty.call(ler(), String(chave));

/** Quantidade que vale para o item: a editada ou a sugerida pela conta. */
export function quantidadeMontar(o) {
    const m = ler();
    return Object.prototype.hasOwnProperty.call(m, String(o.chave)) ? Number(m[String(o.chave)]) : Number(o.montar) || 0;
}

/** Grava a quantidade digitada (igual à sugerida = apaga a edição). */
export function definir(chave, valor, sugerido) {
    const m = ler();
    const v = Math.max(Number(String(valor).replace(",", ".")) || 0, 0);
    if (Math.abs(v - (Number(sugerido) || 0)) < 1e-9) delete m[String(chave)];
    else m[String(chave)] = v;
    gravar(m);
}

export function voltar(chave) {
    const m = ler();
    delete m[String(chave)];
    gravar(m);
}

export const limpar = () => gravar({});
export const quantos = () => Object.keys(ler()).length;

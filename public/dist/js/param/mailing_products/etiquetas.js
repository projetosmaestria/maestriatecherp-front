import { abrirEtiquetasMala as abrirMala, LIMITE_MALA } from "../../helpers/etiquetas_mala.js";

/*
 * Impressão da mala direta de produtos: o modal comum das malas diretas (helpers/etiquetas_mala.js) com a origem
 * PRODUTO. Cada linha marcada vira uma etiqueta × cópias; preço, tabela e unidade são lidos de novo na API (a linha de
 * documento usa o item do documento) e o local sai do setor escolhido.
 * POST /etiquetas/gerar com a origem PRODUTO e a 023.01 (sem ela, 403 com o caminho).
 */

export const LIMITE = LIMITE_MALA;

/** registros: os marcados da grid; setor: setor do local; descricao: o que vai ser impresso. */
export function abrirEtiquetasProdutos({ registros, setor, descricao }) {
    return abrirMala({
        origem: "PRODUTO",
        titulo: "Etiquetas de produtos",
        nomes: { um: "produto", varios: "produtos", modelo: "produtos (mala direta)" },
        registros,
        corpoExtra: setor ? { setor } : {},
        descricao,
        ajudaLinhas: "Cópias, quantidade e dados adicionais saem de cada linha da lista; preço, promoção e tabela são conferidos de novo na hora de gerar.",
    });
}

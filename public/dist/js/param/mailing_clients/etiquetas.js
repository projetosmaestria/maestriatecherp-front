import { abrirEtiquetasMala as abrirMala, LIMITE_MALA } from "../../helpers/etiquetas_mala.js";

/*
 * Impressão da mala direta de clientes: o modal comum das malas diretas (helpers/etiquetas_mala.js) com a origem
 * CLIENTE e o endereço/tipo da lista. Cópias, quantidade e dados adicionais vêm de cada linha da grid.
 * POST /etiquetas/gerar com a origem CLIENTE e a 086.01 (sem ela, 403 com o caminho).
 */

export const LIMITE = LIMITE_MALA;

/** registros: os marcados da grid; malaDireta: { endereco, tipo } da listagem; descricao: o que vai ser impresso. */
export function abrirEtiquetasMala({ registros, malaDireta, descricao }) {
    return abrirMala({
        origem: "CLIENTE",
        titulo: "Etiquetas da mala direta",
        nomes: { um: "cliente", varios: "clientes", modelo: "clientes (mala direta)" },
        registros,
        corpoExtra: { mala_direta: malaDireta },
        descricao,
        ajudaLinhas: "Cópias, quantidade e dados adicionais saem de cada linha da lista (variáveis do cliente, do sócio e da mala direta).",
    });
}

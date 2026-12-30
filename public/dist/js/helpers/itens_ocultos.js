/*
 * Itens de empresas não liberadas ao usuário numa regra (transações, empresas, séries ou filiais): a API manda só a
 * quantidade (`ocultas`) e os mantém na regra ao gravar. Textos do formulário, da cópia e da prévia.
 */

const NOMES = {
    transacoes: ["transação de empresa não liberada", "transações de empresas não liberadas"],
    series: ["série de empresa não liberada", "séries de empresas não liberadas"],
    empresas: ["empresa não liberada", "empresas não liberadas"],
    filiais: ["filial não liberada", "filiais não liberadas"],
};

/** "2 transações de empresas não liberadas para você" */
export const textoItensOcultos = (n, lista) => `${n} ${NOMES[lista][n === 1 ? 0 : 1]} para você`;

/** Aviso junto da lista do formulário ("" sem ocultas). */
export const avisoItensOcultos = (n, lista) => (n ? `A regra também tem ${textoItensOcultos(n, lista)}. ${n === 1 ? "Ela continua" : "Elas continuam"} na regra ao salvar.` : "");

/** Complemento do aviso ao copiar uma regra: a cópia nasce sem as ocultas. `ocultas`: { transacoes: 2, series: 0 }. */
export function copiaSemItensOcultos(ocultas) {
    const partes = Object.entries(ocultas).filter(([, n]) => Number(n) > 0).map(([lista, n]) => textoItensOcultos(Number(n), lista));
    return partes.length ? ` Não entrou na cópia: ${partes.join("; ")}.` : "";
}

/** Linha da prévia, depois dos itens visíveis (HTML; "" sem ocultas). */
export const linhaItensOcultos = (n, lista, comItens = true) => (n ? `${comItens ? "<br>" : ""}<span class="text-muted">+ ${textoItensOcultos(n, lista)}</span>` : "");

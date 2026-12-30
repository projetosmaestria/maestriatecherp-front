/*
 * Transações de empresas não liberadas ao usuário numa regra de tributação de todas as empresas: a API manda só a
 * quantidade (transacoes.ocultas) e as mantém na regra ao gravar. Textos do formulário, da cópia e da prévia.
 */

/** "2 transações de empresas não liberadas para você" */
export const textoOcultas = (n) => `${n} ${n === 1 ? "transação de empresa não liberada" : "transações de empresas não liberadas"} para você`;

/** Aviso abaixo da lista de transações do formulário ("" sem ocultas). */
export const avisoOcultas = (n) => (n ? `A regra também tem ${textoOcultas(n)}. ${n === 1 ? "Ela continua" : "Elas continuam"} na regra ao salvar.` : "");

/** Complemento do aviso ao copiar uma regra: a cópia nasce sem as ocultas ("" sem ocultas). */
export const copiaSemOcultas = (n) => (n ? ` ${n === 1 ? "Não veio" : "Não vieram"} ${textoOcultas(n)}.` : "");

/** Linha da prévia, depois dos itens visíveis (HTML; "" sem ocultas). */
export const linhaOcultas = (n, comItens) => (n ? `${comItens ? "<br>" : ""}<span class="text-muted">+ ${n} de empresa${n === 1 ? "" : "s"} não liberada${n === 1 ? "" : "s"} para você</span>` : "");

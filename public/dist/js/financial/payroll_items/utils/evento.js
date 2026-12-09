/*
 * Desenhos compartilhados pela grid e pelo formulário do cadastro de vencimentos/descontos.
 * No desktop (VencDesc.pas) os descontos aparecem em vermelho na grid; aqui o tipo vira um selo com cor e texto.
 */
export const TIPOS = { V: "Vencimento", D: "Desconto" };

export function escapar(texto) {
    return String(texto ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

/** Selo do tipo (vencimento soma, desconto subtrai). */
export function seloTipo(tipo) {
    return tipo === "D"
        ? '<span class="badge badge-danger"><i class="fas fa-minus mr-1" aria-hidden="true"></i>Desconto</span>'
        : '<span class="badge badge-success"><i class="fas fa-plus mr-1" aria-hidden="true"></i>Vencimento</span>';
}

/** Texto dos outros eventos ligados ao mesmo código no mesmo sistema. */
export function textoConflito(outros) {
    const lista = (outros || []).map((o) => `${o.codigo} - ${o.descricao}`).join(", ");
    return lista ? `Este código também está ligado a: ${lista}. Na importação da planilha, o valor vai para o primeiro evento encontrado.` : "";
}

/** Ícone de alerta com o texto do conflito (vazio se não houver). */
export function alertaConflito(outros) {
    const texto = textoConflito(outros);
    return texto
        ? ` <i class="fas fa-exclamation-triangle text-warning" title="${escapar(texto)}" aria-label="${escapar(texto)}" role="img"></i>`
        : "";
}

/*
 * Situação do lançamento de cartão na grid (cores da grid do desktop: crédito a receber, hoje, vencido sem conciliar,
 * conciliado e antecipado). A situação vem pronta da API (rec.situacao).
 */

export const SITUACOES = {
    a_receber: { texto: "A receber", cor: "primary" },
    hoje: { texto: "Crédito hoje", cor: "warning" },
    vencido: { texto: "Crédito vencido", cor: "danger" },
    conciliado: { texto: "Conciliado", cor: "success" },
    antecipado: { texto: "Antecipado", cor: "info" },
};

export function seloSituacao(r) {
    const s = SITUACOES[r.situacao] || { texto: r.situacao, cor: "secondary" };
    return `<span class="badge badge-${s.cor}">${s.texto}</span>`;
}

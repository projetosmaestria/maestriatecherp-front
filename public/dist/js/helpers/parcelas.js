/**
 * Datas das parcelas mensais (mesma regra da API, services/imobiliaria/locacao_extra.js): a 1ª na data informada
 * ("AAAA-MM-DD"); as seguintes nos meses seguintes, no dia escolhido ou, nos meses mais curtos, no último dia do mês.
 */
export function datasDasParcelas(primeira, quantidade, dia) {
    const [ano, mes] = primeira.split("-").map(Number);
    const datas = [primeira];
    for (let i = 1; i < quantidade; i++) {
        const alvo = new Date(Date.UTC(ano, mes - 1 + i, 1));
        const ultimo = new Date(Date.UTC(alvo.getUTCFullYear(), alvo.getUTCMonth() + 1, 0)).getUTCDate();
        alvo.setUTCDate(Math.min(dia, ultimo));
        datas.push(alvo.toISOString().slice(0, 10));
    }
    return datas;
}

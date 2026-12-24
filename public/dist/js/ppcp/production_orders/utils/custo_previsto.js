import { escapar } from "../../../helpers/acoes_registro.js";

/*
 * Custo previsto do produto acabado na janela "Encerrar ordem", pela mesma conta que a API grava no encerramento
 * (custoUnitarioAcabado em api/controllers/ppcp/ordens_producao_encerramento.js, docs/ppcp_op/custo_encerramento.md):
 *   consumido = soma(custo do componente no empenho × (utilizado + perdido))
 *   unitário  = consumido ÷ quantidade que entra no estoque pela ordem (esta entrada + os encerramentos parciais)
 */

const moeda = (v, casas = 2) => Number(v || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: 2, maximumFractionDigits: casas });

/** componentes: [{ custo, quantidade }], quantidade = utilizado + perdido; previsto: o custo_previsto da API. */
export function calcularCustoPrevisto(componentes, previsto) {
    const base = Number(previsto && previsto.quantidade) || 0;
    const usados = componentes.filter((c) => Number(c.quantidade) > 0);
    const consumido = usados.reduce((s, c) => s + (Number(c.custo) || 0) * Number(c.quantidade), 0);
    return {
        consumido,
        quantidade: base,
        unitario: base > 0 ? consumido / base : null,
        semCusto: usados.filter((c) => !(Number(c.custo) > 0)).length,
    };
}

export function htmlCustoPrevisto(c, unidade) {
    const aviso = c.semCusto
        ? `<div class="alert alert-warning py-1 px-2 small my-1">${c.semCusto === 1 ? "1 componente está" : `${c.semCusto} componentes estão`} sem custo na ordem: o custo do produto acabado fica menor que o real.</div>`
        : "";
    return `
        <div class="pd-linha"><span>Custo dos componentes</span><span class="grid-numero" id="enc_custo_total">${moeda(c.consumido)}</span></div>
        <div class="pd-linha"><span>Custo unitário previsto do produto acabado</span><span><strong class="grid-numero" id="enc_custo_unitario">${c.unitario === null ? "—" : moeda(c.unitario, c.unitario < 1 ? 5 : 2)}</strong>${c.unitario === null ? "" : ` <small class="text-muted">(dividido por ${c.quantidade.toLocaleString("pt-BR", { maximumFractionDigits: 7 })} ${escapar(unidade || "")})</small>`}</span></div>
        ${aviso}`;
}

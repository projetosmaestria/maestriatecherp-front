import { estado, arred } from "./util.js";

/*
 * Situação dos itens da nota de saída manual (submenu "Situação" da grade do desktop, NF.pas): Aprovado, Cortesia, Garantia ou
 * Repasse direto, no produto e no serviço. O efeito de cada uma vem da transação (Cadastros > Transações): se o item é
 * cobrado, se o produto sai do estoque e se gera comissão. A API aplica a mesma regra ao gravar.
 *
 * O item que a transação não cobra fica com unitário e desconto zerados e só para leitura; o preço que ele tinha fica guardado
 * em i.guardado e volta quando o item é aprovado de novo ou quando a transação escolhida passa a cobrar.
 */

export const SITUACOES = { A: "Aprovado", C: "Cortesia", G: "Garantia", D: "Repasse direto" };

/** O que a transação faz com a situação no produto (P) ou no serviço (S): { cobra, estoque, comissao }. */
export function regraSituacao(situacao, tipo) {
    const regras = estado.transacao && estado.transacao.situacoes && estado.transacao.situacoes[tipo === "S" ? "servicos" : "produtos"];
    return (regras && regras[situacao]) || { cobra: true, estoque: tipo !== "S", comissao: true };
}

export const cobra = (i, tipo) => regraSituacao(i.situacao || "A", tipo).cobra;
/** O produto sai do estoque nesta situação? (só nesse caso os lotes são pedidos) */
export const tiraEstoque = (i) => regraSituacao(i.situacao || "A", "P").estoque;

/** Põe o item no valor da situação dele com a transação atual: zera e guarda o preço, ou devolve o guardado. */
export function ajustarValores(i, tipo) {
    if (!cobra(i, tipo)) {
        if (!i.guardado) {
            const bruto = i.quantidade * i.valor_unitario;
            i.guardado = { valor_unitario: i.valor_unitario, desconto: bruto > 0 ? (i.desconto || 0) / bruto : 0 };
        }
        i.valor_unitario = 0;
        i.desconto = 0;
    } else if (i.guardado) {
        i.valor_unitario = i.guardado.valor_unitario;
        i.desconto = arred(i.quantidade * i.valor_unitario * i.guardado.desconto);
        delete i.guardado;
    }
}

export function definirSituacao(i, tipo, situacao) {
    i.situacao = situacao;
    ajustarValores(i, tipo);
}

/** Trocou a transação: as regras de cada situação podem ser outras. */
export function reaplicarSituacoes() {
    estado.produtos.forEach((i) => ajustarValores(i, "P"));
    estado.servicos.forEach((i) => ajustarValores(i, "S"));
}

function efeito(situacao, tipo) {
    if (situacao === "A") return "item normal da nota";
    const r = regraSituacao(situacao, tipo);
    return [r.cobra ? "cobrado na nota" : "sai com valor zero", ...(tipo === "S" ? [] : [r.estoque ? "sai do estoque" : "não mexe no estoque"]), r.comissao ? "gera comissão" : "sem comissão"].join(", ");
}

export function seloSituacao(i, tipo) {
    if (!i.situacao || i.situacao === "A") return "";
    return `<span class="badge badge-warning" title="${efeito(i.situacao, tipo)}">${SITUACOES[i.situacao]}</span>`;
}

/** Opções da janela, cada uma com o efeito que tem na transação escolhida. */
export function corpoSituacao(atual, tipo) {
    return `<div class="mb-2">${Object.entries(SITUACOES).map(([k, nome]) => `
        <div class="custom-control custom-radio mb-2"><input type="radio" class="custom-control-input" name="ns_sit" id="ns_sit_${k}" value="${k}" ${k === (atual || "A") ? "checked" : ""}>
        <label class="custom-control-label" for="ns_sit_${k}">${nome} <span class="text-muted">(${efeito(k, tipo)})</span></label></div>`).join("")}</div>
        <div class="ajuda">O efeito de cada situação vem da transação da nota (Cadastros &gt; Transações).</div>`;
}
export const situacaoEscolhida = ($m) => $m.find("[name=ns_sit]:checked").val() || "A";

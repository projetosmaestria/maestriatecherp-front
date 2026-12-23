import { codigoNome } from "./buscas.js";

/*
 * Cartão "Link de pagamento" do Tipo de Pag./Receb. (MaestriaTech Pagamentos): marcação em
 * app/Views/financial/receipt_type/link_pagamento.php. Só aparece com a integração ligada (GET /xkey_pagamentos/ativa); oculto,
 * nada é enviado e a API mantém o que está gravado. Desligar o link mantém as formas e as contas.
 */

const FORMAS = ["pix", "boleto", "debito", "credito"];
const marcado = (id) => $(`#lk_${id}`).is(":checked");
const usaCartao = () => marcado("debito") || marcado("credito");
const usaPix = () => marcado("pix") || marcado("boleto");
const visivel = () => $("#card_link_pagamento").length > 0 && !$("#card_link_pagamento").prop("hidden");

function mostrar() {
    $("#lk_campos").toggleClass("d-none", !marcado("ativo"));
    $("#lk_grupo_parcelas").toggleClass("d-none", !marcado("credito"));
    $("#lk_grupo_conta_cartao").toggleClass("d-none", !usaCartao());
    $("#lk_grupo_conta_pix").toggleClass("d-none", !usaPix());
}

export function preencherLink(l) {
    const d = l || {};
    $("#lk_ativo").prop("checked", d.ativo === "S");
    FORMAS.forEach((f) => $(`#lk_${f}`).prop("checked", d[f] === "S"));
    $("#lk_validade").val(d.validade || 1);
    $("#lk_unidade").val(d.unidade === "MINUTO" ? "MINUTO" : "DIA");
    $("#lk_parcelas").val(d.parcelas || 1);
    [["conta_link_cartao", d.conta_cartao, d.nome_conta_cartao], ["conta_link_pix", d.conta_pix, d.nome_conta_pix]].forEach(([id, codigo, nome]) => {
        $(`#${id}`).val(codigo || "");
        $(`#${id}-texto`).text(codigoNome(codigo, nome));
    });
    mostrar();
}

/** Valor para o corpo da gravação; undefined com o cartão oculto. */
export function valorLink() {
    if (!visivel()) return undefined;
    const d = { ativo: marcado("ativo") ? "S" : "N", validade: $("#lk_validade").val(), unidade: $("#lk_unidade").val(), parcelas: $("#lk_parcelas").val(), conta_cartao: $("#conta_link_cartao").val(), conta_pix: $("#conta_link_pix").val() };
    FORMAS.forEach((f) => { d[f] = marcado(f) ? "S" : "N"; });
    return d;
}

/** Campos pendentes: [{ campo, texto }]. */
export function pendentesLink() {
    const d = valorLink();
    if (!d || d.ativo !== "S") return [];
    const falta = [];
    const exigir = (ok, campo, texto) => { if (!ok) falta.push({ campo, texto: `Link de pagamento: ${texto}` }); };
    const inteiro = (v, max) => /^\d+$/.test(String(v)) && Number(v) >= 1 && Number(v) <= max;
    exigir(usaCartao() || usaPix(), "#lk_pix", "ao menos uma forma de pagamento");
    exigir(inteiro(d.validade, 9999), "#lk_validade", "validade (número inteiro a partir de 1)");
    if (d.credito === "S") exigir(inteiro(d.parcelas, 99), "#lk_parcelas", "parcelas no crédito (de 1 a 99)");
    if (usaCartao()) exigir(d.conta_cartao, "#conta_link_cartao-texto", "conta que recebe o cartão");
    if (usaPix()) exigir(d.conta_pix, "#conta_link_pix-texto", "conta que recebe o PIX e o boleto");
    return falta;
}

export async function iniciarLink() {
    $("#lk_ativo, .lk-forma").on("change", mostrar);
    const ativa = await fetch(api_url + "/xkey_pagamentos/ativa", { headers }).then((r) => (r.ok ? r.json() : null)).then((d) => !!(d && d.ativa)).catch(() => false);
    $("#card_link_pagamento").prop("hidden", !ativa);
}

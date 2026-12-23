import { codigoNome } from "./buscas.js";

/*
 * Cartão "BB Pay" do Tipo de Pag./Receb.: marcação em app/Views/financial/receipt_type/bbpay.php. Só aparece com a integração
 * ligada (GET /bbpay/ativa); oculto, nada é enviado e a API mantém o que está gravado. Desligar mantém os demais campos.
 */

const marcado = (id) => $(`#bb_${id}`).is(":checked");
const visivel = () => $("#card_bbpay").length > 0 && !$("#card_bbpay").prop("hidden");
const mostrar = () => $("#bb_campos").toggleClass("d-none", !marcado("ativo"));

export function preencherBbpay(l) {
    const d = l || {};
    ["ativo", "pix", "boleto"].forEach((id) => $(`#bb_${id}`).prop("checked", d[id] === "S"));
    $("#bb_convenio").val(d.convenio || "");
    $("#bb_validade").val(d.validade || 1);
    $("#bb_unidade").val(d.unidade === "MINUTO" ? "MINUTO" : "DIA");
    $("#conta_bbpay").val(d.conta || "");
    $("#conta_bbpay-texto").text(codigoNome(d.conta, d.nome_conta));
    mostrar();
}

/** Valor para o corpo da gravação; undefined com o cartão oculto. */
export function valorBbpay() {
    if (!visivel()) return undefined;
    const sn = (id) => (marcado(id) ? "S" : "N");
    return { ativo: sn("ativo"), pix: sn("pix"), boleto: sn("boleto"), convenio: $("#bb_convenio").val().trim(), validade: $("#bb_validade").val(), unidade: $("#bb_unidade").val(), conta: $("#conta_bbpay").val() };
}

/** Campos pendentes: [{ campo, texto }]. */
export function pendentesBbpay() {
    const d = valorBbpay();
    if (!d || d.ativo !== "S") return [];
    const falta = [];
    const exigir = (ok, campo, texto) => { if (!ok) falta.push({ campo, texto: `BB Pay: ${texto}` }); };
    exigir(d.pix === "S" || d.boleto === "S", "#bb_pix", "ao menos uma forma de pagamento");
    exigir(/^\d+$/.test(d.convenio) && Number(d.convenio) > 0, "#bb_convenio", "número do convênio (só números)");
    exigir(/^\d+$/.test(d.validade) && Number(d.validade) >= 1 && Number(d.validade) <= 9999, "#bb_validade", "validade (número inteiro a partir de 1)");
    exigir(d.conta, "#conta_bbpay-texto", "conta que recebe o pagamento");
    return falta;
}

export async function iniciarBbpay() {
    $("#bb_ativo").on("change", mostrar);
    const ativa = await fetch(api_url + "/bbpay/ativa", { headers }).then((r) => (r.ok ? r.json() : null)).then((d) => !!(d && d.ativa)).catch(() => false);
    $("#card_bbpay").prop("hidden", !ativa);
}

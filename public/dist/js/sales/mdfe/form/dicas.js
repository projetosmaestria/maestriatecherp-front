/*
 * Dicas do cadastro de MDF-e sobre o que a SEFAZ exige no transporte para terceiros: CIOT (NT 2026.001) e, com um só
 * documento, NCM do produto e pagamento do frete (NT 2025.001). É só orientação, sem travar a gravação: a regra e a
 * mensagem definitiva são da API, ao gravar (422) e antes de transmitir. A seção do pagamento abre sozinha quando ele passa a
 * ser obrigatório e ainda não foi informado.
 */

/**
 * Textos das dicas para o que está na tela; `secao` é a seção recolhida que a dica abre. `pagamentos`: quantos foram
 * informados no MDF-e, ou null quando o cadastro não tem a seção.
 */
function dicas({ emitente, modal, veiculoProprio, documentos, ciots, ncm, pagamentos }) {
    const itens = [];
    if (modal && modal !== "1") {
        itens.push({ texto: "Só o transporte rodoviário pode ser transmitido pelo Maestria ERP." });
        return itens;
    }
    // Carga própria em veículo próprio não exige nada disso: o tipo de transportador só vai no XML com veículo de terceiro
    const paraTerceiros = emitente === "1" || emitente === "3" || (emitente === "2" && !veiculoProprio);
    if (!paraTerceiros) return itens;
    if (!ciots) itens.push({ texto: "Transporte para terceiros: a SEFAZ exige o CIOT.", secao: "#secao_ciot", link: "Informar o CIOT" });
    if (documentos === 1) {
        if (!ncm) itens.push({ texto: "Com um só documento, a SEFAZ exige o NCM do produto predominante (cartão Carga)." });
        const doCte = "a conta do tipo de recebimento do CT-e ou a Conta padrão PIX da empresa";
        if (pagamentos === null) itens.push({ texto: `Com um só documento, a SEFAZ exige os dados de pagamento do frete: confira ${doCte}.` });
        else if (!pagamentos) {
            itens.push({ texto: `Com um só documento, a SEFAZ exige os dados de pagamento do frete. Informe aqui ou, se valer o das parcelas do CT-e, confira ${doCte}.`, secao: "#secao_pagamento", link: "Informar o pagamento", abrir: true });
        }
    } else if (documentos > 1 && !pagamentos) {
        itens.push({ texto: "Se o transportador for autônomo (TAC) ou equiparado na ANTT, a SEFAZ pode exigir também os dados de pagamento do frete." });
    }
    return itens;
}

let pagamentoExigido = false;

export function mostrarDicas(dados) {
    const itens = dicas(dados);
    // Só na passagem para obrigatório: quem fechar a seção não a vê abrir de novo a cada campo
    const exigido = itens.some((d) => d.abrir);
    if (exigido && !pagamentoExigido) $("#secao_pagamento").collapse("show");
    pagamentoExigido = exigido;
    $("#dicas_sefaz").toggleClass("d-none", !itens.length).html(itens.length
        ? `<div class="font-weight-bold"><i class="fas fa-lightbulb mr-1"></i>Confira antes de transmitir</div><ul class="mb-0 pl-3">${itens.map((d) => `<li>${d.texto}${d.secao ? ` <a href="${d.secao}" data-abrir-secao="${d.secao}">${d.link}</a>` : ""}</li>`).join("")}</ul>` : "");
}

$(document).on("click", "[data-abrir-secao]", function (e) {
    e.preventDefault();
    const $secao = $($(this).attr("data-abrir-secao"));
    $secao.collapse("show");
    $secao.closest(".card")[0].scrollIntoView({ behavior: "smooth", block: "center" });
});

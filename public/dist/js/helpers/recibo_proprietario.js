import { avisarErroApi } from "./api/requisicao.js";
import { escapar } from "./acoes_registro.js";

/*
 * Peças comuns do recibo do proprietário (Imobiliária), usadas pelas Ordens de faturamento de repasse
 * (realty/transfer_orders/utils/relatorios.js), pela Consulta recibos do proprietário (realty/owner_receipts) e pelo
 * Relatório recibo do proprietário (realty/owner_receipt_report, página única, com os campos embutidos nos cards):
 *
 *   formularioRecibo({ dataFaturamento, referencia, modelos, comProprietario, comTipoPessoa, comFaturamento, comEnvio, aviso })
 *                                  HTML do formulário do modal (data do pagamento obrigatória, como o desktop)
 *   camposRecibo({ ..., comRestaurar }) só os campos do recibo (data do pagamento, tipo de pessoa, proprietário,
 *                                  faturamento e referência), para embutir numa página; comRestaurar põe o botão
 *                                  "Restaurar texto padrão" na referência (ligarReferencia)
 *   camposEmail({ modelos })       só os campos do e-mail (modelo e mensagem), para embutir numa página
 *   ligarReferencia($raiz)         liga o "Restaurar texto padrão" (volta ao texto de data-padrao do campo)
 *   definirReferenciaPadrao(texto) troca o texto padrão (outra ordem) e o valor do campo
 *   lerRecibo()                    { data_pagamento, tipo_pessoa, proprietario, data_faturamento, referencia, modelo, mensagem }
 *   validarRecibo()                confere a data do pagamento (mensagem no campo e foco); true se pode seguir
 *   confirmarEnvio(alvo)           pergunta antes de enviar e lista quem fica de fora por não ter e-mail válido
 *                                  (alvo: [{ codigo, nome, email_valido }]); true se o usuário confirmou
 *   postarEnvio(url, corpo, $botao) POST no front (que monta os PDFs e chama a API a cada recibo) e mostra o resultado
 * Os campos usam os ids rc_* (um recibo aberto por vez).
 */

export const TIPOS_PESSOA = [["0", "Todos"], ["1", "Jurídica"], ["2", "Física"]];
const lista = (v) => (Array.isArray(v) ? v : []);
const qtd = (n) => Number(n || 0).toLocaleString("pt-BR");

/** Campos do recibo (ids rc_*), sem o aviso e sem o e-mail. */
export function camposRecibo({
    dataFaturamento = "", referencia = "", comProprietario = false, comTipoPessoa = false, comFaturamento = true, comRestaurar = false,
} = {}) {
    const campoReferencia = comRestaurar
        ? `<div class="input-group">
                <input type="text" id="rc_referencia" class="form-control" maxlength="200" value="${escapar(referencia || "")}" data-padrao="${escapar(referencia || "")}">
                <div class="input-group-append">
                    <button type="button" class="btn btn-outline-secondary" id="rc_restaurar_referencia" title="Volta ao texto padrão da ordem" disabled><i class="fas fa-undo mr-1" aria-hidden="true"></i><span class="d-none d-sm-inline">Restaurar texto padrão</span><span class="d-sm-none">Restaurar</span></button>
                </div>
            </div>
            <div class="ajuda">Texto impresso no recibo ("Este recibo refere-se a…"). A alteração fica registrada no log quando a ordem está faturada.</div>`
        : `<input type="text" id="rc_referencia" class="form-control" maxlength="200" value="${escapar(referencia || "")}">
            <div class="ajuda">Texto impresso no recibo.</div>`;
    const campoFaturamento = comFaturamento ? `
        <div class="form-group col-12 col-md-6">
            <label for="rc_data_faturamento">Data de faturamento</label>
            <input type="date" id="rc_data_faturamento" class="form-control" value="${escapar(String(dataFaturamento || "").slice(0, 10))}">
        </div>
        <div class="form-group col-12${comRestaurar ? "" : " col-md-6"}">
            <label for="rc_referencia">Referência</label>
            ${campoReferencia}
        </div>` : "";
    return `
        <div class="form-row">
            <div class="form-group col-12 col-md-6">
                <label for="rc_data_pagamento" class="obrigatorio">Data do pagamento</label>
                <input type="date" id="rc_data_pagamento" class="form-control">
            </div>
            ${comTipoPessoa ? `<div class="form-group col-12 col-md-6">
                <label for="rc_tipo_pessoa">Tipo de pessoa</label>
                <select id="rc_tipo_pessoa" class="form-control" data-segmentos>${TIPOS_PESSOA.map(([v, t]) => `<option value="${v}">${t}</option>`).join("")}</select>
            </div>` : ""}
            ${comProprietario ? `<div class="form-group col-12">
                <label for="rc_proprietario">Proprietário</label>
                <select id="rc_proprietario" class="form-control"></select>
                <div class="ajuda" id="rc_resumo"></div>
            </div>` : ""}
            ${campoFaturamento}
        </div>
        <div class="campo-alerta d-none mb-2" id="rc_alerta"></div>`;
}

/** Campos do e-mail (modelo e mensagem). */
export function camposEmail({ modelos = [] } = {}) {
    return `
                <div class="form-row mt-2">
                    <div class="form-group col-12">
                        <label for="rc_modelo">Modelo de e-mail</label>
                        <select id="rc_modelo" class="form-control"><option value="">Sem modelo (texto padrão)</option>${lista(modelos).map((x) => `<option value="${escapar(x.id ?? x.codigo)}">${escapar(x.descricao || x.nome || x.id)}</option>`).join("")}</select>
                    </div>
                    <div class="form-group col-12 mb-0">
                        <label for="rc_mensagem">Mensagem</label>
                        <textarea id="rc_mensagem" class="form-control" rows="3" placeholder="Opcional: acrescentada ao texto do modelo"></textarea>
                        <div class="ajuda">Um e-mail para cada proprietário, com o recibo dele em PDF, pelo servidor de e-mail do financeiro da empresa da ordem.</div>
                    </div>
                </div>`;
}

export function formularioRecibo({
    dataFaturamento = "", referencia = "", modelos = [], comProprietario = false, comTipoPessoa = false, comFaturamento = true, comEnvio = true, aviso = "",
} = {}) {
    return `
        ${aviso ? `<div class="alert alert-light border small">${aviso}</div>` : ""}
        ${camposRecibo({ dataFaturamento, referencia, comProprietario, comTipoPessoa, comFaturamento })}
        ${comEnvio ? `<div>
            <details class="border rounded p-2">
                <summary class="font-weight-bold">Envio por e-mail</summary>
                ${camposEmail({ modelos })}
            </details>
        </div>` : ""}`;
}

/** "Restaurar texto padrão" da referência: habilitado só quando o texto difere do padrão da ordem. */
export function ligarReferencia($raiz) {
    const atualizar = () => {
        const $c = $("#rc_referencia");
        $("#rc_restaurar_referencia").prop("disabled", String($c.val() || "").trim() === String($c.attr("data-padrao") || "").trim());
    };
    $raiz.on("input change", "#rc_referencia", atualizar);
    $raiz.on("click", "#rc_restaurar_referencia", () => {
        $("#rc_referencia").val($("#rc_referencia").attr("data-padrao") || "").trigger("change").trigger("focus");
    });
    atualizar();
}

/** Texto padrão da referência (ao trocar de ordem): grava no campo e no data-padrao. */
export function definirReferenciaPadrao(texto) {
    $("#rc_referencia").attr("data-padrao", texto || "").val(texto || "").trigger("change");
}

export const lerRecibo = () => ({
    data_pagamento: $("#rc_data_pagamento").val() || "",
    tipo_pessoa: $("#rc_tipo_pessoa").length ? $("#rc_tipo_pessoa").val() || "0" : "0",
    proprietario: $("#rc_proprietario").length ? $("#rc_proprietario").val() || "" : "",
    data_faturamento: $("#rc_data_faturamento").val() || "",
    referencia: String($("#rc_referencia").val() || "").trim(),
    modelo: Number($("#rc_modelo").val()) || 0,
    mensagem: String($("#rc_mensagem").val() || ""),
});

export function validarRecibo() {
    $("#rc_data_pagamento").toggleClass("is-invalid", !$("#rc_data_pagamento").val());
    if ($("#rc_data_pagamento").val()) { $("#rc_alerta").addClass("d-none"); return true; }
    $("#rc_alerta").removeClass("d-none").text("Informe a data do pagamento.");
    $("#rc_data_pagamento").trigger("focus");
    return false;
}

/** Liga a revalidação da data do pagamento ao digitar (dentro do modal $m). */
export function ligarValidacaoRecibo($m) {
    $m.on("input change", "#rc_data_pagamento", () => { if ($("#rc_data_pagamento").val()) validarRecibo(); });
}

export async function confirmarEnvio(alvo) {
    const semEmail = alvo.filter((x) => !x.email_valido);
    const ok = await Swal.fire({
        icon: "question",
        title: `Enviar o recibo por e-mail para ${alvo.length === 1 ? "1 proprietário" : `${qtd(alvo.length)} proprietários`}?`,
        html: semEmail.length
            ? `<p class="text-left mb-1">${semEmail.length === alvo.length ? "Nenhum deles" : `${qtd(semEmail.length)} deles não`} tem e-mail válido no cadastro e ${semEmail.length === 1 ? "fica" : "ficam"} de fora:</p>
               <ul class="text-left small mb-0" style="max-height:160px;overflow:auto">${semEmail.map((x) => `<li>${escapar(`${x.codigo} - ${x.nome || ""}`)}</li>`).join("")}</ul>`
            : "",
        showCancelButton: true, confirmButtonText: "Enviar", cancelButtonText: "Voltar",
    });
    return !!ok.isConfirmed;
}

/** POST de envio (rota do front) e o resultado em Swal: enviados, não enviados com o motivo e, sem envio real, as mensagens montadas. */
export async function postarEnvio(url, corpo, $botao) {
    const htmlBotao = $botao && $botao.html();
    if ($botao) $botao.prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1" aria-hidden="true"></span>Enviando…');
    let status = 0;
    let dados = null;
    try {
        const resposta = await fetch(url, {
            method: "POST",
            headers: { "Content-Type": "application/json", "X-Requested-With": "XMLHttpRequest" },
            body: JSON.stringify(corpo),
        });
        status = resposta.status;
        dados = await resposta.json().catch(() => null);
    } catch (e) {
        console.error(e);
    } finally {
        if ($botao) $botao.prop("disabled", false).html(htmlBotao);
    }
    if (status !== 200 || !dados) {
        avisarErroApi({ ok: false, status, dados, mensagem: (dados && dados.message) || "" }, "Não foi possível enviar o recibo");
        return null;
    }
    const falhas = lista(dados.falhas);
    const enviados = Number(dados.enviados) || 0;
    const montados = lista(dados.resultados).filter((r) => !r.enviado && r.mensagem);
    await Swal.fire({
        icon: falhas.length ? (enviados || montados.length ? "warning" : "error") : "success",
        title: enviados ? `Recibo enviado (${qtd(enviados)})` : (montados.length ? "Mensagens montadas" : "Nenhum e-mail enviado"),
        html: `<div class="text-left">${escapar(dados.message || "")}
            ${montados.length ? `<ul class="small mt-2 mb-0" style="max-height:200px;overflow:auto">${montados.map((r) => `<li><b>${escapar(r.nome || "")}</b>: para ${escapar(r.mensagem.para || "")} · ${escapar(r.mensagem.assunto || "")}${r.mensagem.anexo ? ` · anexo ${escapar(r.mensagem.anexo.nome || "")}` : ""}</li>`).join("")}</ul>` : ""}
            ${falhas.length ? `<p class="mt-2 mb-1"><b>Não enviados</b></p><ul class="small mb-0" style="max-height:200px;overflow:auto">${falhas.map((f) => `<li><b>${escapar(`${f.proprietario} - ${f.nome || ""}`)}</b>: ${escapar(f.motivo || "")}</li>`).join("")}</ul>` : ""}
        </div>`,
    });
    return dados;
}

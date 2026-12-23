import { avisarErroApi } from "../../../helpers/api/requisicao.js";
import { escapar, base, janela, consultar, falhou } from "../../../helpers/acoes_registro.js";

/*
 * "Enviar por e-mail" do orçamento/pedido de compra ao fornecedor (Mais ações da listagem, da prévia e do registro), como
 * o "Enviar por e-mail" da consulta do SAX desktop. O destinatário, a mensagem e a conta vêm da API
 * (GET /orcamentos_compra/:id/email); o PDF é o mesmo da impressão, gerado no servidor do Maestria ERP
 * (POST purchase/purchase_quotes/email/:id), e os anexos marcados do registro vão junto.
 */

const mb = (b) => (b >= 1048576 ? `${(b / 1048576).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);

async function enviar(codigo, corpo) {
    try {
        const resposta = await fetch(`${base()}/purchase/purchase_quotes/email/${encodeURIComponent(codigo)}`, {
            method: "POST", headers: { "Content-Type": "application/json", "X-Requested-With": "XMLHttpRequest" }, body: JSON.stringify(corpo),
        });
        const dados = await resposta.json().catch(() => ({}));
        return { ok: resposta.ok, status: resposta.status, dados, mensagem: dados.message || "" };
    } catch (e) {
        return { ok: false, status: 0, dados: null, mensagem: "Não foi possível falar com o servidor. Confira nas observações se o e-mail saiu antes de enviar de novo." };
    }
}

/** Janela de envio. aoEnviar() é chamado depois que o e-mail sai (recarrega a grade ou a prévia). */
export async function enviarPorEmail(o, { titulo, url, aoEnviar = () => {} }) {
    const $m = janela("Enviar por e-mail", titulo, "modal-lg");
    let d;
    try { d = await consultar(url); } catch (r) { return falhou($m, r); }
    const pedido = d.tipo === "pedido";
    const avisos = [...(d.sem_conta ? [d.sem_conta] : []), ...d.avisos];
    $m.find(".modal-body").html(`
        ${avisos.length ? `<div class="alert alert-warning">${avisos.map(escapar).join("<br>")}</div>` : ""}
        <form id="form_email_compra" novalidate>
            <div class="form-group">
                <label class="obrigatorio" for="email_compra_para">Para${d.fornecedor ? ` (${escapar(d.fornecedor)})` : ""}</label>
                <input type="text" id="email_compra_para" class="form-control" value="${escapar(d.para)}" placeholder="email@fornecedor.com.br" autocomplete="off">
                <small class="ajuda">${d.compra_automatica ? "E-mail de compra automática do cadastro do fornecedor. " : ""}Mais de um e-mail: separe por vírgula (até 5).</small>
            </div>
            <div class="form-group">
                <label for="email_compra_cc">Cópia</label>
                <input type="text" id="email_compra_cc" class="form-control" value="${escapar(d.cc)}" autocomplete="off">
            </div>
            <div class="form-group"><span class="d-block font-weight-bold mb-1">Assunto</span><span id="email_compra_assunto">${escapar(d.assunto)}</span></div>
            <div class="form-group">
                <label class="obrigatorio" for="email_compra_mensagem">Mensagem</label>
                <textarea id="email_compra_mensagem" class="form-control" rows="9" maxlength="3000">${escapar(d.mensagem)}</textarea>
            </div>
            <fieldset class="form-group mb-2">
                <legend class="h6">Arquivos do e-mail</legend>
                <div class="mb-2"><i class="fas fa-file-pdf text-danger mr-1" aria-hidden="true"></i>PDF do ${pedido ? "pedido" : "orçamento"}:
                    <div class="custom-control custom-radio custom-control-inline ml-2"><input type="radio" id="email_compra_com" name="email_compra_precos" value="1" class="custom-control-input" checked><label class="custom-control-label" for="email_compra_com">Com preços</label></div>
                    <div class="custom-control custom-radio custom-control-inline"><input type="radio" id="email_compra_sem" name="email_compra_precos" value="0" class="custom-control-input"><label class="custom-control-label" for="email_compra_sem">Sem preços</label></div>
                </div>
                ${d.anexos.map((a) => `<div class="custom-control custom-checkbox mb-1"><input type="checkbox" class="custom-control-input" id="email_compra_anexo_${a.id}" data-email-anexo="${a.id}" data-tamanho="${a.tamanho}">
                    <label class="custom-control-label" for="email_compra_anexo_${a.id}">${escapar(a.nome_arquivo)} <small class="text-muted">${mb(a.tamanho)}</small></label></div>`).join("")
                    || '<small class="ajuda">Para mandar outros arquivos, inclua-os antes em Mais ações &gt; Anexos.</small>'}
            </fieldset>
            ${d.conta ? `<p class="ajuda small mb-3">Sai pela ${escapar(d.conta.rotulo)} (${escapar(d.conta.remetente)}). ${d.responder_para ? `As respostas vão para ${escapar(d.responder_para)}.` : "O comprador não tem e-mail no cadastro: as respostas vão para o remetente."}</p>` : ""}
            <div class="text-right"><button type="submit" class="btn btn-primary" ${d.sem_conta ? "disabled" : ""}><i class="fas fa-paper-plane mr-1"></i>Enviar</button></div>
        </form>`);
    $m.on("submit", "#form_email_compra", async (e) => {
        e.preventDefault();
        const $para = $m.find("#email_compra_para");
        const $mensagem = $m.find("#email_compra_mensagem");
        const $marcados = $m.find("[data-email-anexo]:checked");
        const falta = !String($para.val()).trim() ? [$para, "Informe o e-mail do fornecedor."] : !String($mensagem.val()).trim() ? [$mensagem, "Escreva a mensagem do e-mail."] : null;
        if (falta) { falta[0].trigger("focus"); return toastr["warning"](falta[1]); }
        const total = $marcados.toArray().reduce((s, x) => s + Number($(x).data("tamanho")), 0);
        if (total > d.tamanho_maximo) return toastr["warning"](`Os anexos marcados somam ${mb(total)}; o e-mail aceita até ${mb(d.tamanho_maximo)}. Desmarque algum.`);
        const $botao = $m.find("[type=submit]").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span>Enviando…');
        const r = await enviar(o.codigo, {
            para: $para.val(), cc: $m.find("#email_compra_cc").val(), mensagem: $mensagem.val(),
            precos: $m.find("[name=email_compra_precos]:checked").val() === "1",
            anexos: $marcados.toArray().map((x) => Number($(x).data("email-anexo"))),
        });
        $botao.prop("disabled", false).html('<i class="fas fa-paper-plane mr-1"></i>Enviar');
        if (!r.ok) return avisarErroApi(r, "Não foi possível enviar o e-mail");
        toastr["success"](r.mensagem || "E-mail enviado.", "Sucesso");
        $m.modal("hide");
        aoEnviar();
    });
}

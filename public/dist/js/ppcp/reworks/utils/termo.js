import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { escapar, janela, consultar, falhou, dataBr } from "../../../helpers/acoes_registro.js";
import { avisoPermissao } from "../../../helpers/permissao.js";
import { seloTermo } from "./comum.js";

/*
 * Mais ações > Termo de entrega dos retrabalhos (API GET /retrabalho/:id/termos e POST /retrabalho/:id/termo).
 * A janela lista os termos já gerados (situação, resposta, PDF, reenviar, anexar o assinado, confirmar) e, com o
 * retrabalho Enviado ou Resolvido, gera um termo novo:
 *   - PDF: abre o termo para imprimir e colher a assinatura na obra;
 *   - MaestriaTech Chat (só com a integração ativa na empresa do retrabalho): envia o PDF e o pedido de confirmação ao celular
 *     do responsável; a resposta SIM confirma e passa o retrabalho para Resolvido;
 *   - WhatsApp Web (sem o MaestriaTech Chat): abre a conversa com o texto; a confirmação é manual.
 * Gerar, enviar e confirmar exigem a 1048.09 (data-aviso-termo na .tela): sem ela os botões aparecem e o clique avisa.
 */

const FORMAS = {
    P: { rotulo: "PDF para assinar", icone: "fa-file-pdf", botao: "Gerar PDF", ajuda: "Gera o termo para imprimir e colher a assinatura do responsável na obra. Depois, anexe o termo assinado para confirmar a entrega." },
    X: { rotulo: "WhatsApp (MaestriaTech Chat)", icone: "fa-whatsapp", botao: "Enviar pelo MaestriaTech Chat", ajuda: "Envia o termo em PDF e o pedido de confirmação ao celular do responsável. A resposta SIM confirma a entrega e passa o retrabalho para Resolvido; NÃO ou outra resposta deixa o termo \"Com problema\" e avisa no sino." },
    W: { rotulo: "WhatsApp Web", icone: "fa-whatsapp", botao: "Abrir WhatsApp Web", ajuda: "Abre a conversa no WhatsApp Web com o texto do termo (sem o MaestriaTech Chat, o PDF não vai anexado e a resposta não é lida pelo sistema: anexe o termo ou marque como confirmado quando o responsável responder)." },
};
const horaBr = (v) => (v ? String(v).slice(11, 16) : "");
const dataHora = (v) => (v ? `${dataBr(String(v).slice(0, 10))} ${horaBr(v)}` : "");

/** Abre o PDF do termo numa aba nova (lido com o token). */
async function abrirPdf(termoId, aba = null) {
    const janelaPdf = aba || window.open("", "_blank");
    try {
        const r = await fetch(`${window.api_url}/retrabalho/termo/${termoId}/pdf`, { headers: window.headers });
        if (!r.ok) throw r.status;
        const url = URL.createObjectURL(await r.blob());
        if (janelaPdf) janelaPdf.location.href = url; else window.open(url, "_blank");
    } catch (erro) {
        if (janelaPdf) janelaPdf.close();
        toastr["error"]("Não foi possível abrir o PDF do termo agora.");
    }
}

/** Mostra o aviso de permissão (1048.09) e devolve true quando o usuário não pode. */
function semPermissao() {
    const aviso = avisoPermissao("termo");
    if (!aviso) return false;
    $("<a>").attr("data-sem-permissao", aviso).appendTo("body").trigger("click").remove();
    return true;
}

function cartaoTermo(t, { xkeychat }) {
    const linha = (rotulo, valor) => (valor ? `<div class="small"><span class="text-muted">${rotulo}:</span> ${valor}</div>` : "");
    const confirmado = t.situacao === "C";
    const podeReenviar = !confirmado && xkeychat && t.celular;
    const resposta = t.resposta ? `<blockquote class="border-left pl-2 mb-1 small font-italic">“${escapar(t.resposta)}”${t.data_resposta ? ` <span class="text-muted">· ${escapar(dataHora(t.data_resposta))}</span>` : ""}</blockquote>` : "";
    return `<div class="border rounded p-2 mb-2" data-termo="${t.id}">
        <div class="d-flex flex-wrap justify-content-between align-items-start" style="gap:.5rem">
            <div>
                <div class="grid-titulo">Termo nº ${escapar(t.id)} · ${escapar(t.forma_nome)}</div>
                <div class="grid-subtitulo">Gerado em ${escapar(dataHora(t.criado_em))}${t.criado_por_nome ? ` por ${escapar(t.criado_por_nome)}` : ""}</div>
            </div>
            <div class="text-right">${seloTermo(t.situacao)}${t.situacao_detalhe ? `<div class="small text-muted mt-1">${escapar(t.situacao_detalhe)}</div>` : ""}</div>
        </div>
        <div class="mt-2">
            ${linha("Entrega", escapar(`${dataBr(t.data_entrega)}${t.hora_entrega ? ` ${t.hora_entrega}` : ""}`))}
            ${linha("Responsável", escapar(`${t.responsavel}${t.documento ? ` · ${t.documento}` : ""}`))}
            ${linha("Celular", t.celular ? escapar(t.celular_formatado) : "")}
            ${linha("Enviado em", escapar(dataHora(t.data_envio)))}
            ${linha("Observação", escapar(t.observacao))}
            ${resposta}
        </div>
        <div class="d-flex flex-wrap mt-2" style="gap:.4rem">
            <button type="button" class="btn btn-sm btn-outline-secondary" data-termo-pdf="${t.id}"><i class="fas fa-file-pdf mr-1"></i>PDF</button>
            ${podeReenviar ? `<button type="button" class="btn btn-sm btn-outline-secondary" data-termo-reenviar="${t.id}"><i class="fab fa-whatsapp mr-1"></i>Reenviar</button>` : ""}
            <button type="button" class="btn btn-sm btn-outline-secondary" data-termo-assinado="${t.id}"><i class="fas fa-paperclip mr-1"></i>Anexar termo assinado</button>
            ${confirmado ? "" : `<button type="button" class="btn btn-sm btn-outline-secondary" data-termo-confirmar="${t.id}"><i class="fas fa-check mr-1"></i>Marcar como confirmado</button>`}
        </div>
    </div>`;
}

function formularioNovo(p) {
    const formas = p.xkeychat ? ["P", "X"] : ["P", "W"];
    const s = p.sugestao || {};
    return `<form id="rt_termo_form" novalidate>
        <h6 class="mb-2">Novo termo de entrega</h6>
        <div class="form-row">
            <div class="form-group col-6 col-md-3">
                <label for="rt_termo_data" class="obrigatorio">Data da entrega</label>
                <input type="date" id="rt_termo_data" class="form-control" value="${escapar(s.data_entrega || "")}" max="${escapar(s.data_entrega || "")}">
            </div>
            <div class="form-group col-6 col-md-3">
                <label for="rt_termo_hora">Hora</label>
                <input type="time" id="rt_termo_hora" class="form-control" value="${escapar(s.hora_entrega || "")}">
            </div>
            <div class="form-group col-12 col-md-6">
                <label for="rt_termo_responsavel" class="obrigatorio">Responsável na obra</label>
                <input type="text" id="rt_termo_responsavel" class="form-control" maxlength="100" value="${escapar(s.responsavel || "")}" autocomplete="off">
            </div>
            <div class="form-group col-12 col-md-4">
                <label for="rt_termo_documento">Documento do responsável</label>
                <input type="text" id="rt_termo_documento" class="form-control" maxlength="30" value="${escapar(s.documento || "")}" autocomplete="off">
                <small class="ajuda">Opcional (RG ou CPF).</small>
            </div>
            <div class="form-group col-12 col-md-8">
                <label for="rt_termo_observacao">Observação</label>
                <input type="text" id="rt_termo_observacao" class="form-control" maxlength="1000" autocomplete="off">
            </div>
        </div>
        <div class="form-group">
            <label for="rt_termo_forma">Como enviar</label>
            <select id="rt_termo_forma" class="form-control" data-segmentos>
                ${formas.map((f) => `<option value="${f}">${FORMAS[f].rotulo}</option>`).join("")}
            </select>
            <small class="ajuda d-block mt-1" id="rt_termo_ajuda">${escapar(FORMAS.P.ajuda)}</small>
            ${p.xkeychat ? "" : '<small class="ajuda d-block">Com o MaestriaTech Chat ativo na empresa, o termo vai pelo WhatsApp e a resposta do responsável confirma a entrega sozinha (Parâmetros e Configurações &gt; Integrações &gt; MaestriaTech Chat).</small>'}
        </div>
        <div class="form-group d-none" id="rt_termo_celular_grupo">
            <label for="rt_termo_celular" class="obrigatorio">Celular do responsável</label>
            <input type="tel" id="rt_termo_celular" class="form-control" inputmode="tel" maxlength="20" value="${escapar(s.celular_formatado || "")}" placeholder="(00) 00000-0000">
            <small class="campo-alerta d-none" id="rt_termo_celular_alerta"></small>
        </div>
        <div class="text-right">
            <button type="submit" class="btn btn-primary" id="rt_termo_gerar"><i class="fas fa-file-pdf mr-1"></i>${FORMAS.P.botao}</button>
        </div>
    </form>`;
}

/**
 * Abre a janela do termo de entrega do retrabalho. aoConcluir() roda quando algo mudou (recarregar a grid/tela).
 */
export async function abrirTermo(codigo, { aoConcluir = () => {} } = {}) {
    const $m = janela(`Termo de entrega · retrabalho ${escapar(codigo)}`, "PDF para assinatura na obra ou confirmação pelo WhatsApp do responsável", "modal-lg");
    let painel = null;
    let mudou = false;
    $m.on("hidden.bs.modal", () => { if (mudou) aoConcluir(); });

    const desenhar = () => {
        const p = painel;
        const lista = p.termos.length
            ? p.termos.map((t) => cartaoTermo(t, p)).join("")
            : '<p class="text-muted">Nenhum termo de entrega gerado ainda.</p>';
        const novo = p.liberado ? formularioNovo(p) : `<div class="alert alert-info small mb-0"><i class="fas fa-info-circle mr-1"></i>${escapar(p.motivo_bloqueio)}</div>`;
        $m.find(".modal-body").html(`${p.termos.length ? '<h6 class="mb-2">Termos gerados</h6>' : ""}${lista}<hr>${novo}`);
        if (window.iniciarSegmentos) window.iniciarSegmentos($m.find(".modal-body")[0]);
    };
    const carregar = async () => {
        try {
            painel = await consultar(`/retrabalho/${codigo}/termos`);
            desenhar();
        } catch (r) { falhou($m, r); }
    };
    const recarregar = async () => { mudou = true; await carregar(); };

    $m.on("change", "#rt_termo_forma", function () {
        const f = $(this).val();
        $m.find("#rt_termo_ajuda").text(FORMAS[f].ajuda);
        $m.find("#rt_termo_celular_grupo").toggleClass("d-none", f === "P");
        $m.find("#rt_termo_gerar").html(`<i class="${f === "P" ? "fas" : "fab"} ${FORMAS[f].icone} mr-1"></i>${FORMAS[f].botao}`);
    });

    $m.on("submit", "#rt_termo_form", async (e) => {
        e.preventDefault();
        if (semPermissao()) return;
        const forma = $m.find("#rt_termo_forma").val();
        const corpo = {
            forma,
            data_entrega: $m.find("#rt_termo_data").val(),
            hora_entrega: $m.find("#rt_termo_hora").val(),
            responsavel: $m.find("#rt_termo_responsavel").val().trim(),
            documento: $m.find("#rt_termo_documento").val().trim(),
            observacao: $m.find("#rt_termo_observacao").val().trim(),
            celular: forma === "P" ? "" : $m.find("#rt_termo_celular").val().trim(),
        };
        const pendentes = [];
        if (!corpo.data_entrega) pendentes.push(["#rt_termo_data", "Data da entrega"]);
        if (!corpo.responsavel) pendentes.push(["#rt_termo_responsavel", "Responsável na obra"]);
        if (forma !== "P" && corpo.celular.replace(/\D/g, "").length < 10) pendentes.push(["#rt_termo_celular", "Celular do responsável (com DDD)"]);
        if (pendentes.length) {
            Swal.fire({ icon: "warning", title: "Preencha os campos", html: `<ul class="text-left mb-0">${pendentes.map(([, n]) => `<li>${n}</li>`).join("")}</ul>`, confirmButtonText: "Entendi" })
                .then(() => $m.find(pendentes[0][0]).trigger("focus"));
            return;
        }
        const aba = forma === "P" ? window.open("", "_blank") : forma === "W" ? window.open("", "_blank") : null;
        const $b = $m.find("#rt_termo_gerar").prop("disabled", true);
        const r = await api_requisicao("POST", `/retrabalho/${codigo}/termo`, corpo);
        $b.prop("disabled", false);
        if (!r.ok) {
            if (aba) aba.close();
            const erros = (r.dados && r.dados.erros) || [];
            if (r.status === 422 && erros.length) {
                Swal.fire({ icon: "warning", title: "Revise o termo", html: `<ul class="text-left mb-0">${erros.map((t) => `<li>${escapar(t)}</li>`).join("")}</ul>`, confirmButtonText: "Entendi" });
            } else avisarErroApi(r, "Não foi possível gerar o termo");
            return;
        }
        toastr["success"](r.dados.message);
        if (forma === "P") abrirPdf(r.dados.termo.id, aba);
        else if (forma === "W" && aba) aba.location.href = r.dados.link_whatsapp;
        await recarregar();
    });

    $m.on("click", "[data-termo-pdf]", function () { abrirPdf($(this).data("termo-pdf")); });

    $m.on("click", "[data-termo-reenviar]", async function () {
        if (semPermissao()) return;
        const id = $(this).data("termo-reenviar");
        const t = painel.termos.find((x) => x.id === id) || {};
        const ok = await Swal.fire({
            icon: "question", title: "Reenviar o termo",
            html: `<p class="mb-2">Envia de novo o termo nº ${escapar(id)} e o pedido de confirmação pelo MaestriaTech Chat.</p>
                <label for="rt_termo_reenvio_cel" class="d-block text-left small mb-1">Celular do responsável</label>
                <input type="tel" id="rt_termo_reenvio_cel" class="form-control" inputmode="tel" maxlength="20" value="${escapar(t.celular_formatado || "")}">`,
            showCancelButton: true, confirmButtonText: "Reenviar", cancelButtonText: "Voltar", confirmButtonColor: "#1e1d3f", focusConfirm: false,
            preConfirm: () => {
                const v = String(document.getElementById("rt_termo_reenvio_cel").value || "").trim();
                if (v.replace(/\D/g, "").length < 10) { Swal.showValidationMessage("Informe o celular com DDD."); return false; }
                return v;
            },
        });
        if (!ok.isConfirmed) return;
        const r = await api_requisicao("POST", `/retrabalho/termo/${id}/reenviar`, { celular: ok.value });
        if (!r.ok) return avisarErroApi(r, "Não foi possível reenviar o termo");
        toastr["success"](r.dados.message);
        await recarregar();
    });

    $m.on("click", "[data-termo-assinado]", function () {
        if (semPermissao()) return;
        const id = $(this).data("termo-assinado");
        const $arq = $('<input type="file" accept="application/pdf,image/*" class="d-none">').appendTo($m);
        $arq.on("change", async () => {
            const arquivo = $arq[0].files[0];
            $arq.remove();
            if (!arquivo) return;
            if (arquivo.size > 5 * 1024 * 1024) { toastr["warning"]("O arquivo passa de 5 MB."); return; }
            const conteudo = await new Promise((ok, falha) => { const l = new FileReader(); l.onload = () => ok(l.result); l.onerror = falha; l.readAsDataURL(arquivo); });
            const r = await api_requisicao("POST", `/retrabalho/termo/${id}/assinado`, { arquivo: { nome: arquivo.name, conteudo } });
            if (!r.ok) {
                const erros = (r.dados && r.dados.erros) || [];
                if (r.status === 422 && erros.length) Swal.fire({ icon: "warning", title: "Revise o arquivo", html: erros.map(escapar).join("<br>"), confirmButtonText: "Entendi" });
                else avisarErroApi(r, "Não foi possível anexar o termo assinado");
                return;
            }
            toastr["success"](r.dados.message);
            await recarregar();
        });
        $arq.trigger("click");
    });

    $m.on("click", "[data-termo-confirmar]", async function () {
        if (semPermissao()) return;
        const id = $(this).data("termo-confirmar");
        const ok = await Swal.fire({
            icon: "question", title: "Marcar como confirmado",
            html: `<p class="mb-2">Use quando o responsável confirmou o recebimento fora do sistema (ex.: respondeu no WhatsApp Web). O retrabalho passa para <b>Resolvido</b>.</p>
                <label for="rt_termo_conf_obs" class="d-block text-left small mb-1">Como foi confirmado</label>
                <input type="text" id="rt_termo_conf_obs" class="form-control" maxlength="1000" placeholder="Ex.: respondeu no WhatsApp às 15h">`,
            showCancelButton: true, confirmButtonText: "Confirmar", cancelButtonText: "Voltar", confirmButtonColor: "#1e1d3f", focusConfirm: false,
            preConfirm: () => {
                const v = String(document.getElementById("rt_termo_conf_obs").value || "").trim();
                if (!v) { Swal.showValidationMessage("Conte como o recebimento foi confirmado."); return false; }
                return v;
            },
        });
        if (!ok.isConfirmed) return;
        const r = await api_requisicao("POST", `/retrabalho/termo/${id}/confirmar`, { observacao: ok.value });
        if (!r.ok) return avisarErroApi(r, "Não foi possível confirmar o termo");
        toastr["success"](r.dados.message);
        await recarregar();
    });

    await carregar();
}

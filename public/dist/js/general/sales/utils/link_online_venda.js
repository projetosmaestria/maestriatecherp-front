import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { escapar, base, janela, tabela } from "../../../helpers/acoes_registro.js";

/*
 * "Link do orçamento" (Mais ações de Vendas > Orçamentos e Pedidos): o orçamento online que o cliente abre sem login
 * (orcamento/<código>, App\Controllers\OrcamentoCliente). POST general/quotes/link/{id} (App\Controllers\General\Quotes::link)
 * gera ou devolve o link ativo (o mesmo enquanto valer), registra o envio, manda pelo MaestriaTech Chat, encerra e lista os acessos.
 * Permissão: a de imprimir/enviar do registro (017.09 / 019.08), conferida na API.
 * Também usado pelo "Enviar por e-mail" (opção "Incluir o link para ver online").
 */

const SITUACOES_SEM_LINK = ["CA", "RE"];

/** O registro pode ter link online? (orçamento e pedido; OS, contrato e devolução não; cancelado e reprovado não). */
export function podeTerLink(r) {
    if (!r) return true;
    const tipo = String(r.tipo || "");
    return (tipo === "" || tipo === "1" || tipo === "2") && !SITUACOES_SEM_LINK.includes(String(r.situacao || ""));
}

/** Pode cobrar por link de pagamento? Orçamento, OS e pedido, não cancelado nem reprovado (a API confere de novo). */
export function podeCobrarPorLink(r) {
    if (!r) return true;
    return ["", "1", "2", "3"].includes(String(r.tipo || "")) && !SITUACOES_SEM_LINK.includes(String(r.situacao || ""));
}

export async function linkAcao(codigo, corpo) {
    try {
        const resposta = await fetch(`${base()}/general/quotes/link/${encodeURIComponent(codigo)}`, {
            method: "POST", headers: { "Content-Type": "application/json", "X-Requested-With": "XMLHttpRequest" }, body: JSON.stringify(corpo),
        });
        const dados = await resposta.json().catch(() => ({}));
        return { ok: resposta.ok, status: resposta.status, dados, mensagem: dados.message || "" };
    } catch (e) {
        return { ok: false, status: 0, dados: null, mensagem: "Não foi possível falar com o servidor. Tente novamente." };
    }
}

const dataHora = (v) => {
    const s = String(v || "");
    return /^\d{4}-\d{2}-\d{2}/.test(s) ? `${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(0, 4)}${s.length > 10 ? ` às ${s.slice(11, 16)}` : ""}` : "";
};

async function copiar(texto) {
    try {
        await navigator.clipboard.writeText(texto);
        return true;
    } catch (e) {
        const campo = document.getElementById("link_online_url");
        if (campo) { campo.select(); try { return document.execCommand("copy"); } catch (x) { return false; } }
        return false;
    }
}

/** Janela do link: endereço, validade, acessos e os botões de envio. */
export async function abrirLinkOnline(codigo, tela, aoConcluir) {
    const nome = tela === "pedidos" ? "pedido" : "orçamento";
    const $m = janela(`Link do ${nome} nº ${escapar(codigo)}`, "O cliente abre no celular ou no computador, sem login, e pode baixar o PDF.", "modal-lg");
    let atual = null;

    const desenhar = async (novo = false) => {
        $m.find(".modal-body").html('<div class="text-muted"><span class="spinner-border spinner-border-sm mr-2"></span>Preparando o link…</div>');
        const r = await linkAcao(codigo, { acao: novo ? "novo" : "gerar" });
        if (!r.ok) {
            $m.find(".modal-body").html(`<div class="alert alert-warning mb-0">${escapar(r.mensagem || "Não foi possível gerar o link.")}</div>`);
            return;
        }
        atual = r.dados;
        const s = await linkAcao(codigo, { acao: "situacao" });
        const sit = s.ok ? s.dados : {};
        const cliente = atual.cliente || {};
        const linhasSituacao = [
            `Vale até <strong>${escapar(dataHora(atual.expira_em))}</strong>${nome === "orçamento" ? " (ou até o orçamento virar pedido, ser cancelado ou reprovado)" : ""}.`,
            sit.enviado_em ? `Último envio: ${escapar(dataHora(sit.enviado_em))} por ${escapar(sit.enviado_canal || "")}${sit.enviado_para ? ` para ${escapar(sit.enviado_para)}` : ""}.` : "Ainda não enviado.",
            sit.acessos ? `Aberto ${sit.acessos} ${sit.acessos === 1 ? "vez" : "vezes"} pelo cliente (último acesso em ${escapar(dataHora(sit.ultimo_acesso))}). <a href="#" id="link_online_acessos">Ver acessos</a>` : "O cliente ainda não abriu o link.",
        ];
        $m.find(".modal-body").html(`
            ${atual.novo ? '<div class="alert alert-success py-2">Link gerado.</div>' : ""}
            <label for="link_online_url" class="mb-1">Endereço do ${nome} online</label>
            <div class="input-group mb-2">
                <input type="text" class="form-control" id="link_online_url" readonly value="${escapar(atual.url)}">
                <div class="input-group-append">
                    <button type="button" class="btn btn-primary" id="link_online_copiar"><i class="fas fa-copy mr-1"></i>Copiar</button>
                    <a class="btn btn-light border" href="${escapar(atual.url)}" target="_blank" rel="noopener noreferrer" title="Abrir como o cliente vê"><i class="fas fa-external-link-alt"></i></a>
                </div>
            </div>
            <ul class="small text-muted pl-3 mb-3">${linhasSituacao.map((l) => `<li>${l}</li>`).join("")}</ul>
            <label for="link_online_mensagem" class="mb-1">Mensagem</label>
            <textarea class="form-control mb-2" id="link_online_mensagem" rows="5" maxlength="2000">${escapar(atual.mensagem)}</textarea>
            <div class="form-row">
                <div class="col-sm-6 mb-2">
                    <label for="link_online_celular" class="mb-1">Celular do cliente</label>
                    <input type="tel" class="form-control" id="link_online_celular" value="${escapar(cliente.whatsapp ? String(cliente.whatsapp).replace(/^55/, "") : "")}" placeholder="DDD + número">
                </div>
                <div class="col-sm-6 mb-2">
                    <label for="link_online_email" class="mb-1">E-mail do cliente</label>
                    <input type="text" class="form-control" id="link_online_email" value="${escapar(cliente.email || "")}" placeholder="email@cliente.com.br">
                </div>
            </div>
            <div class="d-flex flex-wrap" style="gap:.5rem">
                <button type="button" class="btn btn-success" id="link_online_whatsapp"><i class="fab fa-whatsapp mr-1"></i>Enviar por WhatsApp</button>
                <button type="button" class="btn btn-light border" id="link_online_enviar_email"><i class="fas fa-envelope mr-1"></i>Enviar por e-mail</button>
                <span class="flex-grow-1"></span>
                <button type="button" class="btn btn-light border" id="link_online_novo" title="Encerra o link atual e cria outro"><i class="fas fa-redo mr-1"></i>Gerar novo</button>
                <button type="button" class="btn btn-outline-danger" id="link_online_encerrar"><i class="fas fa-ban mr-1"></i>Encerrar link</button>
            </div>
            ${atual.xkeychat ? '<p class="ajuda small text-muted mt-2 mb-0">O WhatsApp vai pelo MaestriaTech Chat da empresa.</p>' : ""}`);
    };

    const mensagemAtual = () => String($m.find("#link_online_mensagem").val() || "");

    $m.on("click", "#link_online_copiar", async () => {
        if (!atual) return;
        if (await copiar(atual.url)) {
            toastr["success"]("Link copiado.");
            linkAcao(codigo, { acao: "envio", canal: "C" });
        } else {
            toastr["warning"]("Não foi possível copiar: selecione o endereço e copie.");
        }
    });

    $m.on("click", "#link_online_whatsapp", async function () {
        if (!atual) return;
        const celular = String($m.find("#link_online_celular").val() || "").replace(/\D/g, "");
        const mensagem = mensagemAtual();
        if (atual.xkeychat) {
            $(this).prop("disabled", true);
            const r = await linkAcao(codigo, { acao: "whatsapp", link: atual.url, para: celular, mensagem: mensagem.split(atual.url).join("{link}") });
            $(this).prop("disabled", false);
            if (r.ok) { toastr["success"](r.mensagem || "Link na fila de envio do MaestriaTech Chat."); return; }
            if (!(r.dados && r.dados.sem_xkeychat)) return avisarErroApi(r, "Não foi possível enviar pelo MaestriaTech Chat");
        }
        const numero = celular.length >= 10 ? (celular.startsWith("55") && celular.length > 11 ? celular : `55${celular}`) : "";
        if (!numero) toastr["info"]("Sem celular válido: escolha o contato no WhatsApp.");
        window.open(`https://wa.me/${numero}?text=${encodeURIComponent(mensagem)}`, "_blank", "noopener");
        linkAcao(codigo, { acao: "envio", canal: "W", para: numero });
    });

    $m.on("click", "#link_online_enviar_email", async function () {
        if (!atual) return;
        const email = String($m.find("#link_online_email").val() || "").trim();
        if (!email) { toastr["warning"]("Informe o e-mail do cliente."); $m.find("#link_online_email").trigger("focus"); return; }
        $(this).prop("disabled", true);
        const r = await enviarEmailVenda(codigo, { email, link: true, pdf: false });
        $(this).prop("disabled", false);
        if (!r.ok) return avisarErroApi(r, "Não foi possível enviar o e-mail");
        toastr[r.dados && r.dados.aviso ? "warning" : "success"](r.mensagem || "E-mail enviado.");
        desenhar();
    });

    $m.on("click", "#link_online_novo", async () => {
        const ok = await Swal.fire({
            icon: "question", title: "Gerar um link novo?", text: "O link atual deixa de abrir; quem já recebeu precisa receber o novo.",
            showCancelButton: true, confirmButtonText: "Gerar novo", cancelButtonText: "Voltar",
        });
        if (ok.isConfirmed) desenhar(true);
    });

    $m.on("click", "#link_online_encerrar", async () => {
        const ok = await Swal.fire({
            icon: "warning", title: "Encerrar o link?", text: "Quem abrir o endereço vai ver \"link inválido ou expirado\".",
            showCancelButton: true, confirmButtonText: "Encerrar", confirmButtonColor: "#dc3545", cancelButtonText: "Voltar",
        });
        if (!ok.isConfirmed) return;
        const r = await linkAcao(codigo, { acao: "revogar" });
        if (!r.ok) return avisarErroApi(r, "Não foi possível encerrar o link");
        toastr["success"](r.mensagem || "Link encerrado.");
        $m.modal("hide");
        if (aoConcluir) aoConcluir();
    });

    $m.on("click", "#link_online_acessos", async (e) => {
        e.preventDefault();
        const r = await linkAcao(codigo, { acao: "acessos" });
        if (!r.ok) return avisarErroApi(r, "Não foi possível consultar os acessos");
        const linhas = (r.dados.data || []).map((a) => `<tr><td>${escapar(dataHora(a.data_hora))}</td><td>${escapar(a.acao_nome)}</td><td>${escapar(a.ip || "")}</td><td class="small">${escapar(a.navegador || "")}</td></tr>`);
        Swal.fire({ title: "Acessos do link", width: 760, html: tabela([["Quando"], ["O quê"], ["IP"], ["Navegador"]], linhas, "Nenhum acesso."), confirmButtonText: "Fechar" });
    });

    desenhar();
}

/** POST general/quotes/email_pdf/{id} { email, link, pdf }: e-mail com o PDF (opcional) e o link online (opcional). */
export async function enviarEmailVenda(codigo, { email, link = false, pdf = true }) {
    toastr["info"](pdf ? "Gerando o PDF e enviando o e-mail…" : "Enviando o e-mail…");
    try {
        const resposta = await fetch(`${base()}/general/quotes/email_pdf/${encodeURIComponent(codigo)}`, {
            method: "POST", headers: { "Content-Type": "application/json", "X-Requested-With": "XMLHttpRequest" },
            body: JSON.stringify({ email, link, pdf }),
        });
        const dados = await resposta.json().catch(() => ({}));
        return { ok: resposta.ok, status: resposta.status, dados, mensagem: dados.message || "" };
    } catch (e) {
        return { ok: false, status: 0, dados: null, mensagem: "Não foi possível falar com o servidor. Tente novamente." };
    }
}

/** Para api_requisicao (mesmo formato de retorno), usado quando nem PDF nem link vão no e-mail. */
export const enviarEmailSimples = (codigo, email) => api_requisicao("POST", `/pedidos_venda/${encodeURIComponent(codigo)}/email`, { email });

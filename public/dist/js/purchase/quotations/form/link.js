import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { avisoPermissao } from "../../../helpers/permissao.js";
import { escapar } from "../utils/listagem.js";
import { avisar } from "../utils/acoes.js";

/*
 * Compras > Cotações: link do fornecedor no cartão de cada fornecedor (tela da cotação). O fornecedor abre o link e
 * responde sem login (página cotacao/<código>, App\Controllers\CotacaoFornecedor).
 *
 *   Gerar link / Gerar novo link   POST purchase/quotations/link/:cotacao/:fornecedor { acao: 'gerar' } (o anterior deixa de valer)
 *   WhatsApp                       com o MaestriaTech Chat ativo na empresa da cotação: envia pela fila do MaestriaTech Chat (purchase/quotations/link
 *                                  { acao: 'whatsapp' } → POST /cotacoes_compra/:id/link/:fornecedor/whatsapp), depois de mostrar
 *                                  o caminho, o celular e a mensagem; sem ele: abre o WhatsApp Web (wa.me) com a mensagem padrão
 *                                  (Empresas > Parâmetros da empresa) e registra o envio. O botão já diz por qual caminho vai.
 *   E-mail                         envia pelo SMTP da empresa ({ acao: 'email' }); sem SMTP, abre o mailto: e registra
 *   Copiar link                    copia e registra o envio
 *   Revogar link                   POST /cotacoes_compra/:id/link/:fornecedor/revogar
 *
 * Por segurança o código do link não fica guardado no sistema (só o hash): o link aparece no momento em que é gerado e
 * fica na memória desta página; ao reabrir a tela, copiar/enviar gera um link novo (com confirmação).
 * Permissão 029.03 (data-aviso-link da .tela); a API confere de novo.
 */

const gerados = new Map(); // fornecedor -> resposta do gerar (url, mensagem, whatsapp_url, fornecedor...)
// Só o caminho da base (mesma origem da página): o base_url pode vir com outro esquema atrás de proxy
const urlBase = () => { try { return new URL(window.base_url || "/", location.href).pathname.replace(/\/$/, ""); } catch (e) { return ""; } };
const CANAIS = { W: "WhatsApp", X: "WhatsApp pelo MaestriaTech Chat", C: "link copiado", E: "e-mail" };
// MaestriaTech Chat ativo por empresa (GET /xkeychat/ativo?empresa=): true envia pela fila do MaestriaTech Chat; false abre o WhatsApp Web
const xkeychatAtivo = new Map();
const viaXkeychat = (cot) => xkeychatAtivo.get(Number((cot && cot.filial) || 0)) === true;
const rotuloWhatsapp = (cot) => (viaXkeychat(cot) ? "WhatsApp (MaestriaTech Chat)" : "WhatsApp Web");
const dicaWhatsapp = (cot) => (viaXkeychat(cot)
    ? "Envia pelo MaestriaTech Chat da empresa (fila de envios), sem sair desta tela"
    : "Abre o WhatsApp Web com a mensagem pronta (a empresa não tem o MaestriaTech Chat ativo)");

/** Consulta uma vez por empresa se o MaestriaTech Chat está ativo e atualiza os botões já na tela. */
async function conferirXkeychat(cot) {
    const filial = Number((cot && cot.filial) || 0);
    if (xkeychatAtivo.has(filial)) return;
    xkeychatAtivo.set(filial, false);
    if (!filial) return;
    try {
        const r = await fetch(`${api_url}/xkeychat/ativo?empresa=${filial}`, { headers });
        const dados = r.ok ? await r.json() : {};
        xkeychatAtivo.set(filial, !!dados.ativo);
    } catch (e) { /* sem resposta: WhatsApp Web */ }
    $('.cl-acao[data-acao-link="whatsapp"]').attr("title", dicaWhatsapp(cot)).find(".cl-rotulo").text(rotuloWhatsapp(cot));
}
const dataHoraBr = (d) => (/^\d{4}-\d{2}-\d{2}/.test(String(d || "")) ? `${String(d).slice(0, 10).split("-").reverse().join("/")} ${String(d).slice(11, 16)}`.trim() : "");

let cotacaoAtual = null;
let aoMudar = async () => {};

/** Texto da situação do link no cartão. */
function situacaoLink(cot, f) {
    const l = f.link || {};
    const r = f.resposta || {};
    if (f.orcamento) return "";
    const pelo = r.respondido_por === "F";
    if (r.situacao === "C" && pelo) return `<i class="fas fa-check-circle text-success mr-1"></i>Respondeu pelo link em ${dataHoraBr(r.respondido_em)}${r.alterado_em && r.alterado_em !== r.respondido_em ? ` · atualizada em ${dataHoraBr(r.alterado_em)}` : ""}`;
    if (r.situacao === "D" && pelo) return `<i class="fas fa-times-circle text-danger mr-1"></i>Recusou pelo link em ${dataHoraBr(r.respondido_em)}`;
    if (cot.situacao !== "EA") return '<i class="fas fa-lock mr-1"></i>Link encerrado';
    if (!l.ativo) return l.revogado_em ? `<i class="fas fa-unlink mr-1"></i>Link encerrado em ${dataHoraBr(l.revogado_em)}` : '<i class="fas fa-link mr-1"></i>Link ainda não gerado';
    const validade = l.expira_em ? ` · vale até ${dataHoraBr(l.expira_em)}` : "";
    if (r.situacao === "R") return `<i class="fas fa-pen mr-1 text-warning"></i>Fornecedor preenchendo (rascunho, último acesso ${dataHoraBr(l.ultimo_acesso)})${validade}`;
    if (l.primeiro_acesso) return `<i class="fas fa-eye mr-1 text-info"></i>Visto em ${dataHoraBr(l.ultimo_acesso)}${validade}`;
    if (l.enviado_em) return `<i class="fas fa-paper-plane mr-1"></i>Enviado em ${dataHoraBr(l.enviado_em)} (${CANAIS[l.enviado_canal] || "enviado"})${validade}`;
    return `<i class="fas fa-link mr-1"></i>Link gerado, ainda não enviado${validade}`;
}

/** Conteúdo do espaço .cotacao-link-acoes do cartão (só na visualização). */
export function htmlLink(cot, f) {
    if (!cot || f.orcamento) return "";
    const texto = situacaoLink(cot, f);
    const aberta = cot.situacao === "EA";
    const aviso = avisoPermissao("link");
    const sem = aviso ? ` data-sem-permissao="${escapar(aviso)}"` : "";
    const b = (acao, icone, rotulo, classe = "btn-light border", dica = "") => `<button type="button" class="btn ${classe} cl-acao" data-acao-link="${acao}" data-fornecedor="${f.fornecedor}"${sem}${dica ? ` title="${escapar(dica)}"` : ""}><i class="${icone} mr-1"></i><span class="cl-rotulo">${rotulo}</span></button>`;
    const respondeu = ["C", "D"].includes((f.resposta || {}).situacao) && (f.resposta || {}).respondido_por === "F";
    let botoes = "";
    if (aberta) {
        conferirXkeychat(cot);
        const ativo = (f.link || {}).ativo;
        botoes = [
            b("whatsapp", "fab fa-whatsapp text-success", rotuloWhatsapp(cot), "btn-light border", dicaWhatsapp(cot)),
            b("email", "fas fa-envelope", "E-mail"),
            b("copiar", "fas fa-copy", "Copiar link"),
            ativo ? b("gerar", "fas fa-sync-alt", "Gerar novo link") : (respondeu ? "" : b("gerar", "fas fa-link", "Gerar link")),
            ativo ? b("revogar", "fas fa-unlink text-danger", "Revogar") : "",
        ].join("");
    }
    return `<div class="cl-situacao">${texto}</div>${botoes ? `<div class="cl-botoes">${botoes}</div>` : ""}`;
}

async function postFront(caminho, corpo) {
    try {
        const r = await fetch(`${urlBase()}/${caminho}`, {
            method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json", Accept: "application/json" }, body: JSON.stringify(corpo),
        });
        let dados = {};
        try { dados = await r.json(); } catch (e) { dados = {}; }
        return { ok: r.ok, status: r.status, dados, mensagem: dados.message || "" };
    } catch (e) {
        return { ok: false, status: 0, dados: {}, mensagem: "Sem conexão com o servidor." };
    }
}

const fornecedorDe = (codigo) => cotacaoAtual.fornecedores.find((x) => x.fornecedor === Number(codigo));

/**
 * Link desta página para o fornecedor; sem ele, gera um novo (confirmando quando já existe um ativo, que deixará de
 * valer). `forcar` = "Gerar novo link". Devolve os dados do gerar ou null.
 */
async function obterLink(f, { forcar = false } = {}) {
    if (!forcar && gerados.has(f.fornecedor)) return gerados.get(f.fornecedor);
    const ativo = (f.link || {}).ativo;
    if (ativo || forcar) {
        const r = await Swal.fire({
            icon: "question", title: forcar ? "Gerar um novo link?" : "Gerar o link de novo?", confirmButtonColor: "#1e1d3f",
            html: ativo
                ? `${forcar ? "" : "Por segurança o link não fica guardado no sistema. "}Um novo link será gerado e <b>o link já enviado a ${escapar(f.nome)} deixará de funcionar</b>. O que ele já preencheu continua salvo.`
                : `Gerar o link de ${escapar(f.nome)}?`,
            showCancelButton: true, confirmButtonText: "Gerar link", cancelButtonText: "Voltar",
        });
        if (!r.isConfirmed) return null;
    }
    const resp = await postFront(`purchase/quotations/link/${cotacaoAtual.codigo}/${f.fornecedor}`, { acao: "gerar" });
    if (!resp.ok) {
        await avisar({ ...resp, dados: resp.dados, mensagem: resp.mensagem }, "Não foi possível gerar o link");
        return null;
    }
    gerados.set(f.fornecedor, resp.dados);
    return resp.dados;
}

async function registrarEnvio(f, canal, para) {
    const r = await api_requisicao("POST", `/cotacoes_compra/${cotacaoAtual.codigo}/link/${f.fornecedor}/envio`, { canal, para: para || "" });
    if (!r.ok) console.warn("Envio do link não registrado:", r.mensagem);
}

async function copiarTexto(texto) {
    try {
        await navigator.clipboard.writeText(texto);
        return true;
    } catch (e) {
        const area = document.createElement("textarea");
        area.value = texto;
        area.setAttribute("readonly", "");
        area.style.position = "fixed";
        area.style.opacity = "0";
        document.body.appendChild(area);
        area.select();
        let ok = false;
        try { ok = document.execCommand("copy"); } catch (x) { ok = false; }
        area.remove();
        return ok;
    }
}

async function mostrarLink(f, g) {
    const r = await Swal.fire({
        icon: "success", title: `Link de ${escapar(f.nome)}`, confirmButtonColor: "#1e1d3f", width: 620,
        html: `<p class="small text-muted mb-2">Vale até ${escapar(dataHoraBr(g.expira_em))}. Por segurança ele aparece só agora: envie por WhatsApp, e-mail ou copie.</p>
            <input type="text" class="form-control mb-2" id="cl_url" readonly value="${escapar(g.url)}" aria-label="Link do fornecedor">
            <div class="d-flex flex-wrap justify-content-center" style="gap:.4rem">
                <button type="button" class="btn btn-light border" id="cl_copiar"><i class="fas fa-copy mr-1"></i>Copiar</button>
                <button type="button" class="btn btn-light border" id="cl_whatsapp" title="${escapar(dicaWhatsapp(cotacaoAtual))}"><i class="fab fa-whatsapp text-success mr-1"></i>${rotuloWhatsapp(cotacaoAtual)}</button>
                <button type="button" class="btn btn-light border" id="cl_email"><i class="fas fa-envelope mr-1"></i>E-mail</button>
            </div>`,
        confirmButtonText: "Fechar",
        didOpen: (el) => {
            el.querySelector("#cl_url").addEventListener("focus", (e) => e.target.select());
            el.querySelector("#cl_copiar").addEventListener("click", async () => {
                if (await copiarTexto(g.url)) { toastr["success"]("Link copiado."); await registrarEnvio(f, "C", ""); }
                else toastr["warning"]("Não foi possível copiar: selecione o link e copie.");
            });
            el.querySelector("#cl_whatsapp").addEventListener("click", () => { Swal.close(); enviarWhatsapp(f, g); });
            el.querySelector("#cl_email").addEventListener("click", () => { Swal.close(); enviarEmail(f, g); });
        },
    });
    return r;
}

/** WhatsApp pelo caminho da empresa: MaestriaTech Chat (fila) quando ativo, senão o WhatsApp Web. */
async function enviarWhatsapp(f, g, janela = null) {
    if (g.xkeychat !== undefined) xkeychatAtivo.set(Number(cotacaoAtual.filial || 0), !!g.xkeychat);
    if (!viaXkeychat(cotacaoAtual)) return abrirWhatsapp(f, g, janela || window.open("about:blank", "_blank"));
    if (janela && !janela.closed) janela.close();
    const celular = (g.fornecedor || {}).celular || f.celular || "";
    const r = await Swal.fire({
        icon: "question", title: "Enviar pelo MaestriaTech Chat", confirmButtonColor: "#1e1d3f", width: 620,
        html: `<p class="text-left mb-2"><i class="fab fa-whatsapp text-success mr-1"></i>A mensagem vai pelo <b>MaestriaTech Chat</b> da empresa (fila de envios), sem abrir o WhatsApp. A situação aparece em Integrações &gt; Envios do MaestriaTech Chat.</p>
            <label for="cl_celular" class="d-block text-left small mb-1">Celular de ${escapar(f.nome)}</label>
            <input type="tel" id="cl_celular" class="form-control mb-2" maxlength="20" value="${escapar(celular)}" aria-label="Celular do fornecedor">
            <div class="text-left small text-muted mb-1">Mensagem</div>
            <div class="text-left border rounded p-2 small" style="white-space:pre-wrap;max-height:12rem;overflow:auto">${escapar(g.mensagem || "")}</div>`,
        showCancelButton: true, confirmButtonText: "Enviar", cancelButtonText: "Voltar",
        preConfirm: () => {
            const v = document.getElementById("cl_celular").value.trim();
            if (String(v).replace(/\D/g, "").length < 10) { Swal.showValidationMessage("Informe o celular com DDD."); return false; }
            return v;
        },
    });
    if (!r.isConfirmed) return;
    Swal.fire({ title: "Enviando…", allowOutsideClick: false, didOpen: () => Swal.showLoading() });
    const resp = await postFront(`purchase/quotations/link/${cotacaoAtual.codigo}/${f.fornecedor}`, { acao: "whatsapp", link: g.url, para: r.value });
    Swal.close();
    if (resp.ok) {
        toastr["success"](resp.mensagem || "Link na fila de envio do MaestriaTech Chat.", "Sucesso");
        await aoMudar();
        return;
    }
    if (resp.status === 409 && resp.dados.sem_xkeychat) {
        // O MaestriaTech Chat foi desligado nesse meio tempo: segue pelo WhatsApp Web
        xkeychatAtivo.set(Number(cotacaoAtual.filial || 0), false);
        toastr["info"](resp.mensagem);
        return abrirWhatsapp(f, g, window.open("about:blank", "_blank"));
    }
    await avisar(resp, "Não foi possível enviar pelo MaestriaTech Chat");
}

async function abrirWhatsapp(f, g, janela = null) {
    const destino = g.whatsapp_url;
    if (janela && !janela.closed) janela.location.href = destino;
    else window.open(destino, "_blank", "noopener");
    if (!(g.fornecedor || {}).whatsapp) toastr["info"]("O fornecedor não tem celular válido no cadastro: escolha o contato no WhatsApp.");
    await registrarEnvio(f, "W", (g.fornecedor || {}).celular || "");
    await aoMudar();
}

async function enviarEmail(f, g) {
    const sugestao = (g.fornecedor || {}).email || f.email || "";
    const r = await Swal.fire({
        icon: "question", title: `Enviar o link por e-mail`, input: "email", inputValue: sugestao, inputLabel: `E-mail de ${f.nome}`,
        inputAttributes: { maxlength: 120, "aria-label": "E-mail do fornecedor" }, confirmButtonColor: "#1e1d3f",
        html: g.comprador_email ? `<p class="small text-muted mb-0">Com cópia para você (${escapar(g.comprador_email)}).</p>` : "",
        showCancelButton: true, confirmButtonText: "Enviar", cancelButtonText: "Voltar",
        validationMessage: "Informe um e-mail válido.",
    });
    if (!r.isConfirmed) return;
    const para = String(r.value || "").trim();
    Swal.fire({ title: "Enviando…", allowOutsideClick: false, didOpen: () => Swal.showLoading() });
    const resp = await postFront(`purchase/quotations/link/${cotacaoAtual.codigo}/${f.fornecedor}`, { acao: "email", link: g.url, para });
    Swal.close();
    if (resp.ok) {
        toastr["success"](resp.mensagem || "E-mail enviado.", "Sucesso");
        await aoMudar();
        return;
    }
    if (resp.status === 422 && resp.dados.sem_smtp) {
        // Sem SMTP da empresa: abre o programa de e-mail do comprador com o texto pronto
        const assunto = encodeURIComponent(resp.dados.assunto || `Cotação de compra nº ${cotacaoAtual.codigo}`);
        const corpo = encodeURIComponent(resp.dados.corpo || g.mensagem);
        await Swal.fire({
            icon: "info", title: "Abrir no seu programa de e-mail", confirmButtonColor: "#1e1d3f",
            html: `${escapar(resp.mensagem)}<br><br>Vamos abrir o seu programa de e-mail com a mensagem pronta.`,
            confirmButtonText: "Abrir",
        });
        window.location.href = `mailto:${encodeURIComponent(para)}?subject=${assunto}&body=${corpo}`;
        await registrarEnvio(f, "E", para);
        await aoMudar();
        return;
    }
    await avisar(resp, "Não foi possível enviar o e-mail");
}

async function revogar(f) {
    const r = await Swal.fire({
        icon: "warning", title: `Revogar o link de ${escapar(f.nome)}?`, confirmButtonColor: "#dc2626",
        text: "O fornecedor não poderá mais abrir a cotação por esse link. O que ele já preencheu continua salvo; para ele responder de novo, gere um link novo.",
        showCancelButton: true, confirmButtonText: "Revogar", cancelButtonText: "Voltar",
    });
    if (!r.isConfirmed) return;
    const resp = await api_requisicao("POST", `/cotacoes_compra/${cotacaoAtual.codigo}/link/${f.fornecedor}/revogar`, {});
    if (!resp.ok) { await avisar(resp, "Não foi possível revogar"); return; }
    gerados.delete(f.fornecedor);
    toastr["success"](resp.mensagem, "Sucesso");
    await aoMudar();
}

/** Liga os botões dos cartões. `obterCotacao()` devolve a cotação atual; `recarregar()` atualiza a tela. */
export function ligarLinks({ obterCotacao, recarregar }) {
    aoMudar = recarregar;
    $("#lista_fornecedores").on("click", ".cl-acao:not([data-sem-permissao])", async function () {
        cotacaoAtual = obterCotacao();
        const f = fornecedorDe($(this).data("fornecedor"));
        if (!f || !cotacaoAtual) return;
        const acao = String($(this).data("acao-link"));
        if (acao === "revogar") return revogar(f);
        if (acao === "gerar") {
            const g = await obterLink(f, { forcar: true });
            if (g) { await aoMudar(); await mostrarLink(f, g); }
            return;
        }
        // WhatsApp Web: abre a janela já no clique (bloqueador de pop-up) e manda para o wa.me depois de gerar; pelo MaestriaTech Chat não abre nada
        const janela = acao === "whatsapp" && !viaXkeychat(cotacaoAtual) ? window.open("about:blank", "_blank") : null;
        const novo = !gerados.has(f.fornecedor);
        const g = await obterLink(f);
        if (!g) { if (janela) janela.close(); return; }
        if (acao === "copiar") {
            if (await copiarTexto(g.url)) { toastr["success"]("Link copiado. Cole no WhatsApp ou no e-mail do fornecedor."); await registrarEnvio(f, "C", ""); }
            else await mostrarLink(f, g);
            await aoMudar();
            return;
        }
        if (acao === "whatsapp") return enviarWhatsapp(f, g, janela);
        if (acao === "email") { if (novo) await aoMudar(); return enviarEmail(f, g); }
    });
}

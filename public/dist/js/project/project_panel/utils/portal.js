import { escapar, inteiro } from "../../../helpers/tela_inicial.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { avisoPermissao } from "../../../helpers/permissao.js";

/*
 * Projetos > Painel do projeto: card "Portal do cliente" (etapa 7a, ../api/docs/projetos/gestao_projetos_decisoes.md).
 * O cliente acompanha o projeto sem login pela página portal/<código> (App\Controllers\PortalCliente): tarefas marcadas
 * "Visível ao cliente", marcos, andamento e a conversa; aprova ou pede ajuste nas tarefas que pedem a aprovação dele.
 *
 *   Listar          GET  /projeto/:id/portal (links, sugestão do cliente, contagens e comentários do portal)
 *   Gerar link      POST project/project_panel/portal/:id { acao: 'gerar', nome, email, telefone, validade_dias }
 *   Enviar / copiar POST project/project_panel/portal/:id { acao: 'novo_codigo', link } (o código não fica guardado: um
 *                   código novo é gerado e o anterior deixa de abrir), depois { acao: 'whatsapp' | 'email' } ou wa.me /
 *                   mailto: + POST /projeto/:id/portal/links/:link/envio
 *   Renovar         POST /projeto/:id/portal/links/:link/renovar { validade_dias }
 *   Revogar         POST /projeto/:id/portal/links/:link/revogar
 *   Acessos         GET  /projeto/:id/portal/acessos?link=
 *   Responder       POST /projeto/:id/portal/comentarios { texto, tarefa? } (resposta visível ao cliente)
 *
 * Consultar: 1023.01 (o painel já exige); gerar, enviar, renovar, revogar e responder: 1023.08 (data-aviso-portal da
 * .tela: o botão continua visível e o clique mostra o caminho); a API confere de novo.
 */

const AZUL = "#1e1d3f";
const gerados = new Map(); // link -> resposta do gerar/novo_codigo (url, mensagem, whatsapp_url, xkeychat)
let projetoAtual = null;
let dados = null;
let ligado = false;

const urlBase = () => { try { return new URL(window.base_url || "/", location.href).pathname.replace(/\/$/, ""); } catch (e) { return ""; } };
const dataHoraBr = (d) => (/^\d{4}-\d{2}-\d{2}/.test(String(d || "")) ? `${String(d).slice(0, 10).split("-").reverse().join("/")} ${String(d).slice(11, 16)}`.trim() : "");
const dataBr = (d) => (/^\d{4}-\d{2}-\d{2}/.test(String(d || "")) ? String(d).slice(0, 10).split("-").reverse().join("/") : "");
const semPermissao = () => {
    const aviso = avisoPermissao("portal");
    return aviso ? ` data-sem-permissao="${escapar(aviso)}"` : "";
};
const botao = (acao, icone, rotulo, extra = "") => `<button type="button" class="ti-link-acao pp-portal-acao" data-acao-portal="${acao}"${extra}${semPermissao()}><i class="${icone} mr-1" aria-hidden="true"></i>${rotulo}</button>`;

async function postFront(corpo) {
    try {
        const r = await fetch(`${urlBase()}/project/project_panel/portal/${encodeURIComponent(projetoAtual)}`, {
            method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json", Accept: "application/json" }, body: JSON.stringify(corpo),
        });
        let d = {};
        try { d = await r.json(); } catch (e) { d = {}; }
        return { ok: r.ok, status: r.status, dados: d, mensagem: d.message || "" };
    } catch (e) {
        return { ok: false, status: 0, dados: {}, mensagem: "" };
    }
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

// ---------- Desenho ----------

function situacaoDoLink(l) {
    if (!l.ativo) {
        const quando = l.revogado_em ? ` em ${dataHoraBr(l.revogado_em)}${l.revogado_por ? ` por ${l.revogado_por}` : ""}` : "";
        return `<i class="fas fa-unlink mr-1" aria-hidden="true"></i>${escapar(l.situacao_nome || "Inativo")}${escapar(quando)}`;
    }
    const partes = [`<i class="fas fa-check-circle text-success mr-1" aria-hidden="true"></i>Ativo até ${escapar(dataBr(l.vale_ate))}`];
    if (l.ultimo_acesso) partes.push(`último acesso ${escapar(dataHoraBr(l.ultimo_acesso))} (${inteiro(l.acessos)} ${Number(l.acessos) === 1 ? "acesso" : "acessos"})`);
    else if (l.enviado_em) partes.push(`enviado em ${escapar(dataHoraBr(l.enviado_em))} (${escapar(l.enviado_canal_nome || "")}), ainda não aberto`);
    else partes.push("ainda não enviado");
    return partes.join(" · ");
}

function htmlLink(l) {
    const contato = [l.email, l.telefone].filter(Boolean).join(" · ");
    const id = ` data-link="${l.id}"`;
    const botoes = l.ativo
        ? [
            botao("whatsapp", "fab fa-whatsapp text-success", "WhatsApp", id),
            botao("email", "fas fa-envelope", "E-mail", id),
            botao("copiar", "fas fa-copy", "Copiar link", id),
            botao("renovar", "fas fa-calendar-plus", "Renovar", id),
            botao("revogar", "fas fa-unlink text-danger", "Revogar", id),
        ]
        : (l.situacao === "revogado" ? [] : [botao("renovar", "fas fa-calendar-plus", "Renovar", id)]);
    botoes.push(`<button type="button" class="ti-link-acao pp-portal-acao" data-acao-portal="acessos"${id}><i class="fas fa-history mr-1" aria-hidden="true"></i>Acessos</button>`);
    return `<div class="pp-portal-link${l.ativo ? "" : " inativo"}">
        <div class="pp-portal-pessoa"><strong>${escapar(l.nome)}</strong>${contato ? `<small>${escapar(contato)}</small>` : ""}<small>${situacaoDoLink(l)}</small>
            <small>Gerado em ${escapar(dataHoraBr(l.criado_em))}${l.criado_por ? ` por ${escapar(l.criado_por)}` : ""}</small></div>
        <div class="pp-portal-botoes">${botoes.join("")}</div>
    </div>`;
}

function htmlComentario(c) {
    const tarefa = c.titulo_tarefa ? `"${escapar(c.titulo_tarefa)}"` : "";
    const acao = c.tipo === "aprovacao" ? `aprovou ${tarefa ? `a tarefa ${tarefa}` : "a etapa"}`
        : c.tipo === "ajuste" ? `pediu ajuste ${tarefa ? `na tarefa ${tarefa}` : "na etapa"}`
        : `comentou ${tarefa ? `na tarefa ${tarefa}` : "no projeto"}`;
    const arquivos = c.arquivos ? ` · <i class="fas fa-paperclip" aria-hidden="true"></i> ${inteiro(c.arquivos)}` : "";
    const responder = c.cliente
        ? botao("responder", "fas fa-reply", "Responder", ` data-tarefa="${c.tarefa_id || ""}" data-onde="${escapar(c.titulo_tarefa || "")}"`)
        : "";
    return `<div class="pp-portal-comentario${c.cliente ? " cliente" : ""}">
        <small><strong>${escapar(c.autor || (c.cliente ? "Cliente" : "Equipe"))}</strong>${c.cliente ? " (cliente)" : " (equipe)"} ${acao} · ${escapar(dataHoraBr(c.data_hora))}${arquivos}</small>
        ${c.texto ? `<p>${escapar(c.texto)}</p>` : ""}
        ${responder ? `<div class="mt-1">${responder}</div>` : ""}
    </div>`;
}

function desenhar() {
    const corpo = $("#pp_portal");
    const resumo = [
        `<span><i class="fas fa-eye mr-1" aria-hidden="true"></i>${inteiro(dados.tarefas_visiveis)} ${Number(dados.tarefas_visiveis) === 1 ? "tarefa visível" : "tarefas visíveis"} ao cliente</span>`,
        `<span><i class="fas fa-hourglass-half mr-1" aria-hidden="true"></i>${inteiro(dados.aguardando_aprovacao)} aguardando a aprovação do cliente</span>`,
    ];
    const aviso = Number(dados.tarefas_visiveis) ? ""
        : '<p class="small text-muted">Nenhuma tarefa marcada como "Visível ao cliente": o portal mostra só o resumo do projeto e a conversa. Marque a opção no cadastro de cada tarefa.</p>';
    const links = (dados.links || []).length
        ? `<div class="pp-portal-links">${dados.links.map(htmlLink).join("")}</div>`
        : '<p class="small text-muted mb-0">Nenhum link gerado. Use "Gerar link" para cada pessoa do cliente que vai acompanhar o projeto (um link por pessoa).</p>';
    const comentarios = (dados.comentarios || []).length
        ? `<div class="pp-portal-comentarios"><h3>Conversa no portal <small class="text-muted">· mais recentes primeiro</small></h3>${dados.comentarios.map(htmlComentario).join("")}
            <div>${botao("responder", "fas fa-comment", "Escrever ao cliente", ' data-tarefa=""')}</div></div>`
        : `<div class="pp-portal-comentarios">${botao("responder", "fas fa-comment", "Escrever ao cliente", ' data-tarefa=""')}</div>`;
    corpo.html(`<div class="pp-portal-resumo">${resumo.join("")}</div>${aviso}${links}${comentarios}`);
}

/** Carrega o card do projeto (chamado pelo painel a cada projeto escolhido). */
export async function carregarPortal(projeto) {
    projetoAtual = Number(projeto) || null;
    if (!ligado) ligar();
    gerados.clear();
    const card = $("#pp_card_portal");
    if (!projetoAtual) { card.prop("hidden", true); return; }
    let r;
    try {
        const resp = await fetch(`${api_url}/projeto/${encodeURIComponent(projetoAtual)}/portal`, { headers });
        r = { ok: resp.ok, status: resp.status, dados: await resp.json().catch(() => ({})) };
    } catch (e) {
        r = { ok: false, status: 0, dados: {} };
    }
    if (projetoAtual !== Number(projeto)) return;
    card.prop("hidden", false);
    $("#pp_portal_gerar").attr("data-sem-permissao", avisoPermissao("portal") || null);
    if (!r.ok) {
        dados = null;
        const texto = r.status === 409 && r.dados.sem_portal ? r.dados.message
            : r.status === 403 ? (r.dados.message || "Sem permissão para consultar o portal deste projeto.")
            : "Não foi possível carregar o portal do cliente agora.";
        $("#pp_portal").html(`<p class="small text-muted mb-0"><i class="fas fa-${r.status === 403 ? "lock" : "info-circle"} mr-1" aria-hidden="true"></i>${r.status === 403 ? texto : escapar(texto)}</p>`);
        return;
    }
    dados = r.dados;
    desenhar();
}

const recarregar = () => carregarPortal(projetoAtual);
const linkDe = (id) => ((dados && dados.links) || []).find((l) => l.id === Number(id));

// ---------- Ações ----------

async function gerarLink() {
    if (!dados) return;
    const s = dados.sugestao || {};
    const v = dados.validade || { padrao: 90, maxima: 365 };
    const r = await Swal.fire({
        title: "Gerar link do portal", confirmButtonColor: AZUL, width: 560, showCancelButton: true,
        confirmButtonText: "Gerar link", cancelButtonText: "Voltar", focusConfirm: false,
        html: `<p class="small text-muted text-left">Um link por pessoa: cada uma tem o seu, com os acessos e as respostas registrados no nome dela.</p>
            <div class="text-left">
                <label for="ppl_nome" class="small mb-1 obrigatorio">Nome da pessoa</label>
                <input id="ppl_nome" class="form-control mb-2" maxlength="120" value="${escapar(s.nome || "")}">
                <label for="ppl_email" class="small mb-1">E-mail</label>
                <input id="ppl_email" type="email" class="form-control mb-2" maxlength="120" value="${escapar(s.email || "")}">
                <label for="ppl_telefone" class="small mb-1">Celular (WhatsApp)</label>
                <input id="ppl_telefone" type="tel" class="form-control mb-2" maxlength="20" value="${escapar(s.telefone || "")}">
                <label for="ppl_validade" class="small mb-1">Validade (dias)</label>
                <input id="ppl_validade" type="number" min="1" max="${v.maxima}" class="form-control" value="${v.padrao}">
                <p class="small text-muted mt-1 mb-0">Até ${v.maxima} dias. O link também se encerra ${v.dias_apos_fim || 30} dias depois de o projeto ser concluído ou cancelado.</p>
            </div>`,
        didOpen: (el) => el.querySelector("#ppl_nome").focus(),
        preConfirm: () => {
            const nome = document.getElementById("ppl_nome").value.trim();
            const email = document.getElementById("ppl_email").value.trim();
            const dias = Number(document.getElementById("ppl_validade").value);
            const pendencias = [];
            if (!nome) pendencias.push("Informe o nome da pessoa.");
            if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) pendencias.push("E-mail inválido.");
            if (!(dias >= 1 && dias <= v.maxima)) pendencias.push(`Validade: de 1 a ${v.maxima} dias.`);
            if (pendencias.length) { Swal.showValidationMessage(pendencias.join(" ")); return false; }
            return { nome, email, telefone: document.getElementById("ppl_telefone").value.trim(), validade_dias: dias };
        },
    });
    if (!r.isConfirmed) return;
    Swal.fire({ title: "Gerando…", allowOutsideClick: false, didOpen: () => Swal.showLoading() });
    const resp = await postFront({ acao: "gerar", ...r.value });
    Swal.close();
    if (!resp.ok) return avisarErroApi(resp, "Não foi possível gerar o link");
    const g = resp.dados;
    const id = Number((g.dados || {}).id);
    gerados.set(id, g);
    await recarregar();
    mostrarLink(id, g);
}

/** Código desta página para o link; sem ele, gera um novo (o anterior deixa de abrir), com confirmação. */
async function obterCodigo(l) {
    if (gerados.has(l.id)) return gerados.get(l.id);
    const r = await Swal.fire({
        icon: "question", title: "Gerar o código de novo?", confirmButtonColor: AZUL, showCancelButton: true,
        confirmButtonText: "Gerar e continuar", cancelButtonText: "Voltar",
        html: `Por segurança o link não fica guardado no sistema. Um código novo será gerado e <b>o link já enviado a ${escapar(l.nome)} deixará de abrir</b>. A validade e o histórico continuam.`,
    });
    if (!r.isConfirmed) return null;
    const resp = await postFront({ acao: "novo_codigo", link: l.id });
    if (!resp.ok) { await avisarErroApi(resp, "Não foi possível gerar o código"); return null; }
    gerados.set(l.id, resp.dados);
    return resp.dados;
}

async function registrarEnvio(id, canal, para) {
    const r = await api_requisicao("POST", `/projeto/${projetoAtual}/portal/links/${id}/envio`, { canal, para: para || "" });
    if (!r.ok) console.warn("Envio do link não registrado:", r.mensagem);
}

function mostrarLink(id, g) {
    const l = linkDe(id) || g.dados || {};
    return Swal.fire({
        icon: "success", title: `Link de ${escapar(l.nome || "")}`, confirmButtonColor: AZUL, width: 620, confirmButtonText: "Fechar",
        html: `<p class="small text-muted mb-2">Vale até ${escapar(dataBr(l.vale_ate || (g.dados || {}).vale_ate))}. Por segurança ele aparece só agora: envie por WhatsApp, e-mail ou copie.</p>
            <input type="text" class="form-control mb-2" id="ppl_url" readonly value="${escapar(g.url)}" aria-label="Link do portal">
            <div class="d-flex flex-wrap justify-content-center pp-portal-botoes">
                <button type="button" class="btn btn-light border" id="ppl_copiar"><i class="fas fa-copy mr-1"></i>Copiar</button>
                <button type="button" class="btn btn-light border" id="ppl_whatsapp"><i class="fab fa-whatsapp text-success mr-1"></i>${g.xkeychat ? "WhatsApp (MaestriaTech Chat)" : "WhatsApp Web"}</button>
                <button type="button" class="btn btn-light border" id="ppl_email"><i class="fas fa-envelope mr-1"></i>E-mail</button>
            </div>`,
        didOpen: (el) => {
            el.querySelector("#ppl_url").addEventListener("focus", (e) => e.target.select());
            el.querySelector("#ppl_copiar").addEventListener("click", async () => {
                if (await copiarTexto(g.url)) { toastr["success"]("Link copiado."); await registrarEnvio(id, "C", ""); }
                else toastr["warning"]("Não foi possível copiar: selecione o link e copie.");
            });
            el.querySelector("#ppl_whatsapp").addEventListener("click", () => { Swal.close(); enviarWhatsapp(l, g); });
            el.querySelector("#ppl_email").addEventListener("click", () => { Swal.close(); enviarEmail(l, g); });
        },
    });
}

async function enviarWhatsapp(l, g, janela = null) {
    if (!g.xkeychat) return abrirWhatsapp(l, g, janela || window.open("about:blank", "_blank"));
    if (janela && !janela.closed) janela.close();
    const r = await Swal.fire({
        icon: "question", title: "Enviar pelo MaestriaTech Chat", confirmButtonColor: AZUL, width: 620, showCancelButton: true,
        confirmButtonText: "Enviar", cancelButtonText: "Voltar",
        html: `<p class="text-left mb-2"><i class="fab fa-whatsapp text-success mr-1"></i>A mensagem vai pelo <b>MaestriaTech Chat</b> da empresa (fila de envios), sem abrir o WhatsApp.</p>
            <label for="ppl_celular" class="d-block text-left small mb-1">Celular de ${escapar(l.nome)}</label>
            <input type="tel" id="ppl_celular" class="form-control mb-2" maxlength="20" value="${escapar(l.telefone || "")}">
            <div class="text-left small text-muted mb-1">Mensagem</div>
            <div class="text-left border rounded p-2 small pp-portal-mensagem">${escapar(g.mensagem || "").replace(/\n/g, "<br>")}</div>`,
        preConfirm: () => {
            const v = document.getElementById("ppl_celular").value.trim();
            if (v.replace(/\D/g, "").length < 10) { Swal.showValidationMessage("Informe o celular com DDD."); return false; }
            return v;
        },
    });
    if (!r.isConfirmed) return;
    Swal.fire({ title: "Enviando…", allowOutsideClick: false, didOpen: () => Swal.showLoading() });
    const resp = await postFront({ acao: "whatsapp", link_id: l.id, link: g.url, para: r.value });
    Swal.close();
    if (resp.ok) { toastr["success"](resp.mensagem || "Link na fila de envio do MaestriaTech Chat.", "Sucesso"); return recarregar(); }
    if (resp.status === 409 && resp.dados.sem_xkeychat) {
        g.xkeychat = false;
        toastr["info"](resp.mensagem);
        return abrirWhatsapp(l, g, window.open("about:blank", "_blank"));
    }
    return avisarErroApi(resp, "Não foi possível enviar pelo MaestriaTech Chat");
}

async function abrirWhatsapp(l, g, janela) {
    if (janela && !janela.closed) janela.location.href = g.whatsapp_url;
    else window.open(g.whatsapp_url, "_blank", "noopener");
    if (!g.whatsapp) toastr["info"]("A pessoa não tem celular válido no link: escolha o contato no WhatsApp.");
    await registrarEnvio(l.id, "W", l.telefone || "");
    await recarregar();
}

async function enviarEmail(l, g) {
    const r = await Swal.fire({
        icon: "question", title: "Enviar o link por e-mail", input: "email", inputValue: l.email || "", inputLabel: `E-mail de ${l.nome}`,
        inputAttributes: { maxlength: 120, "aria-label": "E-mail da pessoa" }, confirmButtonColor: AZUL,
        showCancelButton: true, confirmButtonText: "Enviar", cancelButtonText: "Voltar", validationMessage: "Informe um e-mail válido.",
    });
    if (!r.isConfirmed) return;
    const para = String(r.value || "").trim();
    Swal.fire({ title: "Enviando…", allowOutsideClick: false, didOpen: () => Swal.showLoading() });
    const resp = await postFront({ acao: "email", link_id: l.id, link: g.url, para });
    Swal.close();
    if (resp.ok) { toastr["success"](resp.mensagem || "E-mail enviado.", "Sucesso"); return recarregar(); }
    if (resp.status === 422 && resp.dados.sem_smtp) {
        await Swal.fire({
            icon: "info", title: "Abrir no seu programa de e-mail", confirmButtonColor: AZUL, confirmButtonText: "Abrir",
            html: `${escapar(resp.mensagem)}<br><br>Vamos abrir o seu programa de e-mail com a mensagem pronta.`,
        });
        window.location.href = `mailto:${encodeURIComponent(para)}?subject=${encodeURIComponent(resp.dados.assunto || "Acompanhamento do projeto")}&body=${encodeURIComponent(resp.dados.corpo || g.mensagem)}`;
        await registrarEnvio(l.id, "E", para);
        return recarregar();
    }
    return avisarErroApi(resp, "Não foi possível enviar o e-mail");
}

async function renovar(l) {
    const v = dados.validade || { padrao: 90, maxima: 365 };
    const r = await Swal.fire({
        title: `Renovar o link de ${escapar(l.nome)}`, input: "number", inputValue: v.padrao, inputLabel: `Validade a partir de hoje (1 a ${v.maxima} dias)`,
        inputAttributes: { min: 1, max: v.maxima }, confirmButtonColor: AZUL, showCancelButton: true, confirmButtonText: "Renovar", cancelButtonText: "Voltar",
        text: "O mesmo link volta a valer (ou passa a valer por mais tempo); não é preciso enviar de novo.",
        inputValidator: (x) => (Number(x) >= 1 && Number(x) <= v.maxima ? null : `Validade: de 1 a ${v.maxima} dias.`),
    });
    if (!r.isConfirmed) return;
    const resp = await api_requisicao("POST", `/projeto/${projetoAtual}/portal/links/${l.id}/renovar`, { validade_dias: Number(r.value) });
    if (!resp.ok) return avisarErroApi(resp, "Não foi possível renovar");
    toastr["success"](resp.mensagem, "Sucesso");
    return recarregar();
}

async function revogar(l) {
    const r = await Swal.fire({
        icon: "warning", title: `Revogar o link de ${escapar(l.nome)}?`, confirmButtonColor: "#dc2626", showCancelButton: true,
        confirmButtonText: "Revogar", cancelButtonText: "Voltar",
        text: "A pessoa não poderá mais abrir o portal por esse link. O que ela já comentou e aprovou continua no projeto; para ela voltar a acompanhar, gere um link novo.",
    });
    if (!r.isConfirmed) return;
    const resp = await api_requisicao("POST", `/projeto/${projetoAtual}/portal/links/${l.id}/revogar`, {});
    if (!resp.ok) return avisarErroApi(resp, "Não foi possível revogar");
    gerados.delete(l.id);
    toastr["success"](resp.mensagem, "Sucesso");
    return recarregar();
}

async function verAcessos(l) {
    const resp = await api_requisicao("GET", `/projeto/${projetoAtual}/portal/acessos?link=${l.id}&limit=200`);
    if (!resp.ok) return avisarErroApi(resp, "Não foi possível listar os acessos");
    const linhas = (resp.dados.data || []).map((a) => `<tr><td class="text-nowrap">${escapar(dataHoraBr(a.data_hora))}</td><td>${escapar(a.acao_nome)}</td><td class="small text-muted">${escapar(a.ip || "")}</td></tr>`).join("");
    return Swal.fire({
        title: `Acessos de ${escapar(l.nome)}`, confirmButtonColor: AZUL, width: 640, confirmButtonText: "Fechar",
        html: linhas
            ? `<div class="pp-portal-acessos"><table class="table table-sm text-left mb-0"><thead><tr><th>Quando</th><th>O que fez</th><th>IP</th></tr></thead><tbody>${linhas}</tbody></table></div>`
            : "<p class=\"mb-0\">A pessoa ainda não abriu o portal.</p>",
    });
}

async function responder(tarefa, onde) {
    const r = await Swal.fire({
        title: "Escrever ao cliente", input: "textarea", confirmButtonColor: AZUL, showCancelButton: true, confirmButtonText: "Publicar", cancelButtonText: "Voltar",
        inputLabel: tarefa ? `Na tarefa "${onde}"` : "No projeto (aparece na conversa do portal)",
        inputAttributes: { maxlength: 4000, "aria-label": "Mensagem ao cliente" },
        text: "A mensagem aparece no portal para todas as pessoas do cliente com link ativo.",
        inputValidator: (x) => (String(x || "").trim() ? null : "Escreva a mensagem."),
    });
    if (!r.isConfirmed) return;
    const resp = await api_requisicao("POST", `/projeto/${projetoAtual}/portal/comentarios`, { texto: String(r.value).trim(), tarefa: tarefa || null });
    if (!resp.ok) return avisarErroApi(resp, "Não foi possível publicar");
    toastr["success"](resp.mensagem, "Sucesso");
    return recarregar();
}

function ligar() {
    ligado = true;
    $("#pp_portal_gerar").on("click", function () { if (!this.hasAttribute("data-sem-permissao")) gerarLink(); });
    $("#pp_portal").on("click", ".pp-portal-acao:not([data-sem-permissao])", async function () {
        const acao = String($(this).data("acao-portal"));
        if (acao === "responder") return responder(Number($(this).data("tarefa")) || null, String($(this).data("onde") || ""));
        const l = linkDe($(this).data("link"));
        if (!l) return;
        if (acao === "renovar") return renovar(l);
        if (acao === "revogar") return revogar(l);
        if (acao === "acessos") return verAcessos(l);
        // WhatsApp Web: abre a janela já no clique (bloqueador de pop-up); pelo MaestriaTech Chat não abre nada
        const conhecido = gerados.get(l.id);
        const janela = acao === "whatsapp" && !(conhecido && conhecido.xkeychat) ? window.open("about:blank", "_blank") : null;
        const g = await obterCodigo(l);
        if (!g) { if (janela) janela.close(); return; }
        if (acao === "copiar") {
            if (await copiarTexto(g.url)) { toastr["success"]("Link copiado. Cole no WhatsApp ou no e-mail da pessoa."); await registrarEnvio(l.id, "C", ""); await recarregar(); }
            else await mostrarLink(l.id, g);
            return;
        }
        if (acao === "whatsapp") return enviarWhatsapp(l, g, janela);
        if (acao === "email") return enviarEmail(l, g);
    });
}

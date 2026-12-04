import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { escapar, moeda, janela, falhou } from "../../../helpers/acoes_registro.js";
import { avisoPermissao } from "../../../helpers/permissao.js";
import { buscarColaborador, nomeColaborador } from "../../../helpers/buscas/colaborador.js";

/*
 * Aprovação de pagamentos por alçada (API /alcadas, motor em api/services/financeiro/alcada) na tela Pagamentos:
 * selo da situação (grade, cards, prévia e formulário) e o painel "Aprovação por alçada" (Mais ações), com a cadeia,
 * a dúvida em aberto, a trilha e as decisões (aprovar, reprovar, pendente, responder, reenviar e desfazer em 10 s).
 * Título fora da alçada (empresa sem a alçada ativa) não tem `alcada` e segue a aprovação antiga (115.16).
 */

export const SITUACOES_ALCADA = {
    A: ["A aprovar", "warning"],
    P: ["Pendente", "info"],
    R: ["Reprovado", "danger"],
    AP: ["Autorizado", "success"],
    X: ["Fora da alçada", "secondary"],
};
const ETAPAS = { A: ["Aguardando", "light border"], S: ["Aprovada", "success"], R: ["Reprovada", "danger"], D: ["Dispensada", "secondary"], C: ["Cancelada", "secondary"] };
const TRILHA = {
    ENTRADA: ["Entrou na aprovação", "fa-sign-in-alt", "bg-secondary"],
    REABERTO: ["Cadeia refeita", "fa-redo", "bg-secondary"],
    DISPENSADO: ["Nível dispensado", "fa-forward", "bg-secondary"],
    APROVOU: ["Aprovou", "fa-check", "bg-success"],
    REPROVOU: ["Reprovou", "fa-times", "bg-danger"],
    AUTORIZADO: ["Autorizado a pagar", "fa-check-double", "bg-success"],
    PENDENTE: ["Enviou uma dúvida (pendente)", "fa-question", "bg-info"],
    RESPONDEU: ["Respondeu a dúvida", "fa-reply", "bg-info"],
    DESFEZ: ["Desfez a ação", "fa-undo", "bg-warning"],
    FORA: ["Saiu da aprovação", "fa-sign-out-alt", "bg-secondary"],
};

const ORIGENS = { WEB: "Maestria ERP", APP: "aplicativo", WHATSAPP: "WhatsApp", DESKTOP: "SAX desktop" };

const dataHora = (d) => {
    const m = String(d || "").match(/^(\d{4})-(\d{2})-(\d{2})[ T]?(\d{2}:\d{2})?/);
    return m ? `${m[3]}/${m[2]}/${m[1]}${m[4] ? " " + m[4] : ""}` : "";
};
const agoraLocal = () => {
    const d = new Date();
    const p = (n) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
};

/** Situação vinda de GET /alcadas/situacoes (prévia) no mesmo formato da listagem de /contas_pagar. */
export function alcadaDaSituacao(x) {
    if (!x || !x.situacao) return null;
    const aguardando = ["A", "P"].includes(x.situacao);
    return {
        situacao: x.situacao,
        nivel_exigido: x.nivel_exigido || "",
        nivel_atual: aguardando ? x.nivel_atual || "" : "",
        prazo_sla: aguardando ? x.prazo_sla || null : null,
        prazo_vencido: aguardando && !!x.prazo_sla && x.prazo_sla < agoraLocal(),
        sem_aprovador: x.sem_aprovador === "S" || x.sem_aprovador === true,
    };
}

/** Selo da situação: "A aprovar · N1/N3", "Pendente", "Reprovado", "Autorizado", com prazo vencido e sem aprovador. */
export function seloAlcada(a) {
    if (!a || !a.situacao) return "";
    const [texto, cor] = SITUACOES_ALCADA[a.situacao] || [a.situacao, "secondary"];
    const niveis = ["A", "P"].includes(a.situacao) && (a.nivel_atual || a.nivel_exigido) ? ` · ${escapar(a.nivel_atual || "?")}/${escapar(a.nivel_exigido || "?")}` : "";
    const titulo = ["A", "P"].includes(a.situacao) ? `Aprovação por alçada: etapa ${a.nivel_atual || "?"} de ${a.nivel_exigido || "?"} (nível exigido)` : "Aprovação por alçada";
    return `<span class="badge badge-${cor}" title="${escapar(titulo)}"><i class="fas fa-sitemap mr-1"></i>${texto}${niveis}</span>`
        + (a.sem_aprovador ? ' <span class="badge badge-danger" title="O nível exigido não tem aprovador vigente">Sem aprovador</span>' : "")
        + (a.prazo_vencido ? ` <span class="badge badge-danger" title="Prazo de decisão: ${escapar(dataHora(a.prazo_sla))}"><i class="fas fa-clock mr-1"></i>Prazo vencido</span>` : "");
}

/** Linha secundária do selo: prazo de decisão (aguardando) ou a data da autorização. */
export function subtituloAlcada(a, t = {}) {
    if (!a) return "";
    if (["A", "P"].includes(a.situacao) && a.prazo_sla) return `decidir até ${dataHora(a.prazo_sla)}`;
    if (a.situacao === "AP" && t.data_aprovacao) return `em ${dataHora(t.data_aprovacao)}`;
    if (a.situacao === "R") return "volta ao Financeiro para corrigir e reenviar";
    return "";
}

// ---------- Painel "Aprovação por alçada" ----------

// Modal de busca (colaborador) aberto por cima do painel: fica na frente e devolve a rolagem ao fechar
$(document).on("show.bs.modal", "#modal-busca-padrao", function () {
    if (!$("#modal-acao-registro.alcada-painel").hasClass("show")) return;
    $(this).css("z-index", 1060);
    setTimeout(() => $(".modal-backdrop").last().css("z-index", 1055));
});
$(document).on("hidden.bs.modal", "#modal-busca-padrao", function () {
    $(this).css("z-index", "");
    if ($("#modal-acao-registro.alcada-painel").hasClass("show")) $("body").addClass("modal-open");
});

function indicadores(d) {
    const [texto, cor] = SITUACOES_ALCADA[d.situacao] || [d.situacao, "secondary"];
    const exigida = (d.etapas || []).slice(-1)[0];
    const atual = (d.etapas || []).find((e) => e.atual);
    const vencido = ["A", "P"].includes(d.situacao) && d.prazo_sla && d.prazo_sla < agoraLocal();
    return `
        <div class="pd-indicadores mb-3">
            <div class="pd-indicador"><small>Situação</small><strong><span class="badge badge-${cor}">${texto}</span></strong><small>ciclo ${escapar(d.ciclo || 1)}</small></div>
            <div class="pd-indicador"><small>Nível exigido</small><strong>${escapar(exigida ? exigida.nivel : "—")}</strong><small>${escapar(exigida ? exigida.nivel_nome || "" : "")}</small></div>
            <div class="pd-indicador"><small>Etapa atual</small><strong>${escapar(atual ? atual.nivel : "—")}</strong><small>${escapar(atual ? atual.nivel_nome || "" : d.situacao === "AP" ? "cadeia concluída" : "")}</small></div>
            ${["A", "P"].includes(d.situacao) && d.prazo_sla ? `<div class="pd-indicador${vencido ? " alerta" : ""}"><small>Prazo de decisão</small><strong>${dataHora(d.prazo_sla)}</strong><small>${vencido ? "vencido" : "no prazo"}</small></div>` : ""}
        </div>
        ${d.sem_aprovador === "S" || d.sem_aprovador === true ? `<div class="alert alert-warning py-2"><i class="fas fa-user-slash mr-1"></i>O nível exigido não tem aprovador vigente. Cadastre o aprovador em Financeiro &gt; Cadastros &gt; Alçadas de aprovação; a cadeia continua sozinha quando houver aprovador${d.situacao === "R" ? "" : " (ou reenvie o título)"}.</div>` : ""}
        ${d.reabrir === "S" ? '<div class="alert alert-info py-2">O título foi alterado: a cadeia será refeita na próxima sincronização.</div>' : ""}`;
}

function etapas(d) {
    const linhas = (d.etapas || []).map((e) => {
        const [texto, cor] = e.atual ? ["Aguardando decisão", "warning"] : ETAPAS[e.situacao] || [e.situacao, "secondary"];
        const decisao = e.decidido_por_nome || e.decidido_em
            ? `${escapar(e.decidido_por_nome || "")}<div class="grid-subtitulo">${dataHora(e.decidido_em)}</div>` : '<span class="grid-subtitulo">—</span>';
        const aprovadores = (e.aprovadores || []).map((a) => `<div>${escapar(a.nome || `Usuário ${a.usuario}`)}
            <span class="badge badge-light border">${a.plena ? "Plena" : "Compartilhada"}</span>${a.titular ? ' <span class="badge badge-light border" title="Substituindo o titular do nível">Substituto</span>' : ""}</div>`).join("");
        return `<tr${e.atual ? ' class="table-warning"' : ""}>
            <td class="text-nowrap"><strong>${escapar(e.nivel || "")}</strong><div class="grid-subtitulo">${escapar(e.nivel_nome || "")}</div></td>
            <td><span class="badge badge-${cor}">${texto}</span></td>
            <td>${decisao}</td>
            <td>${aprovadores || (e.situacao === "A" ? '<span class="text-danger small">Sem aprovador vigente</span>' : '<span class="grid-subtitulo">—</span>')}</td>
        </tr>`;
    });
    return `<h6 class="font-weight-bold">Cadeia de aprovação</h6>
        <div class="table-responsive"><table class="table table-sm grid-padrao mb-1"><thead><tr><th>Nível</th><th>Situação</th><th>Decidido por</th><th>Aprovadores</th></tr></thead>
        <tbody>${linhas.join("") || '<tr><td colspan="4" class="text-muted">Cadeia ainda não montada.</td></tr>'}</tbody></table></div>
        <p class="ajuda mt-0">Plena: o aprovador decide sozinho também as etapas abaixo do nível dele. Compartilhada: decide só a etapa do próprio nível.</p>`;
}

function pendencia(d) {
    const p = d.pendencia;
    if (!p) return "";
    return `<div class="alert ${p.vencida ? "alert-danger" : "alert-info"} mt-3">
        <div class="d-flex flex-wrap justify-content-between" style="gap:.5rem">
            <strong><i class="fas fa-question-circle mr-1"></i>Dúvida em aberto</strong>
            <span class="small">para ${escapar(p.destinatario_rotulo || "")} · responder até ${dataHora(p.prazo)}${p.vencida ? ' <span class="badge badge-danger">Prazo vencido</span>' : ""}</span>
        </div>
        <div class="mt-1" style="white-space:pre-line">${escapar(p.duvida)}</div>
        <div class="small mt-1">${escapar(p.criado_por_nome || "")} em ${dataHora(p.criado_em)}</div>
        ${d.pode_responder ? `
        <div class="form-group mt-2 mb-0">
            <label for="alc_resposta" class="obrigatorio">Resposta</label>
            <textarea id="alc_resposta" class="form-control" rows="2" maxlength="1000"></textarea>
            <div class="text-right mt-2"><button type="button" class="btn btn-primary btn-sm" data-alcada="responder"><i class="fas fa-reply mr-1"></i>Responder</button></div>
        </div>` : ""}
    </div>`;
}

function trilha(d) {
    const t = d.trilha || { integra: true, linhas: [] };
    const selo = t.integra
        ? '<span class="badge badge-success" title="Os registros conferem com a sequência de assinaturas (hash) gravada"><i class="fas fa-shield-alt mr-1"></i>Trilha íntegra</span>'
        : "";
    const alerta = t.integra ? "" : `<div class="alert alert-danger py-2"><i class="fas fa-exclamation-triangle mr-1"></i>A trilha deste título não confere com a sequência gravada${t.linha_divergente ? ` (a partir do registro ${escapar(t.linha_divergente)})` : ""}: algum registro foi alterado fora do sistema. Avise o suporte.</div>`;
    const itens = [...(t.linhas || [])].reverse().map((l) => {
        const [texto, icone, cor] = TRILHA[l.acao] || [l.acao, "fa-circle", "bg-secondary"];
        const det = l.detalhe && typeof l.detalhe === "object" ? l.detalhe : {};
        const extras = [
            l.nivel ? `nível ${escapar(l.nivel)}` : "",
            l.titular_nome ? `como substituto de ${escapar(l.titular_nome)}` : "",
            ORIGENS[l.origem] ? `pelo ${ORIGENS[l.origem]}` : "",
            det.destinatario ? `para ${escapar(det.destinatario)}` : "",
            det.prazo ? `prazo ${dataHora(det.prazo)}` : "",
            l.valor ? `valor ${moeda(l.valor)}` : "",
        ].filter(Boolean).join(" · ");
        return `<div>
            <i class="fas ${icone} ${cor}"></i>
            <div class="timeline-item">
                <span class="time"><i class="fas fa-clock"></i> ${dataHora(l.data_hora)}</span>
                <h3 class="timeline-header"><strong>${escapar(l.usuario_nome || "Sistema")}</strong> · ${texto}${l.assinado ? ' <span class="badge badge-light border">Assinado</span>' : ""}</h3>
                ${l.motivo || extras ? `<div class="timeline-body">${l.motivo ? `<div style="white-space:pre-line">${escapar(l.motivo)}</div>` : ""}${extras ? `<div class="grid-subtitulo">${extras}</div>` : ""}</div>` : ""}
            </div>
        </div>`;
    });
    return `<div class="d-flex flex-wrap justify-content-between align-items-center mt-3 mb-2" style="gap:.5rem"><h6 class="font-weight-bold mb-0">Trilha (mais recente primeiro)</h6>${selo}</div>
        ${alerta}
        ${itens.length ? `<div class="timeline mb-0">${itens.join("")}<div><i class="fas fa-flag bg-gray"></i></div></div>` : '<p class="text-muted mb-0">Nenhum registro na trilha.</p>'}`;
}

function acoes(d) {
    const avisoReenviar = avisoPermissao("reenviar");
    const podeReenviarSemPermissao = !!avisoReenviar && (d.situacao === "R" || d.sem_aprovador === "S" || d.sem_aprovador === true);
    const botoes = [];
    if (d.pode_decidir) {
        botoes.push('<button type="button" class="btn btn-primary" data-alcada="aprovar"><i class="fas fa-check mr-1"></i>Aprovar</button>');
        botoes.push('<button type="button" class="btn btn-outline-danger" data-alcada="form-reprovar"><i class="fas fa-times mr-1"></i>Reprovar</button>');
        if (d.situacao === "A") botoes.push('<button type="button" class="btn btn-outline-secondary" data-alcada="form-pendente"><i class="fas fa-question mr-1"></i>Pendente</button>');
    }
    if (d.pode_reenviar || podeReenviarSemPermissao) {
        botoes.push(`<button type="button" class="btn btn-outline-primary" ${avisoReenviar ? `data-sem-permissao="${escapar(avisoReenviar)}"` : 'data-alcada="reenviar"'}><i class="fas fa-paper-plane mr-1"></i>Reenviar para aprovação</button>`);
    }
    const explicacao = d.pode_decidir
        ? "Você é aprovador da etapa atual."
        : ["A", "P"].includes(d.situacao) ? "Só os aprovadores vigentes da etapa atual decidem (o supervisor não tem atalho)." : "";
    if (!botoes.length && !explicacao) return '<div id="alc_form"></div>';
    return `<div class="border-top pt-3 mt-3">
        <div class="d-flex flex-wrap align-items-center" style="gap:.5rem">${botoes.join("")}<span class="grid-subtitulo ml-1">${explicacao}</span></div>
        <div id="alc_form"></div>
    </div>`;
}

function formReprovar(motivos) {
    return `<div class="card card-body mt-3 mb-0">
        <label for="alc_motivo" class="obrigatorio">Motivo da reprovação</label>
        ${motivos.length ? `<div class="d-flex flex-wrap mb-2" style="gap:.35rem">${motivos.map((m) => `<button type="button" class="btn btn-sm btn-light border" data-motivo="${escapar(m.descricao)}">${escapar(m.descricao)}</button>`).join("")}</div>` : ""}
        <textarea id="alc_motivo" class="form-control" rows="3" maxlength="1000" placeholder="Explique o que o Financeiro precisa corrigir"></textarea>
        <div class="ajuda">O título volta ao Financeiro, que corrige e reenvia para aprovação.</div>
        <div class="campo-alerta d-none" id="alc_motivo_alerta">Escreva o motivo da reprovação.</div>
        <div class="text-right mt-2"><button type="button" class="btn btn-light border mr-1" data-alcada="cancelar-form">Cancelar</button><button type="button" class="btn btn-danger" data-alcada="reprovar"><i class="fas fa-times mr-1"></i>Reprovar</button></div>
    </div>`;
}

function formPendente(destinos) {
    return `<div class="card card-body mt-3 mb-0">
        <div class="form-group">
            <label for="alc_duvida" class="obrigatorio">Dúvida</label>
            <textarea id="alc_duvida" class="form-control" rows="3" maxlength="1000"></textarea>
        </div>
        <div class="form-row">
            <div class="form-group col-12 col-md-7">
                <label for="alc_destinatario" class="obrigatorio">Enviar para</label>
                <select id="alc_destinatario" class="form-control">
                    ${destinos.map((x) => `<option value="${escapar(x.codigo)}">${escapar(x.rotulo)}${x.pessoas > 1 ? ` (${x.pessoas} pessoas)` : ""}</option>`).join("")}
                    <option value="__pessoa">Outra pessoa…</option>
                </select>
            </div>
            <div class="form-group col-12 col-md-5">
                <label for="alc_prazo">Responder até</label>
                <input type="datetime-local" id="alc_prazo" class="form-control">
                <div class="ajuda">Em branco: o prazo padrão da empresa.</div>
            </div>
        </div>
        <div class="ajuda mt-0">O prazo de decisão continua correndo; quem recebe a dúvida é avisado no sino.</div>
        <div class="text-right mt-2"><button type="button" class="btn btn-light border mr-1" data-alcada="cancelar-form">Cancelar</button><button type="button" class="btn btn-primary" data-alcada="pendente"><i class="fas fa-question mr-1"></i>Enviar dúvida</button></div>
    </div>`;
}

let motivosCache = null;
async function motivosReprovacao() {
    if (motivosCache) return motivosCache;
    const r = await api_requisicao("GET", "/alcadas/motivos?ativo=S");
    motivosCache = r.ok && r.dados && Array.isArray(r.dados.data) ? r.dados.data : [];
    return motivosCache;
}

/** Aviso com "Desfazer" e contagem regressiva até desfazer_ate (a API aceita em até 10 s). */
function avisoDesfazer(codigo, texto, ate, aoMudar) {
    let segundos = 10;
    if (ate) {
        const limite = new Date(String(ate).replace(" ", "T")).getTime();
        const resto = Math.round((limite - Date.now()) / 1000);
        if (resto >= 1 && resto <= 12) segundos = resto;
    }
    const id = `alc_desfazer_${Date.now()}`;
    const $t = toastr["success"](`${escapar(texto)}<div class="mt-2"><button type="button" class="btn btn-sm btn-light" id="${id}"><i class="fas fa-undo mr-1"></i>Desfazer (<span>${segundos}</span> s)</button></div>`, "", {
        timeOut: segundos * 1000, extendedTimeOut: 0, progressBar: true, closeButton: true, tapToDismiss: false,
    });
    const intervalo = setInterval(() => {
        segundos -= 1;
        if (segundos <= 0) { clearInterval(intervalo); $(`#${id}`).prop("disabled", true); return; }
        $(`#${id} span`).text(segundos);
    }, 1000);
    $(document).off("click.alcDesfazer").on("click.alcDesfazer", `#${id}`, async function () {
        $(this).prop("disabled", true);
        clearInterval(intervalo);
        const r = await api_requisicao("POST", `/alcadas/titulos/${encodeURIComponent(codigo)}/desfazer`, {});
        if ($t) toastr.clear($t);
        if (!r.ok) return avisarErroApi(r, "Não foi possível desfazer");
        toastr["info"]("Ação desfeita.");
        aoMudar();
    });
}

/**
 * Abre o painel da aprovação por alçada do título. aoAlterar(codigo) é chamado depois de cada ação (recarregar a linha
 * da grade e a prévia).
 */
export function abrirAlcada(codigo, { subtitulo = "", aoAlterar = null } = {}) {
    const $m = janela("Aprovação por alçada", subtitulo || `Título ${escapar(codigo)}`, "modal-lg");
    $m.addClass("alcada-painel");
    let dados = null;
    let pessoa = null;

    async function carregar() {
        const r = await api_requisicao("GET", `/alcadas/titulos/${encodeURIComponent(codigo)}`);
        if (!r.ok) return falhou($m, r);
        dados = r.dados;
        if (!dados || !dados.na_alcada) {
            $m.find(".modal-body").html('<p class="text-muted mb-0">Este título não está na aprovação por alçada: vale a aprovação do pagamento (115.16).</p>');
            return dados;
        }
        $m.find(".modal-body").html(`${indicadores(dados)}${etapas(dados)}${pendencia(dados)}${acoes(dados)}${trilha(dados)}`);
        return dados;
    }

    const depois = async (texto) => {
        const d = await carregar();
        if (aoAlterar) aoAlterar(codigo);
        if (d && d.desfazer_ate) avisoDesfazer(codigo, texto, d.desfazer_ate, async () => { await carregar(); if (aoAlterar) aoAlterar(codigo); });
        else toastr["success"](texto);
    };

    async function enviar(acao, corpo, texto) {
        const r = await api_requisicao("POST", `/alcadas/titulos/${encodeURIComponent(codigo)}/${acao}`, corpo);
        if (!r.ok) {
            avisarErroApi(r, "Não foi possível concluir");
            // 409 (cadeia refeita, já decidido): mostra a situação nova
            if (r.status === 409) { await carregar(); if (aoAlterar) aoAlterar(codigo); }
            return false;
        }
        await depois(texto);
        return true;
    }

    $m.on("click", "[data-alcada]", async function () {
        const acao = $(this).data("alcada");
        const $form = $m.find("#alc_form");
        if (acao === "cancelar-form") return $form.empty();
        if (acao === "aprovar") {
            $(this).prop("disabled", true);
            if (!(await enviar("aprovar", { origem: "WEB" }, `Título ${codigo} aprovado.`))) $(this).prop("disabled", false);
            return;
        }
        if (acao === "form-reprovar") {
            $form.html(formReprovar(await motivosReprovacao()));
            return $form.find("#alc_motivo").trigger("focus");
        }
        if (acao === "reprovar") {
            const motivo = String($form.find("#alc_motivo").val() || "").trim();
            $form.find("#alc_motivo_alerta").toggleClass("d-none", !!motivo);
            if (!motivo) return $form.find("#alc_motivo").trigger("focus");
            return enviar("reprovar", { motivo, origem: "WEB" }, `Título ${codigo} reprovado.`);
        }
        if (acao === "form-pendente") {
            const r = await api_requisicao("GET", `/alcadas/titulos/${encodeURIComponent(codigo)}/destinatarios`);
            pessoa = null;
            $form.html(formPendente(r.ok && Array.isArray(r.dados) ? r.dados : []));
            return $form.find("#alc_duvida").trigger("focus");
        }
        if (acao === "pendente") {
            const duvida = String($form.find("#alc_duvida").val() || "").trim();
            let destinatario = String($form.find("#alc_destinatario").val() || "");
            if (destinatario === "__pessoa") destinatario = pessoa ? `U:${pessoa.codigo}` : "";
            const pendentes = [!duvida ? "Dúvida" : "", !destinatario ? "Enviar para (escolha a pessoa)" : ""].filter(Boolean);
            if (pendentes.length) {
                await Swal.fire({ icon: "warning", title: "Preencha os campos", html: pendentes.map((p) => `- ${escapar(p)}`).join("<br>") });
                return $form.find(!duvida ? "#alc_duvida" : "#alc_destinatario").trigger("focus");
            }
            const prazo = String($form.find("#alc_prazo").val() || "").replace("T", " ").slice(0, 16);
            return enviar("pendente", { duvida, destinatario, ...(prazo ? { prazo } : {}), origem: "WEB" }, `Dúvida do título ${codigo} enviada.`);
        }
        if (acao === "responder") {
            const resposta = String($m.find("#alc_resposta").val() || "").trim();
            if (!resposta) return $m.find("#alc_resposta").trigger("focus");
            return enviar("responder", { resposta, origem: "WEB" }, "Resposta enviada ao aprovador.");
        }
        if (acao === "reenviar") {
            const c = await Swal.fire({
                icon: "question", title: "Reenviar para aprovação?", input: "textarea", inputLabel: "Observação (opcional)",
                inputAttributes: { maxlength: 1000 }, text: "A cadeia é montada de novo, a partir do primeiro nível.",
                showCancelButton: true, confirmButtonText: "Reenviar", cancelButtonText: "Cancelar",
            });
            if (!c.isConfirmed) return;
            const r = await api_requisicao("POST", `/alcadas/titulos/${encodeURIComponent(codigo)}/reenviar`, { motivo: String(c.value || "").trim(), origem: "WEB" });
            if (!r.ok) return avisarErroApi(r, "Não foi possível reenviar");
            toastr["success"](`Título ${codigo} reenviado para aprovação.`);
            await carregar();
            if (aoAlterar) aoAlterar(codigo);
        }
    });
    $m.on("click", "[data-motivo]", function () {
        $m.find("#alc_motivo").val($(this).data("motivo")).trigger("focus");
        $m.find("#alc_motivo_alerta").addClass("d-none");
    });
    $m.on("change", "#alc_destinatario", function () {
        if ($(this).val() !== "__pessoa") return;
        const $sel = $(this);
        buscarColaborador({
            titulo: "Enviar a dúvida para",
            aoSelecionar: (r) => {
                pessoa = r;
                $sel.find('option[value="__pessoa"]').text(`Outra pessoa: ${nomeColaborador(r)}`);
            },
        });
    });

    carregar();
    return $m;
}

import { consultarApi } from "../../helpers/api/consulta.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { escapar, dataBr } from "../../helpers/acoes_registro.js";

/*
 * Google Agenda da Agenda (GET/POST/DELETE /agenda/google): o quadro com a conta Google do próprio usuário (conectar,
 * sincronizar agora, desconectar) e os eventos do Google no calendário (cinza, só leitura; na agenda dos outros só
 * "Ocupado"). Só aparece com a integração "Google Agenda" ativada na Loja de integrações.
 */

let aoMudar = () => {};
const avisados = new Set();

function quadro(s) {
    const c = s.conta;
    if (!s.configurada) {
        return '<p class="ajuda mb-0">A ligação com o Google ainda não foi configurada no servidor. Avise o suporte da MaestriaTech.</p>';
    }
    if (!c) {
        return `<p class="small text-muted mb-2">Mande os seus compromissos para o Google Agenda e veja aqui os horários ocupados por lá.</p>
            <button type="button" class="btn btn-sm btn-outline-secondary btn-block" id="btnGoogleConectar"><i class="fab fa-google mr-1"></i> Conectar com o Google</button>`;
    }
    if (c.situacao === "E") {
        return `<div class="campo-alerta small mb-2"><i class="fas fa-exclamation-triangle mr-1"></i>${escapar(c.erro || "A autorização do Google expirou ou foi revogada.")}</div>
            <button type="button" class="btn btn-sm btn-primary btn-block" id="btnGoogleConectar"><i class="fab fa-google mr-1"></i> Conectar de novo</button>
            <button type="button" class="btn btn-sm btn-link btn-block text-danger" id="btnGoogleDesconectar">Desconectar</button>`;
    }
    return `<div class="d-flex align-items-center mb-1"><span class="badge badge-success mr-2">Conectado</span><span class="small text-truncate" title="${escapar(c.email)}">${escapar(c.email || "Conta Google")}</span></div>
        <div class="small text-muted mb-2">${c.ultima_sincronizacao ? `Sincronizado em ${escapar(dataBr(c.ultima_sincronizacao))}` : "Sincronizando…"}</div>
        ${c.erro ? `<div class="campo-alerta small mb-2">${escapar(c.erro)}</div>` : ""}
        <div class="d-flex" style="gap:.4rem">
            <button type="button" class="btn btn-sm btn-outline-secondary flex-fill" id="btnGoogleSincronizar"><i class="fas fa-sync-alt mr-1"></i> Sincronizar</button>
            <button type="button" class="btn btn-sm btn-outline-danger" id="btnGoogleDesconectar" title="Desconectar o Google Agenda"><i class="fas fa-unlink"></i></button>
        </div>
        <p class="ajuda mt-2 mb-0">Os compromissos vão para o Google a cada gravação e a cada 5 minutos. Altere sempre pelo Maestria ERP: o que for mudado no Google volta ao que está aqui.</p>`;
}

async function carregar() {
    const r = await consultarApi("/agenda/google");
    if (!r.ok || !r.dados || !r.dados.ativa) { $("#card_google").prop("hidden", true); return; }
    $("#card_google").prop("hidden", false);
    $("#painel_google").html(quadro(r.dados));
}

async function conectar() {
    const $b = $("#btnGoogleConectar").prop("disabled", true);
    const r = await api_requisicao("POST", "/agenda/google/conectar", { retorno: `${window.base_url}/general/agenda` });
    $b.prop("disabled", false);
    if (!r.ok) { avisarErroApi(r, "Conectar o Google Agenda"); return; }
    window.location.href = r.dados.url;
}

async function sincronizar() {
    const $b = $("#btnGoogleSincronizar").prop("disabled", true);
    const r = await api_requisicao("POST", "/agenda/google/sincronizar", {});
    $b.prop("disabled", false);
    if (!r.ok) { avisarErroApi(r, "Sincronizar o Google Agenda"); carregar(); return; }
    toastr["success"](r.dados.message);
    carregar();
    aoMudar();
}

async function desconectar() {
    const ok = await Swal.fire({
        icon: "warning", title: "Desconectar o Google Agenda", showCancelButton: true, confirmButtonText: "Desconectar", cancelButtonText: "Voltar", confirmButtonColor: "#d33",
        html: "Os compromissos deixam de ir para o Google e os eventos do Google deixam de aparecer aqui.",
        input: "checkbox", inputValue: 0, inputPlaceholder: "Apagar também do Google os compromissos que o Maestria ERP mandou para lá",
    });
    if (!ok.isConfirmed) return;
    const r = await api_requisicao("DELETE", `/agenda/google${ok.value ? "?apagar=S" : ""}`);
    if (!r.ok) { avisarErroApi(r, "Desconectar o Google Agenda"); return; }
    toastr["success"](r.dados.message);
    carregar();
    aoMudar();
}

/** Eventos do Google da resposta de GET /agenda para o calendário (e o aviso de quem não pôde ser lido). */
export function eventosGoogle(dados, varios) {
    (dados.avisos_google || []).forEach((a) => {
        if (avisados.has(a.colaborador)) return;
        avisados.add(a.colaborador);
        toastr["warning"](`Não foi possível ler o Google Agenda de ${a.colaborador_nome || a.colaborador}: ${a.mensagem}`);
    });
    return (dados.google || []).map((g, i) => ({
        id: `google-${i}`, title: `${g.titulo}${varios ? ` · ${g.colaborador_nome}` : ""}`, start: g.inicio, end: g.fim,
        classNames: ["evento-google"], editable: false, extendedProps: { google: g },
    }));
}

export function abrirEventoGoogle(g) {
    Swal.fire({
        icon: "info", title: escapar(g.titulo),
        html: `${escapar(g.colaborador_nome)}<br>${escapar(dataBr(g.inicio.replace("T", " ")))} até ${escapar(dataBr(g.fim.replace("T", " ")))}
            <p class="small text-muted mt-3 mb-0">Evento do Google Agenda, só para leitura no Maestria ERP. Para mudar, abra o Google Agenda.</p>`,
    });
}

export function iniciarGoogle({ recarregar }) {
    aoMudar = recarregar || aoMudar;
    $("#painel_google").on("click", "#btnGoogleConectar", conectar);
    $("#painel_google").on("click", "#btnGoogleSincronizar", sincronizar);
    $("#painel_google").on("click", "#btnGoogleDesconectar", desconectar);
    // volta da autorização no Google (?google=ok|erro&mensagem=...)
    const q = new URLSearchParams(window.location.search);
    if (q.get("google")) {
        const mensagem = q.get("mensagem") || "";
        if (q.get("google") === "ok") toastr["success"](mensagem || "Google Agenda conectado.");
        else Swal.fire({ icon: "error", title: "Google Agenda", text: mensagem || "Não foi possível conectar." });
        q.delete("google"); q.delete("mensagem");
        window.history.replaceState(null, "", `${window.location.pathname}${q.toString() ? `?${q}` : ""}`);
        setTimeout(() => aoMudar(), 2500); // a primeira sincronização roda em segundo plano
    }
    carregar();
}

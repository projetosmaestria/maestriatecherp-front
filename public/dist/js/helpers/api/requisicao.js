import { showSpinner, hideSpinner } from "../form.js";

/*
 * Requisição à API que devolve o status e a mensagem da própria API, para a tela exibir o motivo
 * (403 com o caminho da permissão, 409 com os vínculos que impedem a exclusão, 422 com os campos a corrigir).
 * Com { silencioso: true } não mostra o "carregando" da tela toda (ações em sequência com progresso próprio).
 * Os helpers post/put/delete devolvem só "HTTP error: <status>" e continuam valendo para as telas antigas.
 */
async function api_requisicao(metodo, endpoint, corpo = null, { silencioso = false } = {}) {
    if (!silencioso) showSpinner();
    try {
        const resposta = await fetch(api_url + endpoint, {
            method: metodo,
            headers: headers,
            body: corpo === null ? undefined : JSON.stringify(corpo),
        });
        const dados = await resposta.json().catch(() => null);
        const mensagem = (dados && (dados.message || dados.erro)) || "";
        return { ok: resposta.ok, status: resposta.status, dados, mensagem: typeof mensagem === "string" ? mensagem : "" };
    } catch (erro) {
        console.error(erro);
        return { ok: false, status: 0, dados: null, mensagem: "" };
    } finally {
        if (!silencioso) hideSpinner();
    }
}

const escaparTexto = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const detalheTecnico = (resultado) => (resultado.mensagem
    ? `<p class="text-muted small mb-0 mt-2">Detalhe: ${escaparTexto(resultado.mensagem)} (HTTP ${resultado.status})</p>`
    : `<p class="text-muted small mb-0 mt-2">HTTP ${resultado.status}</p>`);

/**
 * Exibe o erro devolvido por api_requisicao no padrão das telas (Swal).
 * 403/409/422 mostram o texto da API (já escrito para o usuário: caminho da permissão, vínculos, campos;
 * só o 403 como HTML, os demais como texto, pois podem trazer nomes digitados pelo usuário);
 * os demais usam mensagens amigáveis, com o detalhe técnico pequeno embaixo quando houver.
 */
function avisarErroApi(resultado, titulo) {
    const codigo = resultado.dados && resultado.dados.codigo;
    if (resultado.status === 401 && codigo === "aplicacao_nao_autorizada") {
        return Swal.fire({
            icon: "error",
            title: "Acesso ao servidor não liberado",
            html: "Este acesso ao Maestria ERP não está liberado no servidor. Avise o suporte." + detalheTecnico(resultado),
            confirmButtonColor: "#06afa8",
            confirmButtonText: "Entendi",
        });
    }
    if (resultado.status === 401) {
        return Swal.fire({
            icon: "warning",
            title: "Sessão expirada",
            text: "Sua sessão expirou. Entre novamente para continuar.",
            confirmButtonColor: "#06afa8",
            confirmButtonText: "Entrar novamente",
            showCancelButton: true,
            cancelButtonText: "Agora não",
        }).then((r) => {
            if (r.isConfirmed) location.href = (window.base_url || "") + "/auth/logout";
        });
    }
    if (resultado.status === 403 && resultado.dados && resultado.dados.licenca === false) {
        // Recurso não contratado (ex.: Apuração assistida da CBS): não é falta de permissão do usuário
        return Swal.fire({
            icon: "info",
            title: "Recurso não contratado",
            text: resultado.mensagem || "Este recurso não está contratado para a sua empresa. Fale com a MaestriaTech para contratar.",
            confirmButtonColor: "#1e1d3f",
            confirmButtonText: "Entendi",
        });
    }
    if (resultado.status === 403) {
        return Swal.fire({
            icon: "error",
            title: "Acesso Negado",
            html: resultado.mensagem || "Você não tem permissão para esta ação.",
            confirmButtonColor: "#06afa8",
            confirmButtonText: "Entendi",
        });
    }
    if (resultado.status === 409 || resultado.status === 422) {
        const erros = resultado.dados && Array.isArray(resultado.dados.erros) ? resultado.dados.erros.filter((e) => typeof e === "string") : [];
        if (erros.length && resultado.mensagem.includes("<br>")) {
            // Lista de pendências (ex.: "Corrija antes de finalizar"): monta a lista escapada em vez de mostrar o <br> como texto
            const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
            const cabecalho = String(resultado.mensagem || "Revise os dados e tente novamente.").split("<br>")[0];
            return Swal.fire({ icon: "warning", title: titulo, html: esc(cabecalho) + "<ul style=\"text-align:left;margin:.5rem 0 0\">" + erros.map((e) => "<li>" + esc(e) + "</li>").join("") + "</ul>" });
        }
        return Swal.fire({ icon: "warning", title: titulo, text: resultado.mensagem || "Revise os dados e tente novamente." });
    }
    // Servidor fora do ar: nada chegou (status 0), o proxy respondeu sem JSON ou o front avisou { fora_do_ar }
    const foraDoAr = resultado.status === 0 || (resultado.dados && resultado.dados.fora_do_ar)
        || (!resultado.dados && [502, 503, 504].includes(resultado.status));
    if (foraDoAr) {
        const texto = navigator.onLine === false
            ? "Você está sem internet. Os dados continuam na tela; confira a conexão e tente novamente."
            : "O servidor da empresa está fora do ar ou sem acesso. Os dados continuam na tela; tente novamente em instantes ou entre em contato com o suporte.";
        return Swal.fire({ icon: "error", title: titulo, text: texto });
    }
    if (resultado.status === 404) {
        return Swal.fire({ icon: "warning", title: titulo, text: resultado.mensagem || "Registro não encontrado. Ele pode ter sido excluído por outra pessoa." });
    }
    if (resultado.status === 502) {
        return Swal.fire({ icon: "error", title: titulo, text: resultado.mensagem || "Um serviço externo não respondeu. Tente novamente em instantes." });
    }
    return Swal.fire({
        icon: "error",
        title: titulo,
        html: "Ocorreu um erro no servidor. Os dados continuam na tela; tente novamente e, se repetir, avise o suporte." + detalheTecnico(resultado),
    });
}

export { api_requisicao, avisarErroApi };

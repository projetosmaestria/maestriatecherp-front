import { api_get } from "../../../helpers/api/get.js";

/*
 * Peças comuns da listagem e do formulário de feriados.
 */

const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const dataBr = (iso) => (/^\d{4}-\d{2}-\d{2}/.test(iso || "") ? iso.slice(0, 10).split("-").reverse().join("/") : "—");

/**
 * Feriado pedagógico (dia sem aula) ou da turma: ao gravar ou excluir, a API recalcula a pré-pauta das turmas afetadas
 * (recalculo: { turmas: [{ codigo, descricao, termino_antes, termino, geradas }], avisos }). Mostra o que mudou.
 */
export async function mostrarRecalculo(recalculo) {
    const turmas = (recalculo && recalculo.turmas) || [];
    const avisos = (recalculo && recalculo.avisos) || [];
    if (!turmas.length && !avisos.length) return;
    await Swal.fire({
        icon: avisos.length ? "warning" : "info",
        title: "Pré-pauta das turmas recalculada",
        html: `${turmas.length ? `<p class="mb-2">As aulas previstas destas turmas foram geradas de novo:</p>
            <ul class="text-left mb-2">${turmas.map((t) => `<li><b>${esc(t.descricao)}</b>: ${Number(t.geradas) || 0} aula(s) prevista(s)${t.termino_antes !== t.termino ? `; término ${dataBr(t.termino_antes)} → ${dataBr(t.termino)}` : `; término ${dataBr(t.termino)}`}</li>`).join("")}</ul>` : ""}
            ${avisos.length ? `<div class="alert alert-warning text-left mb-0"><ul class="mb-0 pl-3">${avisos.map((a) => `<li>${esc(a)}</li>`).join("")}</ul></div>` : ""}`,
    });
}

/** Empresas (filiais) liberadas ao usuário: [{ filial, nome, cidade, uf }]. */
export async function carregarEmpresas() {
    const resposta = await api_get("/feriado/empresas", {}).catch(() => null);
    return resposta && Array.isArray(resposta.data) ? resposta.data : [];
}

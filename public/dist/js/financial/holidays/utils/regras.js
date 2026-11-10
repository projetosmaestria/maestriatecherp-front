import { api_get } from "../../../helpers/api/get.js";

/*
 * Peças comuns da listagem e do formulário de feriados.
 */

/** Feriado do Pedagógico (com turma ou marcado como pedagógico): só o desktop altera e exclui. */
export function avisarSoDesktop() {
    Swal.fire({
        icon: "info",
        title: "Feriado do Pedagógico",
        html: "Este feriado é de turmas do Pedagógico. Altere ou exclua pelo <b>SAX desktop</b>, que recalcula a pré-pauta das aulas.",
    });
}

/** Empresas (filiais) liberadas ao usuário: [{ filial, nome, cidade, uf }]. */
export async function carregarEmpresas() {
    const resposta = await api_get("/feriado/empresas", {}).catch(() => null);
    return resposta && Array.isArray(resposta.data) ? resposta.data : [];
}

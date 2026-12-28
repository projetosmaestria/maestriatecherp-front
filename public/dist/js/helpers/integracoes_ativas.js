import { api_requisicao } from "./api/requisicao.js";

/*
 * Integrações ligadas em alguma empresa liberada ao usuário (GET /integracoes/ativas), consultadas uma vez por página.
 *   integracaoLigada("mercos").then((sim) => ...)
 */

let consulta = null;

export function integracoesAtivas() {
    if (!consulta) consulta = api_requisicao("GET", "/integracoes/ativas", null, { silencioso: true }).then((r) => (r.ok && r.dados.data) || []).catch(() => []);
    return consulta;
}

export const integracaoLigada = (chave) => integracoesAtivas().then((lista) => lista.some((i) => i.chave === chave && (i.empresas || []).some((e) => e.ligada !== false)));

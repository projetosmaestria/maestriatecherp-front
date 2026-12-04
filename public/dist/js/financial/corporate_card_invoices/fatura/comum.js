import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { escapar } from "../utils/listagem.js";

/*
 * Peças comuns da tela da fatura: aviso de erro da API com a lista (409/422 trazem `erros`), número digitado e as
 * listas de contas e planos (tiradas dos catálogos de filtro da própria API, sem endpoint novo).
 */

/** 409/422 com a lista de problemas da API numa mensagem só; os demais pelo aviso padrão (403 com o caminho...). */
export function avisarErro(r, titulo) {
    const lista = r && r.dados && Array.isArray(r.dados.erros) ? r.dados.erros.filter((e) => e && e !== r.mensagem) : [];
    if ((r.status === 409 || r.status === 422) && lista.length) {
        return Swal.fire({
            icon: "warning",
            title: titulo,
            html: `<p class="text-left">${escapar(r.mensagem)}</p><ul class="text-left small mb-0">${lista.map((e) => `<li>${escapar(e)}</li>`).join("")}</ul>`,
            confirmButtonColor: "#06afa8",
            confirmButtonText: "Entendi",
        });
    }
    return avisarErroApi(r, titulo);
}

/** "1.234,56" -> 1234.56 */
export function numeroDigitado(texto) {
    const limpo = String(texto ?? "").trim().replace(/[^\d,.-]/g, "");
    if (!limpo) return 0;
    return parseFloat(limpo.includes(",") ? limpo.replace(/\./g, "").replace(",", ".") : limpo) || 0;
}
export const valorTexto = (v) => (Number(v) || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const hoje = () => new Date().toLocaleDateString("sv-SE");

let opcoes = null;
/** { contas: [{valor, texto}], planos: [{valor, texto}] } — contas bancárias e planos de lançamento. */
export async function carregarOpcoes() {
    if (opcoes) return opcoes;
    const [cartoes, compras] = await Promise.all([
        api_requisicao("GET", "/cartao_corporativo/filtros"),
        api_requisicao("GET", "/cartao_corporativo/compras/filtros"),
    ]);
    const lista = (r, campo) => ((r.ok && r.dados && r.dados.campos) || []).find((c) => c.campo === campo)?.opcoes || [];
    opcoes = { contas: lista(cartoes, "conta"), planos: lista(compras, "plano") };
    return opcoes;
}

export const opcoesHtml = (lista, selecionado, vazio) => `${vazio !== undefined ? `<option value="">${escapar(vazio)}</option>` : ""}${lista
    .map((o) => `<option value="${escapar(o.valor)}"${String(o.valor) === String(selecionado ?? "") ? " selected" : ""}>${escapar(o.texto)}</option>`).join("")}`;

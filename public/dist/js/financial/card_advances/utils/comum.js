import { avisarErroApi } from "../../../helpers/api/requisicao.js";
import { escapar } from "../../../helpers/acoes_registro.js";

/*
 * Peças comuns da listagem e do formulário da antecipação de cartões.
 *   seloSituacao(a)             selo "Em aberto" / "Efetuada"
 *   avisarProblemas(r, titulo)  erro da API; 409/422 com a lista de problemas (`erros`)
 *   numero(v, casas)            número no formato brasileiro, sem "R$"
 *   lerValor(texto)             "1.234,56" -> 1234.56 (vazio = 0; inválido = NaN)
 */

export const seloSituacao = (a) => (a.situacao === "B"
    ? '<span class="badge badge-success">Efetuada</span>'
    : '<span class="badge badge-warning">Em aberto</span>');

export function avisarProblemas(r, titulo) {
    const itens = (r.dados && r.dados.erros) || [];
    if (![409, 422].includes(r.status) || !itens.length) return avisarErroApi(r, titulo);
    const mensagem = String(r.mensagem || "").split("<br>")[0];
    return Swal.fire({
        icon: "warning", title: titulo,
        html: `${escapar(mensagem)}<ul class="text-left small mt-2 mb-0">${itens.map((t) => `<li>${escapar(t)}</li>`).join("")}</ul>`,
        confirmButtonColor: "#06afa8", confirmButtonText: "Entendi",
    });
}

export const numero = (v, casas = 2) => (Number(v) || 0).toLocaleString("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas });

export function lerValor(texto) {
    const s = String(texto ?? "").trim().replace(/^R\$\s*/, "");
    if (!s) return 0;
    const n = Number(s.includes(",") ? s.replace(/\./g, "").replace(",", ".") : s);
    return Number.isFinite(n) ? Math.round(n * 100) / 100 : NaN;
}

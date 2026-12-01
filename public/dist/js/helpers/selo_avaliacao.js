/*
 * Selo da avaliação de fornecedores (classe e IQF) para as telas fora da Avaliação de fornecedores (Fornecedores,
 * orçamentos...). A API só manda o bloco "avaliacao" com o parâmetro da avaliação ligado; sem ele, nada aparece.
 *   seloAvaliacao(av, { iqf: true, semAvaliacao: true })   badge "Classe A · IQF 92,5" (cores A verde, B azul, C amarelo, D vermelho)
 *   ROTULOS_CLASSE                                           texto de cada classe
 */
const COR = { A: "#1b7a4b", B: "#2f6f9f", C: "#b7791f", D: "#b42318", O: "#6b7c8c" };
export const ROTULOS_CLASSE = { A: "Preferencial", B: "Aprovado", C: "Aprovado com restrição", D: "Bloqueado ou em reavaliação", O: "Em observação (poucos recebimentos)" };

const escapar = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const numero = (v) => Number(v).toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

export function seloAvaliacao(av, { iqf = true, semAvaliacao = true } = {}) {
    if (!av) return "";
    const classe = av.classe === "SEM" ? "" : av.classe || "";
    if (!classe) {
        return semAvaliacao ? '<span class="badge badge-light border" title="Avaliação de fornecedores: ainda sem recebimentos avaliados">Sem avaliação</span>' : "";
    }
    const nota = iqf && av.iqf !== null && av.iqf !== undefined && av.iqf !== "" ? ` · IQF ${numero(av.iqf)}` : "";
    const dica = [`Avaliação de fornecedores: ${classe === "O" ? "" : `classe ${classe} - `}${ROTULOS_CLASSE[classe] || ""}`, av.eliminatorio ? `Critério eliminatório: ${av.eliminatorio}` : "", av.homologacao_rotulo ? `Homologação: ${av.homologacao_rotulo}` : ""].filter(Boolean).join("\n");
    return `<span class="badge" style="background:${COR[classe] || COR.O};color:#fff" title="${escapar(dica)}">${classe === "O" ? "Em observação" : `Classe ${classe}`}${nota}</span>`;
}

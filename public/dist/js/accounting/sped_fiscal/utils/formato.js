import { escapar } from "../../../helpers/acoes_registro.js";

/* Formatos comuns da tela Gerar SPED Fiscal (grid, prévia e janelas). */

const SELOS = {
    P: '<span class="badge badge-warning"><span class="spinner-border spinner-border-sm mr-1" style="width:.7rem;height:.7rem"></span>Processando</span>',
    C: '<span class="badge badge-info">Concluída</span>',
    E: '<span class="badge badge-danger">Erro</span>',
    T: '<span class="badge badge-success">Transmitida</span>',
};
export const seloSituacao = (r) => SELOS[r.situacao] || `<span class="badge badge-light border">${escapar(r.situacao_nome || r.situacao || "—")}</span>`;
export const seloFinalidade = (r) => (String(r.finalidade) === "1"
    ? '<span class="badge badge-light border" title="Arquivo substituto: retifica o original do período">Substituto</span>'
    : '<span class="grid-subtitulo">Original</span>');

/** Data e hora da API (ISO em UTC) no horário de Brasília; comHora=false só a data. */
export function dataHora(iso, comHora = true) {
    if (!iso) return "";
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "";
    const opcoes = { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", year: "numeric" };
    if (comHora) Object.assign(opcoes, { hour: "2-digit", minute: "2-digit" });
    return d.toLocaleString("pt-BR", opcoes).replace(",", "");
}

export function tamanho(bytes) {
    const b = Number(bytes) || 0;
    if (!b) return "";
    return b >= 1048576 ? `${(b / 1048576).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} MB` : `${Math.round(b / 1024).toLocaleString("pt-BR")} KB`;
}


import { escapar } from "../../../helpers/acoes_registro.js";
import { corParaHex, corDoTexto } from "../../../general/status/utils/cores.js";

/*
 * Peças comuns da tela de oportunidades do CRM (listagem, prévia, Mais ações e formulário).
 */

export const PROBABILIDADES = { QUENTE: ["Quente", "danger", "fa-fire"], MEDIA: ["Média", "warning", "fa-temperature-low"], FRIA: ["Fria", "info", "fa-snowflake"] };

export const moedaBr = (v) => (Number(v) || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
export const rota = (caminho = "") => `${window.base_url || ""}/crm/oportunidades${caminho}`;

/** Selo da probabilidade (Quente/Média/Fria). */
export function seloProbabilidade(p) {
    const [texto, cor, icone] = PROBABILIDADES[String(p || "").toUpperCase()] || [];
    return texto ? `<span class="badge badge-${cor}"><i class="fas ${icone} mr-1"></i>${texto}</span>` : '<span class="grid-subtitulo">—</span>';
}

/** Selo colorido com a cor gravada pelo desktop (fase e status). */
export function seloCor(texto, cor) {
    if (!texto) return '<span class="grid-subtitulo">—</span>';
    if (!Number(cor)) return `<span class="badge badge-light border">${escapar(texto)}</span>`;
    const hex = corParaHex(cor);
    return `<span class="badge" style="background:${hex};color:${corDoTexto(hex)}">${escapar(texto)}</span>`;
}

/** Situação calculada pela API: encerrada pela fase, pelo status ou pelo término efetivo. */
export const seloSituacao = (o) => (o.encerrada === "S"
    ? '<span class="badge badge-secondary">Encerrada</span>'
    : '<span class="badge badge-success">Aberta</span>');

export const nomeCliente = (o) => String(o.cliente_apelido || "").trim() || String(o.cliente_nome || "").trim();

/** Descrição em uma linha (a do desktop pode ter várias). */
export const resumoTexto = (t, limite = 140) => {
    const s = String(t || "").replace(/\s+/g, " ").trim();
    return s.length > limite ? `${s.slice(0, limite - 1)}…` : s;
};

/** Término previsto vencido numa oportunidade aberta. */
export const atrasada = (o) => o.encerrada !== "S" && /^\d{4}-\d{2}-\d{2}/.test(o.data_termino || "") && o.data_termino.slice(0, 10) < new Date().toISOString().slice(0, 10);

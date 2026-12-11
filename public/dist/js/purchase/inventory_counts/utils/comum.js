/*
 * Peças comuns das telas de Balanços (listagem, prévia, balanço e contagem): formatação, selos e links.
 */

export const escapar = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export const base = () => window.base_url || "";
export const qtd = (v, casas = 4) => (Number(v) || 0).toLocaleString("pt-BR", { maximumFractionDigits: casas });
export const moeda = (v) => (Number(v) || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
export const dataBr = (d) => (d && /^\d{4}-\d{2}-\d{2}/.test(String(d)) ? String(d).slice(0, 10).split("-").reverse().join("/") : "");
export const dataHoraBr = (d) => (d ? `${dataBr(d)}${String(d).length > 10 ? " " + String(d).slice(11, 16) : ""}` : "");

/** Número digitado: "1.234,5", "1,5" ou "2.5". */
export function lerNumero(v) {
    const t = String(v ?? "").trim();
    if (!t) return NaN;
    return Number(t.includes(",") ? t.replace(/\./g, "").replace(",", ".") : t);
}

export const urlBalanco = (codigo) => `${base()}/purchase/inventory_counts/view/${encodeURIComponent(codigo)}`;
export const urlContagem = (codigo, etapa = "contagem") => `${base()}/purchase/inventory_counts/count/${encodeURIComponent(codigo)}${etapa === "recontagem" ? "?etapa=recontagem" : ""}`;
export const urlRelatorio = (codigo, tipo, extras = {}) => `${base()}/purchase/inventory_counts/relatorio/${encodeURIComponent(codigo)}?${new URLSearchParams({ tipo, ...extras })}`;

/** Selo da situação do balanço (aberto com previsão vencida fica em alerta). */
export function seloSituacao(r) {
    if (r.situacao === "E") return '<span class="badge badge-secondary">Encerrado</span>';
    const previsao = r.previsao ? new Date(String(r.previsao).replace(" ", "T")) : null;
    if (previsao && previsao < new Date()) return `<span class="badge badge-warning" title="Previsão de encerramento: ${escapar(dataHoraBr(r.previsao))}">Aberto · previsão vencida</span>`;
    return '<span class="badge badge-success">Aberto</span>';
}

/** Barra de progresso da contagem (contados / itens). */
export function barraProgresso(r) {
    const itens = Number(r.itens) || 0;
    const contados = Number(r.contados) || 0;
    const p = itens ? Math.min(100, Math.round((contados / itens) * 1000) / 10) : 0;
    const cor = p >= 100 ? "bg-success" : p >= 50 ? "bg-info" : "bg-warning";
    return `<div style="min-width:8rem" title="${qtd(contados, 0)} de ${qtd(itens, 0)} produtos contados">
        <div class="d-flex justify-content-between small"><span class="grid-numero">${qtd(contados, 0)} / ${qtd(itens, 0)}</span><span class="text-muted">${qtd(p, 1)}%</span></div>
        <div class="progress" style="height:6px"><div class="progress-bar ${cor}" role="progressbar" style="width:${p}%" aria-valuenow="${p}" aria-valuemin="0" aria-valuemax="100"></div></div>
    </div>`;
}

/** Alcance do balanço: setor inteiro, grupo/subgrupo/marca ou produtos escolhidos. */
export const textoAlcance = (r) => r.alcance || (Number(r.produtos_escolhidos) ? `${qtd(r.produtos_escolhidos, 0)} produtos escolhidos` : "Setor inteiro");

/** Diferença com sinal e cor (entrada verde, saída vermelha). */
export function diferencaHtml(v, unidade = "") {
    const n = Number(v) || 0;
    if (Math.abs(n) < 0.0000001) return `<span class="grid-numero text-muted">0</span>`;
    return `<span class="grid-numero ${n > 0 ? "text-success" : "text-danger"}">${n > 0 ? "+" : "−"} ${qtd(Math.abs(n))}</span>${unidade ? ` <small class="text-muted">${escapar(unidade)}</small>` : ""}`;
}

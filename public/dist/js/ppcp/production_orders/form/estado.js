/*
 * Estado compartilhado do formulário da ordem de produção (Nova ordem / Editar / Duplicar) e utilidades de texto,
 * número, tempo e data usadas pelos módulos de componentes, operações e pedidos.
 */

export const estado = {
    modo: "create",
    id: 0,
    alterado: false,
    padroes: null, // GET /ordens_producao/preparar (empresas, setor acabado, responsável, parâmetros)
    produto: null, // { codigo, descricao, unidade, fracionavel, ... }
    roteiros: [],
    roteiroAtual: null,
    componentes: [],
    quantidadeBase: 0, // quantidade da ordem quando os componentes foram calculados (para reescalar)
    operacoes: [],
    pedidos: [],
    caracteristicas: [], // [{ caracteristica, descricao, unidade, tipo: NUMERO|TEXTO, valor }]
    caracteristicasEditadas: false,
    travas: [], // motivos que travam quantidade e componentes (apontamento, separação, encerramento parcial)
    encerrada: false,
};

export const marcarAlterado = () => { estado.alterado = true; };

export const escapar = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

/** Número digitado ("2,5", "1.234,5") -> 2.5; vazio/inválido -> NaN. */
export function lerNumero(v) {
    let t = String(v ?? "").trim();
    if (!t) return NaN;
    if (t.includes(",")) t = t.replace(/\./g, "").replace(",", ".");
    return /^-?\d+(\.\d+)?$/.test(t) ? Number(t) : NaN;
}
export const arred = (v, casas = 7) => Math.round(Number(v) * 10 ** casas) / 10 ** casas;
export const fmtQtd = (v, casas = 4) => (Number(v) || 0).toLocaleString("pt-BR", { maximumFractionDigits: casas });
export const fmtMoeda = (v) => (Number(v) || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

/** "1:30" -> "01:30:00"; "45" (minutos) -> "00:45:00"; vazio -> "00:00:00"; inválido -> null. */
export function normalizarTempo(valor) {
    const t = String(valor ?? "").trim();
    if (!t) return "00:00:00";
    let h; let m; let s = 0;
    if (/^\d+$/.test(t)) { h = Math.floor(Number(t) / 60); m = Number(t) % 60; }
    else {
        const p = /^(\d{1,4}):([0-5]?\d)(?::([0-5]?\d))?$/.exec(t);
        if (!p) return null;
        [h, m, s] = [Number(p[1]), Number(p[2]), Number(p[3] || 0)];
    }
    if (h > 838) return null;
    const d = (n) => String(n).padStart(2, "0");
    return `${d(h)}:${d(m)}:${d(s)}`;
}
export const segundos = (t) => { const [h, m, s] = String(t || "").split(":").map((n) => parseInt(n, 10) || 0); return h * 3600 + m * 60 + s; };
export function legivel(total) {
    const h = Math.floor(total / 3600); const m = Math.floor((total % 3600) / 60);
    if (!total) return "0 min";
    return [h ? `${h} h` : "", m ? `${m} min` : ""].filter(Boolean).join(" ") || `${total} s`;
}

/** "2026-11-06 08:00:00" ou "2026-11-06T08:00" -> Date local; inválida -> null. */
export function lerDataHora(v) {
    const m = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2}))?)?/.exec(String(v || "").trim());
    if (!m || Number(m[1]) < 1900) return null;
    return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), Number(m[4] || 0), Number(m[5] || 0), Number(m[6] || 0));
}
const p2 = (n) => String(n).padStart(2, "0");
/** Date -> "2026-11-06T08:00" (campo datetime-local). */
export const paraCampo = (d) => (d ? `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}T${p2(d.getHours())}:${p2(d.getMinutes())}` : "");
/** Date -> "06/11 08:00" (datas das operações). */
export const curta = (d) => (d ? `${p2(d.getDate())}/${p2(d.getMonth() + 1)} ${p2(d.getHours())}:${p2(d.getMinutes())}` : "");

/**
 * Programação das operações, igual ao serviço da API (services/ppcp/ordem_producao.js calcularDatas): cada etapa começa
 * no fim da anterior e dura tempo + setup; operação já apontada (edição) mantém as datas dela.
 */
export function calcularDatas(inicio, operacoes) {
    let cursor = lerDataHora(inicio) || new Date();
    const lista = operacoes.map((o) => {
        const fixa = o.apontada && lerDataHora(o.data_inicio) && lerDataHora(o.data_fim);
        const ini = fixa ? lerDataHora(o.data_inicio) : new Date(cursor);
        const fim = fixa ? lerDataHora(o.data_fim) : new Date(ini.getTime() + (segundos(normalizarTempo(o.tempo) || "") + segundos(normalizarTempo(o.setup) || "")) * 1000);
        cursor = fim < ini ? ini : fim;
        return { inicio: ini, fim: cursor };
    });
    return { etapas: lista, previsao: cursor };
}

export const travado = () => estado.travas.length > 0 || estado.encerrada;

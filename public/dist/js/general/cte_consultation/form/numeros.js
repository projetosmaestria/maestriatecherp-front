/* Números e datas do cadastro de CT-e: "1.234,56" na tela, número na API. */

export const digitos = (v) => String(v ?? "").replace(/\D/g, "");

/** Texto da tela → número ("1.250" e "1.250,00" são mil duzentos e cinquenta). Vazio = 0; inválido = NaN. */
export function lerNumero(v) {
    if (typeof v === "number") return v;
    const s = String(v ?? "").trim();
    if (!s) return 0;
    const milhar = s.includes(",") || /^\d{1,3}(\.\d{3})+$/.test(s);
    return Number(milhar ? s.replace(/\./g, "").replace(",", ".") : s);
}

/** Número → texto; casas é o mínimo e maximo o limite de casas. */
export function numeroBr(v, casas = 2, maximo = casas) {
    const n = typeof v === "number" ? v : lerNumero(v);
    return Number.isFinite(n) ? n.toLocaleString("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: maximo }) : String(v ?? "");
}

export const arred = (v, casas = 2) => Math.round((Number(v) + Number.EPSILON) * 10 ** casas) / 10 ** casas;

export function hoje() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

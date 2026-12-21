/*
 * Utilitários da tela de holerites: formatação, competência (campo "month" do navegador = aaaa-mm; a API e o desktop
 * usam mm/aaaa), valores digitados em pt-BR e as opções da tela (GET /holerite/opcoes), carregadas uma vez.
 */
import { api_get } from "../../helpers/api/get.js";

export const escapar = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export const moeda = (v) => (Number(v) || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
export const numeroBr = (v) => (Number(v) || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const dataBr = (d) => (/^\d{4}-\d{2}-\d{2}/.test(String(d || "")) ? String(d).slice(0, 10).split("-").reverse().join("/") : "");
export const hojeIso = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

/** "2026-06" (campo month) → "06/2026"; vazio se inválido. */
export const competenciaApi = (mes) => (/^\d{4}-\d{2}$/.test(String(mes || "")) ? `${mes.slice(5, 7)}/${mes.slice(0, 4)}` : "");
/** "06/2026" → "2026-06" (campo month). */
export const competenciaCampo = (c) => (/^\d{2}\/\d{4}$/.test(String(c || "")) ? `${c.slice(3)}-${c.slice(0, 2)}` : "");

/** Valor digitado ("1.234,56", "1234.56" ou "1234,5") como número; NaN se não for número. */
export function lerValor(texto) {
    const t = String(texto ?? "").trim().replace(/^R\$\s*/, "");
    if (!t) return 0;
    const normal = t.includes(",") ? t.replace(/\./g, "").replace(",", ".") : t;
    return /^-?\d+(\.\d+)?$/.test(normal) ? Number(normal) : NaN;
}

/** Campos de valor: ao sair, mostram o número formatado (ou ficam marcados quando inválidos). */
export function ligarCamposValor($campos, aoMudar) {
    $campos.on("blur", function () {
        const v = lerValor(this.value);
        $(this).toggleClass("is-invalid", Number.isNaN(v) || v < 0);
        if (!Number.isNaN(v) && this.value.trim() !== "") this.value = numeroBr(v);
        if (aoMudar) aoMudar();
    }).on("input", function () {
        $(this).removeClass("is-invalid");
        if (aoMudar) aoMudar();
    });
}

let opcoes = null;
/** Opções da tela: permissões (com os avisos), situações e o que o formulário do pagamento usa. */
export async function opcoesDaTela() {
    if (!opcoes) {
        opcoes = await api_get("/holerite/opcoes", {}).then((r) => (r && r.permissoes ? r : null)).catch(() => null);
    }
    return opcoes || { permissoes: {}, avisos: {}, empresas: [], series: [], tipos_pagamento: [], situacoes_pagamento: {} };
}

/** Mostra o aviso de permissão (o mesmo "Acesso Negado" dos botões bloqueados) e devolve false quando falta. */
export function permitido(ops, acao) {
    if (ops.permissoes && ops.permissoes[acao]) return true;
    Swal.fire({ icon: "warning", title: "Acesso negado", html: (ops.avisos && ops.avisos[acao]) || "Você não tem permissão para esta ação." });
    return false;
}

/** Selo da situação do pagamento. */
export function seloPagamento(h) {
    const mapa = {
        SEM_PAGAMENTO: ["light border", "Sem pagamento"],
        EM_ABERTO: ["info", "Título em aberto"],
        PAGO: ["success", "Pago"],
        TITULO_EXCLUIDO: ["warning", "Título excluído"],
    };
    const [cor, texto] = mapa[h.situacao] || mapa.SEM_PAGAMENTO;
    return `<span class="badge badge-${cor}">${texto}</span>`;
}

/** Prazo do título em aberto como o desktop: "N dias para o venc." ou "N dias de atraso". */
export function prazoDoTitulo(h) {
    if (h.data_pagamento) return `Pago em ${dataBr(h.data_pagamento)} (${moeda(h.valor_pago)})`;
    if (!h.vencimento) return "";
    const dias = Math.round((new Date(`${h.vencimento}T00:00:00`) - new Date(`${hojeIso()}T00:00:00`)) / 86400000);
    if (dias > 0) return `${dias} ${dias === 1 ? "dia" : "dias"} para o vencimento`;
    if (dias === 0) return "Vence hoje";
    return `${-dias} ${dias === -1 ? "dia" : "dias"} de atraso`;
}

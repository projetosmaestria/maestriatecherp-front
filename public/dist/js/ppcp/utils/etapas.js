/*
 * Ferramentas em passos do PPCP (Gerador de OPs e Importador de estruturas): app/Views/ppcp/includes/etapas.php.
 * Cada bloco da tela tem data-etapa="1", "2"...; irParaEtapa(n) mostra o bloco e marca os passos.
 */
export function irParaEtapa(numero) {
    $("[data-etapa]").each(function () { $(this).toggleClass("d-none", Number(this.dataset.etapa) !== numero); });
    $(".tn-etapa").each(function () {
        const passo = Number(this.dataset.passo);
        $(this).toggleClass("atual", passo === numero).toggleClass("feita", passo < numero);
        if (passo === numero) this.setAttribute("aria-current", "step"); else this.removeAttribute("aria-current");
    });
    window.scrollTo({ top: 0 });
}

export const escapar = (texto) => String(texto ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export const numero = (v, casas = 6) => Number(v || 0).toLocaleString("pt-BR", { maximumFractionDigits: casas });
export const plural = (n, um, varios) => `${Number(n).toLocaleString("pt-BR")} ${Number(n) === 1 ? um : varios}`;

/*
 * CRM e BI > Cadastros: Mídias, Campanhas e Eventos usam os mesmos módulos JS; o tipo vem do data-tipo da .tela.
 * Aqui ficam o que muda entre as três: endpoint da API, rota da tela, tela das preferências e os nomes.
 */
const CONFIGS = {
    midia: { api: "/crm_midia", rota: "crm/midias", tela: "crm_midias", singular: "mídia", plural: "mídias", artigo: "a", tabela: "crm_midias" },
    campanha: { api: "/crm_campanha", rota: "crm/campanhas", tela: "crm_campanhas", singular: "campanha", plural: "campanhas", artigo: "a", tabela: "crm_campanhas" },
    evento: { api: "/crm_evento", rota: "crm/eventos", tela: "crm_eventos", singular: "evento", plural: "eventos", artigo: "o", tabela: "crm_eventos" },
};

export const tipoDaTela = () => String($(".tela").data("tipo") || "midia");
export const config = (tipo = tipoDaTela()) => ({ tipo, ...CONFIGS[tipo] });
export const base = () => window.base_url || "";

export const escapar = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export const dataBr = (d) => (/^\d{4}-\d{2}-\d{2}/.test(String(d || "")) && !String(d).startsWith("0000") ? String(d).slice(0, 10).split("-").reverse().join("/") : "");

// Vigência calculada pela API (datas de início e fim comparadas com hoje)
export function seloVigencia(r, artigo = "o") {
    if (r.vigencia === "encerrado") return `<span class="badge badge-light border text-muted">Encerrad${artigo}</span>`;
    if (r.vigencia === "futuro") return '<span class="badge badge-info">Ainda não começou</span>';
    return '<span class="badge badge-success">Em andamento</span>';
}

export function periodo(r) {
    const inicio = dataBr(r.data_inicial);
    const fim = dataBr(r.data_final);
    if (!inicio && !fim) return '<span class="grid-subtitulo">Sem período</span>';
    return `<span class="grid-numero text-nowrap">${inicio || "…"} a ${fim || "…"}</span>`;
}

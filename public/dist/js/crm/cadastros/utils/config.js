/*
 * CRM e BI: Mídias, Campanhas, Eventos, Estratégias e Status de oportunidades usam os mesmos módulos JS de listagem;
 * o tipo vem do data-tipo da .tela. Aqui fica o que muda entre elas: endpoint da API, rota da tela, tela das
 * preferências, nomes, filtros padrão e a ordem inicial da grid. Estratégias e Status têm formulário próprio.
 */
const CONFIGS = {
    midia: { api: "/crm_midia", rota: "crm/midias", tela: "crm_midias", singular: "mídia", plural: "mídias", artigo: "a", tabela: "crm_midias" },
    campanha: { api: "/crm_campanha", rota: "crm/campanhas", tela: "crm_campanhas", singular: "campanha", plural: "campanhas", artigo: "a", tabela: "crm_campanhas" },
    evento: { api: "/crm_evento", rota: "crm/eventos", tela: "crm_eventos", singular: "evento", plural: "eventos", artigo: "o", tabela: "crm_eventos" },
    estrategia: {
        api: "/crm_estrategia", rota: "crm/estrategias", tela: "crm_estrategias", singular: "estratégia", plural: "estratégias", artigo: "a",
        tabela: "crm_estrategia", ordemInicial: ["descricao", "asc"], semAcoes: true,
    },
    status_oportunidade: {
        api: "/crm_status_oportunidade", rota: "crm/status_oportunidades", tela: "crm_status_oportunidades", singular: "status", plural: "status",
        artigo: "o", tabela: "status_oportunidade_crm", ordemInicial: ["encerrado", "asc"], semAcoes: true, situacaoPadrao: "",
    },
};

export const tipoDaTela = () => String($(".tela").data("tipo") || "midia");
export const config = (tipo = tipoDaTela()) => ({ tipo, ...CONFIGS[tipo] });
export const base = () => window.base_url || "";

export const escapar = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
// Cor gravada pelo desktop (TColor 0x00BBGGRR), devolvida pela API em #rrggbb
export const amostraCor = (hex, titulo = "") => (hex ? `<span class="d-inline-block rounded border align-middle" style="width:1.1rem;height:1.1rem;background:${escapar(hex)}" title="${escapar(titulo || hex)}"></span>` : "");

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

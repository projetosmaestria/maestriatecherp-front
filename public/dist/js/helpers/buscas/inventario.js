import { abrirBusca } from "../modal_busca.js";

/*
 * Buscas de inventário compartilhadas do Maestria ERP (modal criado na hora, helpers/modal_busca.js), para o cartão ser
 * igual em todas as telas que escolhem um inventário (Contábil > Inventários, GET /contabil_inventario) ou um item
 * dele (GET /contabil_inventario/:id/itens).
 *
 *   buscarInventario({ titulo, params, aoSelecionar, aoLimpar, temValor })   abre o modal (params: ex. { situacao: "E" })
 *   configBuscaInventario({ titulo, params })   só a configuração
 *   itemInventario(r) / textoInventario(r)      cartão do resultado e o texto gravado no campo da tela
 *   buscarItemInventario({ inventarioId, titulo, aoSelecionar, aoLimpar, temValor })   produtos que são itens do inventário
 *   textoItemInventario(p)                     "código - descrição" do produto
 */

const dataBr = (d) => (/^\d{4}-\d{2}-\d{2}/.test(String(d || "")) ? String(d).slice(0, 10).split("-").reverse().join("/") : "");
const qtd = (v) => (Number(v) || 0).toLocaleString("pt-BR", { maximumFractionDigits: 7 });
const SELOS = { A: { texto: "Aberto", cor: "info" }, E: { texto: "Encerrado", cor: "success" }, X: { texto: "Com erro", cor: "danger" } };

/** "Inventário 3 - empresa 1 - Nome (01/11/2025 a 30/04/2026)". */
export const textoInventario = (r) => `Inventário ${r.codigo} - empresa ${r.filial}${r.empresa ? ` - ${r.empresa}` : ""}`
    + (r.data_final ? ` (${[dataBr(r.data_inicial), dataBr(r.data_final)].filter(Boolean).join(" a ")})` : "");

export function itemInventario(r) {
    return {
        titulo: `Inventário ${r.codigo}`,
        subtitulo: `${r.filial}${r.empresa ? ` - ${r.empresa}` : ""}`,
        detalhes: [
            { icone: "fa-calendar-alt", texto: [dataBr(r.data_inicial), dataBr(r.data_final)].filter(Boolean).join(" a ") },
            { icone: "fa-boxes", texto: r.itens !== undefined ? `${Number(r.itens).toLocaleString("pt-BR")} itens` : "" },
            { icone: "fa-tag", texto: r.tipo_custo_nome || "" },
        ],
        selo: SELOS[r.situacao] || null,
    };
}

export function configBuscaInventario({ titulo = "Selecionar inventário", params = {} } = {}) {
    return {
        titulo,
        endpoint: "/contabil_inventario/",
        params,
        placeholder: "Número do inventário, data (dd/mm/aaaa) ou empresa",
        ordem: { campo: "data_final", ordem: "desc" },
        item: itemInventario,
    };
}

export function buscarInventario({ titulo, params, aoSelecionar, aoLimpar, temValor } = {}) {
    return abrirBusca({ ...configBuscaInventario({ titulo, params }), aoSelecionar, aoLimpar, temValor });
}

export const textoItemInventario = (p) => `${p.produto} - ${String(p.descricao || "").trim()}`;

export function buscarItemInventario({ inventarioId, titulo = "Selecionar produto do inventário", aoSelecionar, aoLimpar, temValor } = {}) {
    return abrirBusca({
        titulo,
        endpoint: `/contabil_inventario/${encodeURIComponent(inventarioId)}/itens`,
        placeholder: "Código do produto, descrição, referência ou nº do fabricante",
        ordem: { campo: "descricao", ordem: "asc" },
        item: (p) => ({
            titulo: textoItemInventario(p),
            subtitulo: [p.grupo_nome, p.subgrupo_nome].filter(Boolean).join(" · "),
            detalhes: [
                { icone: "fa-tag", texto: p.referencia ? `Ref. ${p.referencia}` : "" },
                { icone: "fa-boxes", texto: `No inventário: ${qtd(p.quantidade)}${p.unidade ? ` ${p.unidade}` : ""}` },
            ],
            selo: Number(p.quantidade) < 0 ? { texto: "Negativo", cor: "danger" } : null,
        }),
        aoSelecionar,
        aoLimpar,
        temValor,
    });
}

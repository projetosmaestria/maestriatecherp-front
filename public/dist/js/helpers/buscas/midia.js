import { abrirBusca } from "../modal_busca.js";

/*
 * Busca de mídia do CRM única do Maestria ERP (CRM e BI > Cadastros > Mídias, API /crm_midia): toda tela que escolhe uma
 * mídia usa este módulo, para o modal ser igual em todo lugar.
 *
 *   buscarMidia({ titulo, aoSelecionar, aoLimpar, temValor, params })   abre o modal (só as ativas por padrão)
 *   configBuscaMidia({ titulo, params })   só a configuração, para telas com "campo de busca" próprio
 *   itemMidia(r)    cartão do resultado (descrição e eventos ativos; o código aparece no canto)
 *   textoMidia(r)   "código - descrição", o texto gravado no campo da tela
 * params: filtros do /crm_midia/ ({ situacao: "S" } por padrão; { situacao: "" } inclui as inativas).
 */

export const textoMidia = (r) => (r && r.codigo ? `${r.codigo} - ${r.descricao || ""}` : "");

export function itemMidia(r) {
    const eventos = Number(r.col_eventos_ativos);
    return {
        codigo: r.codigo,
        titulo: r.descricao || `Mídia ${r.codigo}`,
        subtitulo: "",
        detalhes: [
            { icone: "fa-calendar-check", texto: Number.isFinite(eventos) ? (eventos ? `${eventos} evento(s) ativo(s)` : "Sem eventos ativos") : "" },
        ],
        selo: r.ativo === "N" ? { texto: "Inativa", cor: "secondary" } : null,
    };
}

/** Configuração do modal de busca de mídia (lista pequena: ordem alfabética). */
export function configBuscaMidia({ titulo = "Selecionar mídia", params = { situacao: "S" } } = {}) {
    return {
        titulo,
        endpoint: "/crm_midia/",
        params: { colunas: "eventos_ativos", ...params },
        placeholder: "Descrição ou código",
        ordem: { campo: "descricao", ordem: "asc" },
        item: itemMidia,
    };
}

/** Abre o modal de busca de mídia. */
export function buscarMidia({ titulo, params, aoSelecionar, aoLimpar, temValor } = {}) {
    return abrirBusca({ ...configBuscaMidia({ titulo, params }), aoSelecionar, aoLimpar, temValor });
}

import { abrirBusca } from "../modal_busca.js";

/*
 * Busca de CT-e emitido pela empresa (Venda e Faturamento > Consulta CT-e, GET /consulta_cte), no molde de
 * helpers/buscas/nota.js. Começou no cadastro de MDF-e (CT-e referenciados).
 *
 *   configBuscaCte({ titulo, params })   configuração (sem período: todos os CT-e da empresa, mais recentes primeiro)
 *   itemCte(c) / textoCte(c)             cartão e o texto "CT-e 123/1 - tomador"
 * params: filtros do /consulta_cte (ex.: { empresa: 1 }).
 */

const dataBr = (d) => (/^\d{4}-\d{2}-\d{2}/.test(String(d || "")) ? String(d).slice(0, 10).split("-").reverse().join("/") : "");
const moeda = (v) => (Number(v) || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const textoValido = (t) => (/[\p{L}\p{N}]/u.test(String(t ?? "")) ? String(t).trim() : "");
const CORES = { A: "success", E: "success", C: "danger", D: "danger", R: "warning" };

export const textoCte = (c) => `CT-e ${c.numero}${textoValido(c.serie) ? `/${c.serie}` : ""}${textoValido(c.tomador_nome) ? ` - ${c.tomador_nome}` : ""}`;

export function itemCte(c) {
    return {
        codigo: c.id,
        titulo: `CT-e ${c.numero}${textoValido(c.serie) ? ` · série ${c.serie}` : ""}`,
        subtitulo: textoValido(c.tomador_nome),
        detalhes: [
            { icone: "fa-calendar-alt", texto: dataBr(c.emissao) ? `emissão ${dataBr(c.emissao)}` : "" },
            { icone: "fa-box", texto: Number(c.total_carga) ? `carga ${moeda(c.total_carga)}` : "" },
            { icone: "fa-map-marker-alt", texto: [c.municipio_inicio_nome, c.municipio_fim_nome].filter(Boolean).join(" › ") },
        ],
        selo: c.situacao_nome ? { texto: c.situacao_nome, cor: CORES[c.situacao] || "secondary" } : null,
    };
}

export function configBuscaCte({ titulo = "Selecionar CT-e", params = {} } = {}) {
    return {
        titulo,
        endpoint: "/consulta_cte",
        params: { sem_periodo: "S", ...params },
        placeholder: "Número, tomador, remetente ou cidade",
        ordem: { campo: "emissao", ordem: "desc" },
        item: itemCte,
    };
}

export function buscarCte({ titulo, params, aoSelecionar, aoLimpar, temValor, multiplo } = {}) {
    return abrirBusca({ ...configBuscaCte({ titulo, params }), aoSelecionar, aoLimpar, temValor, multiplo });
}

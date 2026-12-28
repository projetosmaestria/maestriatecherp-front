import { abrirBusca } from "../modal_busca.js";
import { dataBr, moeda } from "../acoes_registro.js";

/*
 * Busca de ordem de faturamento compartilhada do Maestria ERP (GET /ordem_faturamento/, permissão 330.01), como o
 * ConsultaOrdemFatur do desktop. Usada na Impressão em lote (só as faturadas).
 *
 *   buscarOrdemFaturamento({ titulo, params, aoSelecionar, aoLimpar, temValor })   abre o modal
 *   configBuscaOrdemFaturamento({ titulo, params })   só a configuração
 */

const SITUACOES = { A: ["Em aberto", "warning"], F: ["Faturada", "success"], C: ["Cancelada", "secondary"] };

export function itemOrdemFaturamento(r) {
    const [texto, cor] = SITUACOES[r.situacao] || [r.situacao, "secondary"];
    return {
        codigo: r.codigo_real ?? r.codigo,
        titulo: `Ordem ${r.codigo_real ?? r.codigo}`,
        subtitulo: r.empresa_nome || "",
        detalhes: [
            { icone: "fa-calendar-alt", texto: dataBr(r.data_cadastro) },
            { icone: "fa-exchange-alt", texto: r.transacao_nome || "" },
            { icone: "fa-dollar-sign", texto: Number(r.total) ? moeda(r.total) : "" },
        ],
        selo: { texto, cor },
    };
}

export function configBuscaOrdemFaturamento({ titulo = "Selecionar ordem de faturamento", params = {} } = {}) {
    return { titulo, endpoint: "/ordem_faturamento/", params, placeholder: "Número, empresa, transação ou série", ordem: { campo: "codigo", ordem: "desc" }, item: itemOrdemFaturamento };
}

export function buscarOrdemFaturamento({ titulo, params, aoSelecionar, aoLimpar, temValor } = {}) {
    return abrirBusca({ ...configBuscaOrdemFaturamento({ titulo, params }), aoSelecionar, aoLimpar, temValor });
}

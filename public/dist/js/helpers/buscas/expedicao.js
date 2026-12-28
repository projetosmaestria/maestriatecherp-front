import { abrirBusca } from "../modal_busca.js";
import { dataBr } from "../acoes_registro.js";

/*
 * Busca de expedição compartilhada do Maestria ERP (GET /expedicoes/, permissão 356.01), como o ConsultaExpedicao do
 * desktop. Usada na Impressão em lote (só as abertas).
 *
 *   buscarExpedicao({ titulo, params, aoSelecionar, aoLimpar, temValor })   abre o modal
 *   configBuscaExpedicao({ titulo, params })   só a configuração
 */

export function itemExpedicao(r) {
    return {
        codigo: r.codigo,
        titulo: `Expedição ${r.codigo}`,
        subtitulo: r.texto_responsavel || "",
        detalhes: [
            { icone: "fa-calendar-alt", texto: dataBr(r.cadastro) },
            { icone: "fa-truck", texto: r.texto_transportadora || "" },
            { icone: "fa-car", texto: r.placa || "" },
        ],
        selo: { texto: r.texto_situacao || r.situacao, cor: r.situacao === "A" ? "warning" : "secondary" },
    };
}

export function configBuscaExpedicao({ titulo = "Selecionar expedição", params = {} } = {}) {
    return { titulo, endpoint: "/expedicoes/", params, placeholder: "Número, responsável ou transportadora", ordem: { campo: "codigo", ordem: "desc" }, item: itemExpedicao };
}

export function buscarExpedicao({ titulo, params, aoSelecionar, aoLimpar, temValor } = {}) {
    return abrirBusca({ ...configBuscaExpedicao({ titulo, params }), aoSelecionar, aoLimpar, temValor });
}

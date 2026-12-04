import { abrirBusca } from "../modal_busca.js";

/*
 * Busca de serviço compartilhada do Maestria ERP (modal criado na hora, helpers/modal_busca.js): mesma configuração em
 * todas as telas que escolhem um serviço do cadastro (Solicitações de compra, Cotações, Orçamentos e Pedidos de compra),
 * para o cartão ser igual em todo lugar e uma mudança aqui valer em todas. API: GET /servico/busca.
 *
 *   buscarServico({ titulo, params, aoSelecionar, aoLimpar, temValor, detalhe })   abre o modal (ativos por padrão)
 *   configBuscaServico({ titulo, params, detalhe })   só a configuração, para telas com um "campo de busca" próprio
 *   itemServico(s, detalhe)   cartão do resultado: "código - descrição", grupo, outro código e o selo "Inativo";
 *                             `detalhe(s)` acrescenta um texto da tela (ex.: "Já está na cotação")
 *   textoServico(s)           "código - descrição", o texto gravado no campo da tela
 */

export const textoServico = (s) => `${s.codigo} - ${String(s.descricao || "").trim()}`;

export function itemServico(s, detalhe = null) {
    return {
        codigo: s.codigo,
        titulo: textoServico(s),
        subtitulo: s.grupo || "",
        detalhes: [
            { icone: "fa-hashtag", texto: s.outro_codigo ? `Outro código ${s.outro_codigo}` : "" },
            { icone: "fa-check", texto: detalhe ? detalhe(s) || "" : "" },
        ],
        selo: s.ativo === "N" ? { texto: "Inativo", cor: "secondary" } : null,
    };
}

export function configBuscaServico({ titulo = "Selecionar serviço", params = { ativo: "S" }, detalhe = null } = {}) {
    return {
        titulo,
        endpoint: "/servico/busca",
        params,
        placeholder: "Descrição, grupo, outro código ou código",
        // Sem busca: os cadastrados mais recentes; buscando: ordem alfabética
        ordem: { campo: "codigo", ordem: "desc" },
        ordemBusca: { campo: "descricao", ordem: "asc" },
        item: (s) => itemServico(s, detalhe),
    };
}

export function buscarServico({ titulo, params, detalhe, aoSelecionar, aoLimpar, temValor } = {}) {
    return abrirBusca({ ...configBuscaServico({ titulo, params, detalhe }), aoSelecionar, aoLimpar, temValor });
}

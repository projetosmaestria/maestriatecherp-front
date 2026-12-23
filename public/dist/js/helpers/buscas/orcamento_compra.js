import { abrirBusca } from "../modal_busca.js";

/*
 * Busca de orçamento/pedido de compra compartilhada do Maestria ERP (modal criado na hora, helpers/modal_busca.js), para as
 * telas que escolhem um orçamento ou pedido de compra (hoje: Solicitações de compra > "Vincular a orçamento/pedido").
 * Uma mudança aqui vale em todas. O endpoint muda conforme a tela (ex.: GET /solicitacoes_compra/vinculo/candidatas, que
 * só devolve os em aberto da empresa da solicitação e com o produto dela); o cartão é sempre o mesmo.
 *
 *   buscarOrcamentoCompra({ titulo, endpoint, params, aoSelecionar, aoLimpar, temValor })   abre o modal
 *   configBuscaOrcamentoCompra({ titulo, endpoint, params })   só a configuração
 *   configBuscaPedidoFornecedor({ params })   pedidos do fornecedor com saldo, para a nota de entrada (seleção múltipla)
 *   itemOrcamentoCompra(k)   cartão: "Pedido 1234" / "Orçamento 1234", fornecedor, situação, data, previsão e quantidade do item
 *   textoOrcamentoCompra(k)  "Pedido 1234 - Fornecedor", o texto gravado no campo da tela
 */

const dataBr = (d) => (/^\d{4}-\d{2}-\d{2}/.test(String(d || "")) && String(d) > "1900" ? String(d).slice(0, 10).split("-").reverse().join("/") : "");
const qtd = (v) => (parseFloat(v) || 0).toLocaleString("pt-BR", { maximumFractionDigits: 4 });
const CORES = { EA: "warning", AI: "success", AP: "success", FP: "info", FI: "secondary", BM: "secondary", RE: "danger", CA: "danger" };

export const textoOrcamentoCompra = (k) => `${k.pedido ? "Pedido" : "Orçamento"} ${k.codigo}${k.fornecedor_nome ? ` - ${String(k.fornecedor_nome).trim()}` : ""}`;

export function itemOrcamentoCompra(k) {
    return {
        codigo: k.codigo,
        titulo: `${k.pedido ? "Pedido" : "Orçamento"} ${k.codigo}`,
        subtitulo: k.fornecedor_nome || "",
        detalhes: [
            { icone: "fa-calendar-alt", texto: k.data_pedido ? `pedido em ${dataBr(k.data_pedido)}` : (k.data ? `cadastrado em ${dataBr(k.data)}` : "") },
            { icone: "fa-truck", texto: k.previsao_entrega ? `entrega ${dataBr(k.previsao_entrega)}` : "" },
            { icone: "fa-box", texto: k.quantidade !== null && k.quantidade !== undefined ? `${qtd(k.quantidade)} ${k.unidade || ""} do item`.trim() : "" },
            { icone: "fa-hashtag", texto: k.pedido_fornecedor ? `no fornecedor ${k.pedido_fornecedor}` : "" },
            { icone: "fa-boxes", texto: k.itens_a_receber ? `${k.itens_a_receber} ${k.itens_a_receber === 1 ? "item" : "itens"} a receber` : "" },
            { icone: "fa-tools", texto: k.servicos_a_receber ? `${k.servicos_a_receber} ${k.servicos_a_receber === 1 ? "serviço" : "serviços"} a receber` : "" },
            { icone: "fa-coins", texto: k.valor_a_receber ? `R$ ${Number(k.valor_a_receber).toLocaleString("pt-BR", { minimumFractionDigits: 2 })} a receber` : "" },
            { icone: "fa-clipboard-check", texto: k.conferencia_nome ? k.conferencia_nome.toLowerCase() : "" },
            { icone: "fa-map-marker-alt", texto: k.cidade ? `${k.cidade}${k.uf ? `/${k.uf}` : ""}` : "" },
            { icone: "fa-link", texto: k.vinculadas ? `${k.vinculadas} ${k.vinculadas === 1 ? "solicitação vinculada" : "solicitações vinculadas"}` : "" },
        ],
        selo: { texto: k.situacao_nome || k.situacao, cor: CORES[k.situacao] || "secondary" },
    };
}

export function configBuscaOrcamentoCompra({ titulo = "Selecionar orçamento ou pedido de compra", endpoint = "/solicitacoes_compra/vinculo/candidatas", params = {} } = {}) {
    return {
        titulo,
        endpoint,
        params,
        placeholder: "Número do orçamento/pedido, fornecedor ou nº no fornecedor",
        // Mais recentes primeiro, com ou sem busca (lista pequena: os em aberto da empresa com o item)
        ordem: { campo: "codigo", ordem: "desc" },
        item: itemOrcamentoCompra,
    };
}

/** Pedidos aprovados do fornecedor com item a receber (GET /faturamentos/entrada/pedidos). params: filial, fornecedor e transacao. */
export function configBuscaPedidoFornecedor({ titulo = "Pedidos de compra do fornecedor", params = {} } = {}) {
    return {
        ...configBuscaOrcamentoCompra({ titulo, endpoint: "/faturamentos/entrada/pedidos", params }),
        placeholder: "Número do pedido, nº no fornecedor ou identificação",
    };
}

export function buscarOrcamentoCompra({ titulo, endpoint, params, aoSelecionar, aoLimpar, temValor } = {}) {
    return abrirBusca({ ...configBuscaOrcamentoCompra({ titulo, endpoint, params }), aoSelecionar, aoLimpar, temValor });
}

import { abrirBusca } from "../modal_busca.js";

/*
 * Busca de orçamento, pedido ou contrato de venda compartilhada do Maestria ERP (modal criado na hora, helpers/modal_busca.js),
 * pela listagem de vendas (GET /pedidos_venda?tela=orcamentos|pedidos|contratos, com as permissões e a visibilidade da
 * tela de vendas: empresas liberadas e "ver de outros vendedores"). Começou em Parâmetros > Modelos de documentos
 * ("Prévia com um registro"); uma mudança aqui vale em todas.
 *
 *   buscarVenda({ tela, titulo, params, aoSelecionar, aoLimpar, temValor })   abre o modal
 *   configBuscaVenda({ tela, titulo, params })   só a configuração; `params` troca os filtros da busca (ex.: só os
 *       pedidos do cliente com saldo a faturar: { cliente, situacao: "AI,AP,FP" }, na antecipação da baixa e do crédito)
 *   itemVenda(r) / textoVenda(r)         cartão e o texto "Pedido 1234 - Cliente" gravado no campo
 */

const dataBr = (d) => (/^\d{4}-\d{2}-\d{2}/.test(String(d || "")) && String(d) > "1900" ? String(d).slice(0, 10).split("-").reverse().join("/") : "");
const moeda = (v) => (Number(v) || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const CORES = { EA: "warning", AI: "success", AP: "success", FP: "info", FI: "secondary", BM: "secondary", RE: "danger", CA: "danger" };
const NOMES = { orcamentos: "Orçamento", pedidos: "Pedido", contratos: "Contrato", os: "OS" };
// Devolução de venda (TIPO 5) não tem tela de listagem no Maestria ERP
export const TELA_DO_TIPO = { orcamento_venda: "orcamentos", pedido_venda: "pedidos", contrato_venda: "contratos", ordem_servico: "os" };

export const textoVenda = (r, tela = "pedidos") => `${NOMES[tela] || "Venda"} ${r.codigo}${r.cliente_nome ? ` - ${String(r.cliente_nome).trim()}` : ""}`;

export function itemVenda(r, tela = "pedidos") {
    return {
        codigo: r.codigo,
        titulo: `${NOMES[tela] || "Venda"} ${r.codigo}${r.id_interna ? ` · ${r.id_interna}` : ""}`,
        subtitulo: r.cliente_nome || "",
        detalhes: [
            { icone: "fa-calendar-alt", texto: r.data_pedido ? `pedido em ${dataBr(r.data_pedido)}` : (r.data_cadastro ? `cadastrado em ${dataBr(r.data_cadastro)}` : "") },
            { icone: "fa-dollar-sign", texto: moeda(r.total_geral) },
            { icone: "fa-user-tie", texto: r.vendedor_nome || "" },
            { icone: "fa-building", texto: r.empresa ? `${r.filial} - ${r.empresa}` : "" },
            { icone: "fa-map-marker-alt", texto: r.cliente_cidade ? `${r.cliente_cidade}${r.cliente_uf ? `/${r.cliente_uf}` : ""}` : "" },
        ],
        selo: { texto: r.situacao_nome || r.situacao, cor: CORES[r.situacao] || "secondary" },
    };
}

export function configBuscaVenda({ tela = "pedidos", titulo, params = {} } = {}) {
    return {
        titulo: titulo || `Selecionar ${String(NOMES[tela] || "venda").toLowerCase()}`,
        endpoint: "/pedidos_venda",
        // Todas as situações da tela (a prévia pode usar um registro já faturado ou cancelado)
        params: { tela, situacao: "todas", ...params },
        placeholder: "Número, cliente, CPF/CNPJ, vendedor ou identificação interna",
        ordem: { campo: "codigo", ordem: "desc" },
        item: (r) => itemVenda(r, tela),
    };
}

export function buscarVenda({ tela, titulo, params, aoSelecionar, aoLimpar, temValor } = {}) {
    return abrirBusca({ ...configBuscaVenda({ tela, titulo, params }), aoSelecionar, aoLimpar, temValor });
}

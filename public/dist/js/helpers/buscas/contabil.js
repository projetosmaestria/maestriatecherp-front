import { abrirBusca } from "../modal_busca.js";

/*
 * Buscas compartilhadas da contabilidade (modal criado na hora, helpers/modal_busca.js): conta contábil (plano de contas,
 * só as analíticas ativas) e histórico contábil, com a mesma configuração em todas as telas, para o cartão ser igual em
 * todo lugar e uma mudança aqui valer em todas. API: GET /contas_movimento/busca/conta_contabil e /historico_contabil.
 *
 *   buscarContaContabil({ titulo, aoSelecionar, aoLimpar, temValor })   abre o modal
 *   configBuscaContaContabil({ titulo })   só a configuração, para telas com um "campo de busca" próprio
 *   textoContaContabil(r)   "1.1.01.001 Caixa geral" (o texto gravado no campo da tela)
 *   buscarHistoricoContabil / configBuscaHistoricoContabil / textoHistoricoContabil   o mesmo para o histórico
 *
 * Usado em Contas movimento (contabilidade) e em Imobiliária > Parâmetros gerais.
 */

const relacional = (r) => (r.cod_relacional && r.cod_relacional !== "0" ? `Ext. ${r.cod_relacional}` : "");

export const textoContaContabil = (r) => [r.cod_contabil, r.nome].filter(Boolean).join(" ");

export function configBuscaContaContabil({ titulo = "Conta contábil" } = {}) {
    return {
        titulo,
        endpoint: "/contas_movimento/busca/conta_contabil",
        placeholder: "Nome, código contábil ou reduzido",
        item: (r) => ({
            codigo: r.codigo,
            titulo: r.nome,
            subtitulo: r.cod_contabil || "",
            detalhes: [{ icone: "fa-hashtag", texto: `Reduzido ${r.codigo}` }, { icone: "fa-link", texto: relacional(r) }],
        }),
    };
}

export function buscarContaContabil({ titulo, aoSelecionar, aoLimpar, temValor } = {}) {
    return abrirBusca({ ...configBuscaContaContabil({ titulo }), aoSelecionar, aoLimpar, temValor });
}

export const textoHistoricoContabil = (r) => `${r.codigo} - ${r.nome}`;

export function configBuscaHistoricoContabil({ titulo = "Histórico contábil" } = {}) {
    return {
        titulo,
        endpoint: "/contas_movimento/busca/historico_contabil",
        placeholder: "Descrição ou código",
        item: (r) => ({ codigo: r.codigo, titulo: r.nome, detalhes: [{ icone: "fa-link", texto: relacional(r) }] }),
    };
}

export function buscarHistoricoContabil({ titulo, aoSelecionar, aoLimpar, temValor } = {}) {
    return abrirBusca({ ...configBuscaHistoricoContabil({ titulo }), aoSelecionar, aoLimpar, temValor });
}

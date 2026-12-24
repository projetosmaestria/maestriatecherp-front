import { abrirBusca } from "../modal_busca.js";

/*
 * Buscas compartilhadas da contabilidade (modal criado na hora, helpers/modal_busca.js): conta contábil (plano de contas,
 * só as analíticas ativas) e histórico contábil, com a mesma configuração em todas as telas, para o cartão ser igual em
 * todo lugar e uma mudança aqui valer em todas. API: GET /contas_movimento/busca/conta_contabil e /historico_contabil.
 *
 *   buscarContaContabil({ titulo, sinteticas, aoSelecionar, aoLimpar, temValor })   abre o modal
 *   configBuscaContaContabil({ titulo, sinteticas })   só a configuração, para telas com um "campo de busca" próprio
 *   (sinteticas: true inclui as contas sintéticas, marcadas no cartão; usado nos blocos do resumo do balancete)
 *   textoContaContabil(r)   "1.1.01.001 Caixa geral" (o texto gravado no campo da tela)
 *   buscarHistoricoContabil / configBuscaHistoricoContabil / textoHistoricoContabil   o mesmo para o histórico
 *
 * Usado em Contas movimento (contabilidade), nos parâmetros da empresa (encerramento contábil), em Imobiliária > Parâmetros gerais e nos blocos do resumo do balancete.
 */

const relacional = (r) => (r.cod_relacional && r.cod_relacional !== "0" ? `Ext. ${r.cod_relacional}` : "");

export const textoContaContabil = (r) => [r.cod_contabil, r.nome].filter(Boolean).join(" ");

export function configBuscaContaContabil({ titulo = "Conta contábil", sinteticas = false } = {}) {
    return {
        titulo,
        endpoint: "/contas_movimento/busca/conta_contabil",
        ...(sinteticas ? { params: { sinteticas: "S" } } : {}),
        placeholder: "Nome, código contábil ou reduzido",
        item: (r) => ({
            codigo: r.codigo,
            titulo: r.nome,
            subtitulo: r.cod_contabil || "",
            detalhes: [
                { icone: "fa-hashtag", texto: `Reduzido ${r.codigo}` },
                { icone: "fa-sitemap", texto: sinteticas ? (r.ana_sin === "S" ? "Sintética (soma as contas abaixo dela)" : "Analítica") : "" },
                { icone: "fa-link", texto: relacional(r) },
            ],
        }),
    };
}

export function buscarContaContabil({ titulo, sinteticas = false, aoSelecionar, aoLimpar, temValor } = {}) {
    return abrirBusca({ ...configBuscaContaContabil({ titulo, sinteticas }), aoSelecionar, aoLimpar, temValor });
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

/*
 * Conta do plano de contas referencial da Receita Federal (GET /plano_contabil_receita): só as analíticas, que são as
 * que podem ser ligadas ao plano financeiro (o SPED não aceita conta sintética). Em ordem de código; a busca olha o
 * código (com ou sem pontos) e a descrição. Usado no cadastro do plano financeiro (Dados contábeis).
 *
 *   buscarContaReceita({ titulo, aoSelecionar, aoLimpar, temValor })   abre o modal
 *   configBuscaContaReceita({ titulo })   só a configuração
 *   textoContaReceita(r)   "3.01.01.07.01.18 · (-) Aluguéis" (o texto mostrado no campo da tela)
 */
export const textoContaReceita = (r) => [r.codigo, r.descricao].filter(Boolean).join(" · ");

export function configBuscaContaReceita({ titulo = "Conta da Receita Federal" } = {}) {
    return {
        titulo,
        endpoint: "/plano_contabil_receita/",
        params: { tipo: "A", sem_orientacoes: "1" },
        placeholder: "Código (ex.: 3.01.01.07) ou descrição",
        ordem: { campo: "codigo", ordem: "asc" },
        // O código da Receita (único) fica à direita do cartão; o ID interno não aparece para o usuário
        item: (r) => ({
            codigo: r.codigo,
            titulo: r.descricao,
            subtitulo: r.superior ? r.superior.descricao : "",
            detalhes: [
                { icone: "fa-layer-group", texto: r.natureza_nome },
                { icone: "fa-info-circle", texto: r.orientacoes_resumo || "" },
            ],
        }),
    };
}

export function buscarContaReceita({ titulo, aoSelecionar, aoLimpar, temValor } = {}) {
    return abrirBusca({ ...configBuscaContaReceita({ titulo }), aoSelecionar, aoLimpar, temValor });
}

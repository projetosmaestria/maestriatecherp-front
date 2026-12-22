import { abrirBusca } from "../modal_busca.js";

/*
 * Busca de retrabalho única do Maestria ERP (mesmo molde de helpers/buscas/fornecedor.js): toda tela que vincula um
 * retrabalho (orçamento e solicitação de compra, contas a pagar) usa este módulo, para o modal ser igual em todo lugar.
 * A API (GET /retrabalho/busca) não exige a permissão da tela de Retrabalhos e só traz empresas liberadas ao usuário.
 *
 *   buscarRetrabalho({ titulo, aoSelecionar, aoLimpar, temValor })   abre o modal (todas as situações; filtro por situação)
 *   configBuscaRetrabalho({ titulo })   só a configuração, para telas com "campo de busca" próprio
 *   itemRetrabalho(r)       cartão do resultado (número e pedido/OP em destaque, cliente abaixo, produto, classificação
 *                           e abertura; selo com a situação)
 *   textoRetrabalho(r)      "código - Pedido X - Cliente", o texto gravado no campo da tela (o mesmo que a API devolve
 *                           em `retrabalho.texto` ao carregar o registro salvo)
 */

const SELOS = { A: "warning", P: "info", E: "primary", R: "success" };

const dataBr = (d) => (d && /^\d{4}-\d{2}-\d{2}/.test(d) ? `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}` : "");

export const textoRetrabalho = (r) => (r && r.texto) || (r && r.codigo ? String(r.codigo) : "");

export function itemRetrabalho(r) {
    const origem = r.pedido ? `Pedido ${r.pedido_numero || r.pedido}` : r.op ? `OP ${r.op}` : "";
    return {
        codigo: r.codigo,
        titulo: `Retrabalho ${r.codigo}${origem ? ` · ${origem}` : ""}`,
        subtitulo: [r.cliente, [r.cidade, r.uf].filter(Boolean).join(" - ")].filter(Boolean).join(" · "),
        detalhes: [
            { icone: "fa-box", texto: r.produto || "" },
            { icone: "fa-tag", texto: r.classificacao_nome || "" },
            { icone: "fa-calendar-alt", texto: dataBr(r.data_ocorrencia || r.data_abertura) },
            { icone: "fa-align-left", texto: r.descricao || "" },
        ],
        selo: r.situacao_nome ? { texto: r.situacao_nome, cor: SELOS[r.situacao] || "secondary" } : null,
    };
}

/** Configuração do modal de busca de retrabalho (sem o que fazer ao escolher). */
export function configBuscaRetrabalho({ titulo = "Selecionar retrabalho" } = {}) {
    return {
        titulo,
        endpoint: "/retrabalho/busca",
        params: {},
        placeholder: "Número, pedido, OP, cliente, produto ou descrição",
        filtros: [{
            nome: "situacao", rotulo: "Situação", padrao: "",
            opcoes: [
                { valor: "", texto: "Todos" },
                { valor: "A,P,E", texto: "Não resolvidos" },
                { valor: "R", texto: "Resolvidos" },
            ],
        }],
        item: itemRetrabalho,
    };
}

/** Abre o modal de busca de retrabalho. */
export function buscarRetrabalho({ titulo, aoSelecionar, aoLimpar, temValor } = {}) {
    return abrirBusca({ ...configBuscaRetrabalho({ titulo }), aoSelecionar, aoLimpar, temValor });
}

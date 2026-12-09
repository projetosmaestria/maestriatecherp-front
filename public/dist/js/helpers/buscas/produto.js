import { abrirBusca } from "../modal_busca.js";

/*
 * Busca de produto compartilhada do Maestria ERP (modal criado na hora, helpers/modal_busca.js): mesma configuração em
 * todas as telas que escolhem um produto para lançar (Cotações e Solicitações de compra), para o cartão ser igual em
 * todo lugar e uma mudança aqui valer em todas.
 *
 *   buscarProduto({ titulo, params, aoSelecionar, aoLimpar, temValor, detalhe })   abre o modal (ativos por padrão)
 *   configBuscaProduto({ titulo, params, detalhe })   só a configuração, para telas com um "campo de busca" próprio
 *   itemProduto(p, detalhe)   cartão do resultado: "código - descrição", grupo · marca, nº do fabricante, referência,
 *                             estoque e o selo "Com grade"; `detalhe(p)` acrescenta um texto da tela (ex.: "Já está na cotação")
 *   textoProduto(p)           "código - descrição", o texto gravado no campo da tela
 */

const qtd = (v) => (parseFloat(v) || 0).toLocaleString("pt-BR", { maximumFractionDigits: 3 });
export const textoProduto = (p) => `${p.codigo} - ${String(p.descricao || "").trim()}`;

export function itemProduto(p, detalhe = null) {
    return {
        titulo: textoProduto(p),
        subtitulo: [p.grupo_nome, p.marca_nome].filter(Boolean).join(" · "),
        detalhes: [
            { icone: "fa-barcode", texto: p.num_fabricante },
            { icone: "fa-tag", texto: p.num_original ? `Ref. ${p.num_original}` : "" },
            { icone: "fa-boxes", texto: p.estoque !== null && p.estoque !== undefined ? `Estoque atual ${qtd(p.estoque)}${p.unidade ? " " + p.unidade : ""}` : "" },
            { icone: "fa-check", texto: detalhe ? detalhe(p) || "" : "" },
        ],
        selo: p.grade ? { texto: "Com grade", cor: "secondary" } : (p.ativo === "N" ? { texto: "Inativo", cor: "secondary" } : null),
    };
}

export function configBuscaProduto({ titulo = "Selecionar produto", params = { ativo: "S" }, detalhe = null } = {}) {
    return {
        titulo,
        endpoint: "/produto/cadastro",
        params,
        placeholder: "Nome, referência, código de barras ou código (177* = código exato)",
        ordem: { campo: "descricao", ordem: "asc" },
        item: (p) => itemProduto(p, detalhe),
    };
}

export function buscarProduto({ titulo, params, detalhe, aoSelecionar, aoLimpar, temValor } = {}) {
    return abrirBusca({ ...configBuscaProduto({ titulo, params, detalhe }), aoSelecionar, aoLimpar, temValor });
}

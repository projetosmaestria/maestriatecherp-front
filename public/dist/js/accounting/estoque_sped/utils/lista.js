import { escapar, qtd, tabela, base } from "../../../helpers/acoes_registro.js";

/* Peças das listas da página de uma apuração do estoque do bloco K (saldos, correções, produção e reclassificações). */

export const LIMITE = 50;

/** Lista em tabela e, no celular, em cartões (sem rolagem lateral). Com offset, acrescenta ao fim. */
export function mostrarLista(sel, { cabecalho, linhas, cartoes, vazio, offset = 0 }) {
    if (offset) {
        $(sel).find("tbody").append(linhas.join(""));
        $(sel).find(".lista-cartoes").append(cartoes.join(""));
        return;
    }
    $(sel).html(linhas.length ? `<div class="d-none d-md-block">${tabela(cabecalho, linhas, vazio)}</div><div class="lista-cartoes d-md-none">${cartoes.join("")}</div>` : tabela(cabecalho, [], vazio));
}
export const quantidade = (v, unidade, casas = 3) => `<span class="text-nowrap grid-numero${v < 0 ? " text-danger" : ""}">${qtd(v, casas)} ${escapar(unidade)}</span>`;
export const linkProduto = (codigo, nome) => `<a href="${base()}/general/products/view/${codigo}" target="_blank" rel="noopener">${escapar(nome)}</a>`;
export const produto = (l) => `<div class="grid-titulo">${linkProduto(l.produto, l.produto_nome)}</div><div class="grid-subtitulo">Código ${l.produto} · ${escapar(l.tipo_item)} ${escapar(l.tipo_item_nome)}</div>`;

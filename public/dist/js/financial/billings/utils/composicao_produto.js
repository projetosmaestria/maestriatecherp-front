import { escapar, tabela } from "../../../helpers/acoes_registro.js";

/*
 * Composição do produto na nota de saída, só para consulta: os componentes que a nota grava sozinha a partir da
 * estrutura do cadastro (nota de saída manual, antes de gravar) ou os já gravados (visualização da nota).
 */
const qtd = (v) => (Number(v) || 0).toLocaleString("pt-BR", { maximumFractionDigits: 6 });

export const corpoComposicao = (componentes, vazio = "Este produto não tem composição no cadastro.") => `
    ${tabela([["Componente"], ["Quantidade", true]], (componentes || []).map((c) => `<tr>
        <td><div class="grid-titulo">${escapar(c.descricao || `Produto ${c.subproduto}`)}</div><div class="grid-subtitulo">Produto ${escapar(c.subproduto)}</div></td>
        <td class="text-right grid-numero">${qtd(c.quantidade)} ${escapar(c.unidade || "")}</td></tr>`), vazio)}
    ${(componentes || []).length ? '<div class="ajuda mt-2">Gravada sozinha com a nota, pela estrutura do cadastro do produto e pela quantidade do item. É usada nos relatórios e não movimenta o estoque dos componentes.</div>' : ""}`;

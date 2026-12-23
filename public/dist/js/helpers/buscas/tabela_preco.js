import { abrirBusca } from "../modal_busca.js";

/*
 * Busca de tabela de preços, a mesma em todas as telas: buscarTabelaPreco({ titulo, params, aoSelecionar, aoLimpar, temValor }).
 * `params` (objeto ou função) filtra a lista da API /tabela_preco_cadastro: sem_base (só as que não dependem de outra),
 * excluir (código a deixar de fora) e ativo.
 */
export const itemTabelaPreco = (t) => ({
    codigo: t.codigo,
    titulo: t.descricao,
    subtitulo: `${(Number(t.produtos) || 0).toLocaleString("pt-BR")} produto(s) com preço`,
    detalhes: [{ icone: "fa-calculator", texto: t.ajuste_custo === "L" ? "Ajuste pelo lucro bruto" : "Ajuste pelos preços de venda" }],
    selo: t.ativo === "N" ? { texto: "Inativa", cor: "secondary" } : t.padrao === "S" ? { texto: "Padrão", cor: "primary" } : null,
});

export const configBuscaTabelaPreco = ({ titulo = "Tabela de preços", params = {} } = {}) => ({
    titulo,
    endpoint: "/tabela_preco_cadastro/",
    params,
    placeholder: "Descrição, código externo ou código",
    ordem: { campo: "descricao", ordem: "asc" },
    item: itemTabelaPreco,
});

export const buscarTabelaPreco = ({ titulo, params, ...campo }) => abrirBusca({ ...configBuscaTabelaPreco({ titulo, params }), ...campo });

import { abrirBusca } from "../modal_busca.js";

/*
 * Busca de grade compartilhada do Maestria ERP (cadastro de grades, GET /grade), no molde de helpers/buscas/produto.js: toda
 * tela que escolhe uma grade usa este módulo. Começou na mala direta de grades.
 *
 *   buscarGrade({ titulo, params, aoSelecionar, aoLimpar, temValor })   abre o modal (ativas por padrão)
 *   configBuscaGrade({ titulo, params })   só a configuração
 *   itemGrade(g) / textoGrade(g)            cartão e o texto "código - descrição" gravado no campo
 */

const textoValido = (t) => (/[\p{L}\p{N}]/u.test(String(t ?? "")) ? String(t).trim() : "");
export const textoGrade = (g) => `${g.codigo} - ${textoValido(g.descricao)}`;

export function itemGrade(g) {
    const variacoes = Number(g.qtd_variacoes) || 0;
    return {
        codigo: g.codigo,
        titulo: textoGrade(g),
        subtitulo: [g.grupo_nome, g.subgrupo_nome, g.marca_nome].map(textoValido).filter(Boolean).join(" · "),
        detalhes: [
            { icone: "fa-tag", texto: textoValido(g.num_original) ? `Ref. ${g.num_original}` : "" },
            { icone: "fa-th", texto: textoValido(g.eixos) },
            { icone: "fa-boxes", texto: variacoes ? `${variacoes} ${variacoes === 1 ? "variação" : "variações"}` : "" },
        ],
        selo: g.ativo === "N" ? { texto: "Inativa", cor: "secondary" } : null,
    };
}

export function configBuscaGrade({ titulo = "Selecionar grade", params = { ativo: "S" } } = {}) {
    return {
        titulo,
        endpoint: "/grade",
        params,
        placeholder: "Descrição, referência, marca ou código",
        ordem: { campo: "descricao", ordem: "asc" },
        item: itemGrade,
    };
}

export function buscarGrade({ titulo, params, aoSelecionar, aoLimpar, temValor } = {}) {
    return abrirBusca({ ...configBuscaGrade({ titulo, params }), aoSelecionar, aoLimpar, temValor });
}

import { abrirBusca } from "../modal_busca.js";

/*
 * Busca de característica de produto (cadastro em Produtos > Características), igual em todas as telas que escolhem uma.
 * O endpoint é o da tela (a consulta do cadastro exige a permissão 079.01, que quem usa a característica em outra tela
 * pode não ter); ele devolve codigo, descricao, unidade e tipo (NUMERO ou TEXTO).
 */
export function configBuscaCaracteristica({ titulo = "Selecionar característica", endpoint = "/ordens_producao/busca_caracteristicas" } = {}) {
    return {
        titulo,
        endpoint,
        placeholder: "Descrição, unidade ou código",
        item: (c) => ({
            codigo: c.codigo,
            titulo: c.descricao,
            subtitulo: `Cód. ${c.codigo}`,
            detalhes: [{ icone: "fa-ruler", texto: c.unidade ? `Unidade ${c.unidade}` : "" }, { icone: "fa-tag", texto: c.tipo === "TEXTO" ? "Valor em texto" : "Valor numérico" }],
        }),
    };
}

export function buscarCaracteristica({ aoSelecionar, ...opcoes }) {
    abrirBusca({ ...configBuscaCaracteristica(opcoes), aoSelecionar });
}

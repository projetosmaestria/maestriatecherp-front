import { abrirBusca } from "../modal_busca.js";

/*
 * Busca de grupo compartilhada do Maestria ERP (modal criado na hora, helpers/modal_busca.js): grupo de produto (cad_pgru,
 * GET /grupo/) e grupo de serviço (cad_sgru, GET /grupo_servico/). Usada pelos itens sem cadastro da solicitação e da
 * cotação de compra e pelo cadastro rápido da cotação; uma mudança aqui vale em todas.
 *
 *   buscarGrupoProduto({ titulo, aoSelecionar, aoLimpar, temValor })
 *   buscarGrupoServico({ titulo, aoSelecionar, aoLimpar, temValor })
 *   textoGrupo(g)   "código - nome", o texto gravado no campo da tela
 */

export const textoGrupo = (g) => `${g.codigo} - ${String(g.nome || "").trim()}`;

export function configBuscaGrupoProduto({ titulo = "Grupo do produto" } = {}) {
    return {
        titulo,
        endpoint: "/grupo/",
        params: { ativo: "S" },
        placeholder: "Nome ou código do grupo",
        ordem: { campo: "nome", ordem: "asc" },
        item: (g) => ({
            codigo: g.codigo,
            titulo: String(g.nome || "").trim(),
            subtitulo: g.categoria_nome || "",
            detalhes: [{ icone: "fa-boxes", texto: g.qtd_produtos !== undefined ? `${Number(g.qtd_produtos) || 0} produto(s)` : "" }],
        }),
    };
}

export function configBuscaGrupoServico({ titulo = "Grupo do serviço" } = {}) {
    return {
        titulo,
        endpoint: "/grupo_servico/",
        params: {},
        placeholder: "Nome ou código do grupo",
        ordem: { campo: "nome", ordem: "asc" },
        item: (g) => ({
            codigo: g.codigo,
            titulo: String(g.nome || "").trim(),
            detalhes: [{ icone: "fa-tools", texto: g.qtd_servicos !== undefined ? `${Number(g.qtd_servicos) || 0} serviço(s)` : "" }],
        }),
    };
}

export function buscarGrupoProduto({ titulo, aoSelecionar, aoLimpar, temValor } = {}) {
    return abrirBusca({ ...configBuscaGrupoProduto({ titulo }), aoSelecionar, aoLimpar, temValor });
}

export function buscarGrupoServico({ titulo, aoSelecionar, aoLimpar, temValor } = {}) {
    return abrirBusca({ ...configBuscaGrupoServico({ titulo }), aoSelecionar, aoLimpar, temValor });
}

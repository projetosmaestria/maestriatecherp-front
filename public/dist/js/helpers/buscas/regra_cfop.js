import { abrirBusca } from "../modal_busca.js";

/*
 * Busca de regra de CFOP compartilhada do Maestria ERP (modal criado na hora, helpers/modal_busca.js; API GET /regra_cfop/,
 * que busca por CFOP de 3 ou 4 dígitos, descrição e código). Usada no cadastro de transações (as oito regras e o
 * CFOP relacional); uma mudança aqui vale em todas.
 *
 *   buscarRegraCfop({ titulo, entSai, aoSelecionar, aoLimpar, temValor })   abre o modal
 *   configBuscaRegraCfop({ titulo, entSai })   só a configuração, para telas com um "campo de busca" próprio
 *     entSai: "E" | "S" | função que devolve o valor na hora (vazio = as duas)
 *   textoRegraCfop(r)   "102 - descrição", o texto gravado no campo da tela
 *   sufixoRegraCfop(r)  os 3 dígitos da regra ("102")
 */

export const sufixoRegraCfop = (r) => String((r && r.cfop && r.cfop.sufixo) || (r && typeof r.cfop === "string" ? r.cfop : "") || "").trim();
export const textoRegraCfop = (r) => `${sufixoRegraCfop(r) || r.codigo} - ${r.descricao}`;

export function configBuscaRegraCfop({ titulo, entSai = "" } = {}) {
    const sentido = () => (typeof entSai === "function" ? entSai() : entSai) || "";
    return {
        titulo: titulo || (sentido() ? `Regra de CFOP (${sentido() === "E" ? "entrada" : "saída"})` : "Regra de CFOP"),
        endpoint: "/regra_cfop/",
        params: () => (sentido() ? { ent_sai: sentido() } : {}),
        placeholder: "CFOP ou descrição",
        ordem: { campo: "codigo", ordem: "asc" },
        item: (r) => ({
            codigo: r.codigo,
            titulo: r.descricao,
            subtitulo: r.cfop && r.cfop.gerados && r.cfop.gerados.length ? `CFOP ${r.cfop.gerados.join(", ")}` : `CFOP ${sufixoRegraCfop(r)}`,
            detalhes: [{ icone: "fa-filter", texto: r.condicoes || "" }],
            selo: r.situacao === "Inativa" ? { texto: "Inativa", cor: "secondary" } : null,
        }),
    };
}

export function buscarRegraCfop({ titulo, entSai, aoSelecionar, aoLimpar, temValor } = {}) {
    return abrirBusca({ ...configBuscaRegraCfop({ titulo, entSai }), aoSelecionar, aoLimpar, temValor });
}

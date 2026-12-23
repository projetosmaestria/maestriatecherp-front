import { abrirBusca } from "../modal_busca.js";

/*
 * Busca de classificação fiscal (NCM) compartilhada do Maestria ERP, no molde de helpers/buscas/fornecedor.js.
 *
 *   buscarClassificacaoFiscal({ titulo, aoSelecionar, aoLimpar, temValor })   abre o modal
 *   configBuscaClassificacaoFiscal({ titulo })   só a configuração, para telas com "campo de busca" próprio
 *   textoClassificacaoFiscal(c)                  "9405.42.00 - Luminárias...", o texto gravado no campo da tela
 */

/** Último nível da descrição (a da tabela traz todos, separados por ";"); se for curto demais, com o nível de cima. */
function ultimoNivel(texto) {
    const niveis = String(texto || "").split(";").map((t) => t.replace(/^[\s-]+/, "").replace(/[\s:.]+$/, "").trim()).filter(Boolean);
    const ultimo = niveis.pop() || "";
    return ultimo.length < 25 && niveis.length ? `${niveis.pop()} › ${ultimo}` : ultimo;
}

export const textoClassificacaoFiscal = (c) => `${c.ncm} - ${ultimoNivel(c.descricao)}`;

export function configBuscaClassificacaoFiscal({ titulo = "Classificação fiscal (NCM)" } = {}) {
    return {
        titulo,
        endpoint: "/class_fiscal/",
        placeholder: "NCM (ex.: 8539.51) ou descrição",
        ordem: { campo: "ncm", ordem: "asc" },
        item: (c) => ({ codigo: c.codigo, titulo: `${c.ncm}${c.ex && c.ex !== "00" ? ` ex ${c.ex}` : ""}`, subtitulo: ultimoNivel(c.descricao) }),
    };
}

export function buscarClassificacaoFiscal({ titulo, aoSelecionar, aoLimpar, temValor } = {}) {
    return abrirBusca({ ...configBuscaClassificacaoFiscal({ titulo }), aoSelecionar, aoLimpar, temValor });
}

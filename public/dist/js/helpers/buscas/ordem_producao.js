import { abrirBusca } from "../modal_busca.js";

/*
 * Busca de ordem de produção compartilhada do Maestria ERP (modal criado na hora, helpers/modal_busca.js): a mesma em todas
 * as telas que escolhem uma OP, para o cartão ser igual em todo lugar e uma mudança aqui valer em todas. Usa a listagem
 * GET /ordens_producao/lista (texto, situação, total e as empresas/OPs que o usuário pode ver).
 *
 *   buscarOrdemProducao({ titulo, situacao, aoSelecionar, aoLimpar, temValor })   abre o modal (abertas por padrão)
 *   configBuscaOrdemProducao({ titulo, situacao })   só a configuração, para telas com um "campo de busca" próprio
 *   itemOrdemProducao(o)    cartão: "OP n · produto", código da produção, quantidade, início/previsão, responsável e a situação
 *   textoOrdemProducao(o)   "OP n - produto", o texto gravado no campo da tela
 */

const qtd = (v) => (parseFloat(v) || 0).toLocaleString("pt-BR", { maximumFractionDigits: 4 });
const data = (d) => (/^\d{4}-\d{2}-\d{2}/.test(String(d || "")) ? String(d).slice(0, 10).split("-").reverse().join("/") : "");
const SITUACOES = { A: ["Não iniciada", "secondary"], N: ["Em andamento", "primary"], P: ["Pausada", "warning"], E: ["Encerrada", "success"] };

export const textoOrdemProducao = (o) => `OP ${o.codigo} - ${String(o.produto_descricao || "").trim()}`;

export function itemOrdemProducao(o) {
    const [situacao, cor] = SITUACOES[o.situacao === "E" ? "E" : o.situacao_calc] || ["", "secondary"];
    return {
        codigo: o.codigo,
        titulo: textoOrdemProducao(o),
        subtitulo: [o.cod_producao ? `Produção ${o.cod_producao}` : "", o.referencia ? `Ref. ${o.referencia}` : ""].filter(Boolean).join(" · "),
        detalhes: [
            { icone: "fa-cubes", texto: `${qtd(o.quantidade)} ${o.unidade || ""}`.trim() },
            { icone: "fa-play", texto: o.inicio ? `Início ${data(o.inicio)}` : "" },
            { icone: "fa-flag-checkered", texto: o.situacao === "E" ? (o.termino ? `Encerrada em ${data(o.termino)}` : "") : (o.previsao ? `Previsão ${data(o.previsao)}` : "") },
            { icone: "fa-user", texto: o.responsavel_nome || "" },
        ],
        selo: o.atrasada === "S" && o.situacao !== "E" ? { texto: "Atrasada", cor: "danger" } : (situacao ? { texto: situacao, cor } : null),
    };
}

/** Configuração do modal de busca de OP (sem o que fazer ao escolher). situacao: "abertas" (padrão), "E" ou "" (todas). */
export function configBuscaOrdemProducao({ titulo = "Selecionar ordem de produção", situacao = "abertas" } = {}) {
    return {
        titulo,
        endpoint: "/ordens_producao/lista",
        placeholder: "Número da OP, código da produção, produto, pedido ou cliente",
        // Mais recentes primeiro, com ou sem busca (o número da OP é a referência do chão de fábrica)
        ordem: { campo: "codigo", ordem: "desc" },
        filtros: [{
            nome: "situacao", rotulo: "Situação", padrao: situacao,
            opcoes: [{ valor: "abertas", texto: "Abertas" }, { valor: "E", texto: "Encerradas" }, { valor: "", texto: "Todas" }],
        }],
        item: itemOrdemProducao,
    };
}

/** Abre o modal de busca de ordem de produção. */
export function buscarOrdemProducao({ titulo, situacao, aoSelecionar, aoLimpar, temValor } = {}) {
    return abrirBusca({ ...configBuscaOrdemProducao({ titulo, situacao }), aoSelecionar, aoLimpar, temValor });
}

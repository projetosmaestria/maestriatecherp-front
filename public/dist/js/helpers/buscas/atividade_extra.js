import { abrirBusca } from "../modal_busca.js";

/*
 * Busca de atividade extra classe única do Maestria ERP (mesmo molde de helpers/buscas/cliente.js): toda tela que escolhe
 * uma atividade usa este módulo (GET /extra_classe: só as das empresas liberadas ao usuário).
 *
 *   buscarAtividadeExtra({ titulo, params, aoSelecionar, aoLimpar, temValor })   abre o modal (ativas e não concluídas por padrão)
 *   configBuscaAtividadeExtra({ titulo, params })   só a configuração, para telas com "campo de busca" próprio
 *   itemAtividadeExtra(r)     cartão do resultado (tipo, responsável, aulas e vagas)
 *   textoAtividadeExtra(r)    "código - descrição", o texto gravado no campo da tela
 */

const dataBr = (v) => (v ? String(v).slice(0, 10).split("-").reverse().join("/") : "");
export const textoAtividadeExtra = (r) => `${r.codigo} - ${String(r.descricao || "").trim()}`;

/** "12 de 20 matrículas" (sem capacidade: "12 matrículas"). */
export function textoOcupacao(r) {
    const n = Number(r.qtd_matriculas) || 0;
    const capacidade = Number(r.capacidade) || 0;
    if (capacidade) return `${n} de ${capacidade} ${capacidade === 1 ? "matrícula" : "matrículas"}`;
    return `${n} ${n === 1 ? "matrícula" : "matrículas"}`;
}

export const atividadeLotada = (r) => Number(r.capacidade) > 0 && Number(r.qtd_matriculas) >= Number(r.capacidade);

export function itemAtividadeExtra(r) {
    const periodo = r.primeira_aula ? `${dataBr(r.primeira_aula)}${r.ultima_aula && r.ultima_aula !== r.primeira_aula ? ` a ${dataBr(r.ultima_aula)}` : ""}` : "Sem aulas";
    return {
        codigo: r.codigo,
        titulo: String(r.descricao || "").trim(),
        subtitulo: r.nome_tipo || "",
        detalhes: [
            { icone: "fa-calendar-alt", texto: periodo },
            { icone: "fa-user-tie", texto: r.nome_responsavel || "" },
            { icone: "fa-users", texto: textoOcupacao(r) },
        ],
        selo: atividadeLotada(r) ? { texto: "Lotada", cor: "warning" } : null,
    };
}

export function configBuscaAtividadeExtra({ titulo = "Selecionar atividade", params = { ativo: "S", concluido: "N" } } = {}) {
    return {
        titulo,
        endpoint: "/extra_classe/",
        params,
        placeholder: "Atividade, tipo, responsável ou código",
        ordem: { campo: "descricao", ordem: "asc" },
        item: itemAtividadeExtra,
    };
}

export function buscarAtividadeExtra({ titulo, params, aoSelecionar, aoLimpar, temValor } = {}) {
    return abrirBusca({ ...configBuscaAtividadeExtra({ titulo, params }), aoSelecionar, aoLimpar, temValor });
}

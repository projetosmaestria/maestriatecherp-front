import { abrirBusca } from "../modal_busca.js";

/*
 * Busca de aluno em turma única do Maestria ERP (mesmo molde de helpers/buscas/cliente.js): toda tela que escolhe o
 * contrato de um aluno ativo em alguma turma da Pedagogia usa este módulo (GET /turma_transferencia/contratos: só as
 * turmas das empresas liberadas ao usuário; os mais recentes sem busca, ordem alfabética durante a busca).
 *
 *   buscarAlunoTurma({ titulo, aoSelecionar, aoLimpar, temValor })   abre o modal
 *   configBuscaAlunoTurma({ titulo })   só a configuração, para telas com "campo de busca" próprio
 *   itemAlunoTurma(r)    cartão do resultado (nome, contrato, CPF e as turmas em que está ativo)
 *   textoAlunoTurma(r)   "nome (contrato N)", o texto gravado no campo da tela
 */

const textoValido = (t) => (/[\p{L}\p{N}]/u.test(String(t ?? "")) ? String(t).trim() : "");
const cpf = (v) => {
    const n = String(v ?? "").replace(/\D/g, "");
    if (n.length === 11 && !/^0+$/.test(n)) return n.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4");
    return "";
};

export const nomeAlunoTurma = (r) => textoValido(r && (r.nome ?? r.nome_aluno)) || (r && r.contrato ? `Contrato ${r.contrato}` : "");
export const textoAlunoTurma = (r) => `${nomeAlunoTurma(r)} (contrato ${r.contrato})`;

export function itemAlunoTurma(r) {
    const qtd = Number(r.qtd_turmas) || 0;
    return {
        codigo: r.contrato,
        titulo: nomeAlunoTurma(r),
        subtitulo: `Contrato ${r.contrato}`,
        detalhes: [
            { icone: "fa-id-card", texto: cpf(r.cpf) ? `CPF ${cpf(r.cpf)}` : "" },
            { icone: "fa-users", texto: r.turmas ? `${qtd > 1 ? `${qtd} turmas: ` : "Turma "}${r.turmas}` : "" },
        ],
        selo: qtd > 1 ? { texto: `${qtd} turmas`, cor: "info" } : null,
    };
}

/** Configuração do modal de busca de aluno em turma (lista grande: recentes sem busca, alfabética na busca). */
export function configBuscaAlunoTurma({ titulo = "Selecionar aluno" } = {}) {
    return {
        titulo,
        endpoint: "/turma_transferencia/contratos",
        params: {},
        placeholder: "Nome do aluno, turma ou número do contrato",
        ordem: { campo: "recente", ordem: "desc" },
        ordemBusca: { campo: "nome", ordem: "asc" },
        item: itemAlunoTurma,
    };
}

/** Abre o modal de busca de aluno em turma. */
export function buscarAlunoTurma({ titulo, aoSelecionar, aoLimpar, temValor } = {}) {
    return abrirBusca({ ...configBuscaAlunoTurma({ titulo }), aoSelecionar, aoLimpar, temValor });
}

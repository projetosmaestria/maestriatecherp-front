import { abrirBusca } from "../modal_busca.js";

/*
 * Busca de disciplina única do Maestria ERP (mesmo molde de helpers/buscas/cliente.js): toda tela que escolhe uma
 * disciplina da Pedagogia usa este módulo (GET /disciplina, só consulta; o cadastro continua no desktop).
 *
 *   buscarDisciplina({ titulo, aoSelecionar, aoLimpar, temValor, params })   abre o modal (ativas por padrão)
 *   configBuscaDisciplina({ titulo, params })   só a configuração, para telas com "campo de busca" próprio
 *   itemDisciplina(r)     cartão do resultado (descrição, sigla, aulas e carga horária, valor da hora-aula)
 *   textoDisciplina(r)    "código - descrição (sigla)", o texto gravado no campo da tela
 * params: filtros do /disciplina/ ({ ativo: "S" } por padrão; {} inclui as inativas).
 */

const textoValido = (t) => (/[\p{L}\p{N}]/u.test(String(t ?? "")) ? String(t).trim() : "");
export const horasMinutos = (minutos) => {
    const m = Math.round(Number(minutos) || 0);
    return `${Math.floor(m / 60)}h${String(m % 60).padStart(2, "0")}`;
};

export const nomeDisciplina = (r) => textoValido(r && (r.descricao ?? r.nome_disciplina)) || (r && r.codigo ? `Disciplina ${r.codigo}` : "");
export const textoDisciplina = (r) => {
    const sigla = textoValido(r.sigla ?? r.sigla_disciplina);
    return `${r.codigo ?? r.disciplina} - ${nomeDisciplina(r)}${sigla ? ` (${sigla})` : ""}`;
};

export function itemDisciplina(r) {
    const aulas = Number(r.qtd_aulas) || 0;
    return {
        codigo: r.codigo,
        titulo: nomeDisciplina(r),
        subtitulo: textoValido(r.sigla) ? `Sigla ${r.sigla}` : "",
        detalhes: [
            { icone: "fa-chalkboard-teacher", texto: aulas ? `${aulas} ${aulas === 1 ? "aula" : "aulas"} · ${horasMinutos(r.carga_minutos)}` : "Sem aulas cadastradas" },
            { icone: "fa-dollar-sign", texto: Number(r.valor_hora) ? `Hora-aula ${Number(r.valor_hora).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}` : "" },
            { icone: "fa-graduation-cap", texto: Number(r.qtd_cursos) ? `Em ${r.qtd_cursos} ${Number(r.qtd_cursos) === 1 ? "curso" : "cursos"}` : "" },
        ],
        selo: r.ativo === "N" ? { texto: "Inativa", cor: "secondary" } : null,
    };
}

/** Configuração do modal de busca de disciplina (lista pequena: sempre em ordem alfabética). */
export function configBuscaDisciplina({ titulo = "Selecionar disciplina", params = { ativo: "S" } } = {}) {
    return {
        titulo,
        endpoint: "/disciplina/",
        params,
        placeholder: "Descrição, sigla ou código",
        ordem: { campo: "descricao", ordem: "asc" },
        item: itemDisciplina,
    };
}

/** Abre o modal de busca de disciplina. */
export function buscarDisciplina({ titulo, params, aoSelecionar, aoLimpar, temValor } = {}) {
    return abrirBusca({ ...configBuscaDisciplina({ titulo, params }), aoSelecionar, aoLimpar, temValor });
}

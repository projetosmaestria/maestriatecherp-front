import { iniciarListagemEditora, escapar } from "../editora/listagem.js";

/*
 * Editora > Cadastro > Tipos de periódico (TfrmTipoPeriodico do desktop, permissão 401): busca por nome ou código,
 * filtro avançado, colunas, exclusão em lote (tipo usado em periódicos não sai) e exportação.
 */
iniciarListagemEditora({
    tela: "editora_tipos_periodico", rota: "periodical_types", endpoint: "/editora/tipo_periodico",
    singular: "tipo", plural: "tipos de periódico", feminino: false, ordemPadrao: "nome",
    desenhos: {
        tipo_periodico: (r) => `<div class="grid-titulo">${escapar(r.nome)}</div>${r.observacoes ? `<div class="grid-subtitulo">${escapar(r.observacoes.length > 90 ? r.observacoes.slice(0, 90) + "…" : r.observacoes)}</div>` : ""}`,
    },
    prioridade: { nome: 1, qtd_periodicos: 4 },
    avisoExcluir: "O tipo usado em algum periódico não é excluído: troque o tipo nesses periódicos antes.",
});

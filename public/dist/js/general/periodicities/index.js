import { iniciarListagemEditora, escapar } from "../editora/listagem.js";

/*
 * Editora > Cadastro > Periodicidades (TfrmPeriodicidade do desktop, permissão 402): busca por nome ou código,
 * filtro avançado, colunas, exclusão em lote (periodicidade em uso não sai) e exportação.
 */
iniciarListagemEditora({
    tela: "editora_periodicidades", rota: "periodicities", endpoint: "/editora/periodicidade",
    singular: "periodicidade", plural: "periodicidades", feminino: true, ordemPadrao: "periodo_dias",
    desenhos: {
        periodicidade: (r) => `<div class="grid-titulo">${escapar(r.nome)}</div>`,
    },
    prioridade: { nome: 1, periodo_dias: 4 },
    avisoExcluir: "A periodicidade usada em periódicos, planos de assinatura, orçamentos ou tabelas de preço não é excluída.",
});

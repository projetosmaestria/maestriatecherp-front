import { iniciarListagemEditora, escapar } from "../editora/listagem.js";
import { criarPrevia } from "./utils/detalhe.js";

/*
 * Editora > Cadastro > Periódicos (TfrmPeriodico do desktop, permissão 403): busca por periódico, tipo,
 * periodicidade ou código, situação, filtro avançado, colunas, prévia, exclusão em lote (periódico com edições ou
 * usado em orçamentos não sai: o caminho é inativar) e exportação.
 */
iniciarListagemEditora({
    tela: "editora_periodicos", rota: "periodicals", endpoint: "/editora/periodico",
    singular: "periódico", plural: "periódicos", feminino: false, ordemPadrao: "nome",
    filtrosRapidos: () => ({ situacao: $("#filtro_situacao").val() }),
    restaurarRapidos: (salvos) => { if (salvos.situacao !== undefined) $("#filtro_situacao").val(salvos.situacao); },
    limparRapidos: () => $("#filtro_situacao").val("S"),
    desenhos: {
        periodico: (r) => `<div class="grid-titulo">${escapar(r.nome) || `Periódico ${r.codigo}`}</div>`
            + `<div class="grid-subtitulo">${escapar([r.tipo_nome, r.periodicidade_nome].filter(Boolean).join(" · "))}</div>`,
    },
    prioridade: { nome: 1, situacao: 4, periodicidade: 5 },
    criarPrevia,
    avisoExcluir: "O periódico com edições ou usado em orçamentos e contratos não é excluído: inative-o. Sem uso, os planos de assinatura saem junto.",
});

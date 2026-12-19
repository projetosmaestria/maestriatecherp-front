import { iniciarListagemEditora, escapar } from "../editora/listagem.js";

/*
 * Editora > Cadastro > Mídias (TfrmMidias do desktop, permissão 404): busca por nome ou código, filtro avançado,
 * colunas, exclusão em lote (mídia usada em plano de assinatura, periódico ou edição não sai) e exportação.
 */
iniciarListagemEditora({
    tela: "editora_midias", rota: "periodical_media", endpoint: "/editora/midia",
    singular: "mídia", plural: "mídias", feminino: true, ordemPadrao: "nome",
    desenhos: {
        midia: (r) => {
            const uso = [];
            if (r.qtd_periodicos) uso.push(`${r.qtd_periodicos} periódico${r.qtd_periodicos > 1 ? "s" : ""}`);
            if (r.qtd_edicoes) uso.push(`${r.qtd_edicoes} ${r.qtd_edicoes > 1 ? "edições" : "edição"}`);
            return `<div class="grid-titulo">${escapar(r.nome)}</div><div class="grid-subtitulo">${uso.length ? `Usada em ${uso.join(" e ")}` : "Sem uso"}</div>`;
        },
    },
    prioridade: { nome: 1, qtd_periodicos: 4 },
    avisoExcluir: "A mídia usada em plano de assinatura, periódico ou edição não é excluída: troque a mídia nesses planos antes.",
});

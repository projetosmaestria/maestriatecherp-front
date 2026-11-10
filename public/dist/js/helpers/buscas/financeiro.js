/*
 * Buscas compartilhadas dos cadastros financeiros (plano financeiro, centro de custo, projeto e atividade do projeto),
 * para o modal ser igual em todas as telas (regra "Buscas de registros reutilizadas" do CLAUDE.md). Cada função devolve
 * só a configuração do abrirBusca (helpers/modal_busca.js); a tela junta o que fazer ao escolher:
 *
 *   abrirBusca({ ...configBuscaPlanoFinanceiro(), aoSelecionar: (r) => ..., aoLimpar, temValor })
 *   textoPlanoFinanceiro(r) -> "120 - Vendas"   (o mesmo texto usado ao carregar o registro salvo)
 *
 * Usado em Contas a receber e Links de pagamento (as demais telas trocam quando forem refeitas).
 */

export const configBuscaPlanoFinanceiro = ({ titulo = "Plano financeiro" } = {}) => ({
    titulo,
    endpoint: "/plano_financeiro/",
    params: { ativo: "S" },
    placeholder: "Nome ou código",
    ordem: { campo: "nome", ordem: "asc" },
    item: (r) => ({
        codigo: r.codigo,
        titulo: r.nome,
        subtitulo: r.cod_contabil || "",
        selo: r.receita_despesa === "R" ? { texto: "Receita", cor: "success" } : r.receita_despesa === "D" ? { texto: "Despesa", cor: "danger" } : null,
    }),
});
export const textoPlanoFinanceiro = (r) => `${r.codigo} - ${r.nome}`;

export const configBuscaCentroCusto = ({ titulo = "Centro de custo" } = {}) => ({
    titulo,
    endpoint: "/centro_custo/",
    params: { ativo: "S" },
    placeholder: "Nome ou código",
    ordem: { campo: "nome", ordem: "asc" },
    item: (r) => ({ codigo: r.codigo, titulo: r.nome }),
});
export const textoCentroCusto = (r) => `${r.codigo} - ${r.nome}`;

export const configBuscaProjeto = ({ titulo = "Projeto" } = {}) => ({
    titulo,
    endpoint: "/projeto/",
    params: { ativo: "S" },
    placeholder: "Descrição do projeto",
    ordem: { campo: "id_projeto", ordem: "desc" },
    item: (r) => ({ codigo: r.id_projeto, titulo: r.descricao }),
});
export const textoProjeto = (r) => `${r.id_projeto} - ${r.descricao}`;

/** Atividades de um projeto (o projeto precisa estar escolhido). */
export const configBuscaAtividade = (projeto) => ({
    titulo: `Atividades do projeto ${projeto}`,
    endpoint: "/projeto_atividade/",
    params: () => ({ id_projeto: projeto }),
    placeholder: "Descrição da atividade",
    ordem: { campo: "id_atividade", ordem: "desc" },
    item: (r) => ({ codigo: r.id_atividade, titulo: r.descricao }),
});
export const textoAtividade = (r) => `${r.id_atividade} - ${r.descricao}`;

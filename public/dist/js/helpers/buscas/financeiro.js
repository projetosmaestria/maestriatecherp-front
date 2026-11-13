/*
 * Buscas compartilhadas dos cadastros financeiros (plano financeiro, centro de custo, projeto e atividade do projeto),
 * para o modal ser igual em todas as telas (regra "Buscas de registros reutilizadas" do CLAUDE.md). Cada função devolve
 * só a configuração do abrirBusca (helpers/modal_busca.js); a tela junta o que fazer ao escolher:
 *
 *   abrirBusca({ ...configBuscaPlanoFinanceiro(), aoSelecionar: (r) => ..., aoLimpar, temValor })
 *   textoPlanoFinanceiro(r) -> "120 - Vendas"   (o mesmo texto usado ao carregar o registro salvo)
 *
 * Usado em Contas a receber e Links de pagamento (as demais telas trocam quando forem refeitas).
 *
 * Seleção de vários registros num campo (select2 com busca na API, pela mesma configuração do modal):
 *
 *   selecaoMultipla($("#projetos"), configBuscaProjeto(), { placeholder: "Todos" })
 *   marcarSelecionados($("#projetos"), [{ codigo: 3, nome: "Obra" }], textoProjeto)  // preenche com os já escolhidos
 *
 * Usado no DRE Gerencial e no cadastro de Modelos de DRE (filtros padrão).
 */

import { api_get } from "../api/get.js";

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

/**
 * Select2 de seleção múltipla que busca na API pela configuração de uma busca deste arquivo (endpoint, params, ordem,
 * item): o texto de cada opção é "código - título", igual ao gravado ao carregar o registro salvo.
 */
export function selecaoMultipla($select, config, { placeholder = "Todos", desabilitado = false, porPagina = 30 } = {}) {
    const extras = () => (typeof config.params === "function" ? config.params() : config.params || {});
    $select.select2({
        theme: "bootstrap4",
        width: "100%",
        language: "pt-BR",
        placeholder,
        allowClear: true,
        disabled: desabilitado,
        closeOnSelect: false,
        ajax: {
            delay: 300,
            transport: (params, sucesso, falha) => {
                const termo = (params.data.term || "").trim();
                const pagina = params.data.page || 1;
                const ordem = (termo && config.ordemBusca) || config.ordem;
                api_get(config.endpoint, {
                    ...extras(),
                    texto: termo,
                    offset: (pagina - 1) * porPagina,
                    limit: porPagina,
                    ...(ordem ? { ordem: JSON.stringify([ordem]) } : {}),
                }).then((r) => (r && Array.isArray(r.data) ? sucesso(r) : falha())).catch(falha);
            },
            processResults: (r, params) => {
                const pagina = params.page || 1;
                return {
                    results: r.data.map((reg) => {
                        const i = config.item(reg);
                        return { id: String(i.codigo), text: `${i.codigo} - ${i.titulo}` };
                    }),
                    pagination: { more: pagina * porPagina < (Number(r.total) || 0) },
                };
            },
        },
    });
    return $select;
}

/** Marca no select os registros já escolhidos ({ codigo, nome }), criando as opções que ainda não existem. */
export function marcarSelecionados($select, itens, texto = (i) => `${i.codigo} - ${i.nome}`) {
    const valores = [];
    (itens || []).forEach((i) => {
        const valor = String(i.codigo);
        if (!$select.find(`option[value="${valor}"]`).length) $select.append(new Option(texto(i), valor, false, false));
        valores.push(valor);
    });
    $select.val(valores).trigger("change");
}

/** Registros escolhidos no select como { codigo, nome } (o nome sem o código), para guardar e descrever os filtros. */
export function selecionados($select) {
    return ($select.select2("data") || []).filter((d) => d.id !== "").map((d) => ({
        codigo: Number(d.id),
        nome: String(d.text || "").replace(new RegExp(`^${d.id} - `), ""),
    }));
}

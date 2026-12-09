import { base, itensMenu as montarItens, abrirTelaFiltrada, condicaoEm } from "../../../helpers/acoes_registro.js";
import { salvarComoModelo, novoDoModelo } from "./modelos.js";

/*
 * Menu "Mais ações" do projeto (linha da listagem e prévia), com o que faz sentido do menu da consulta de projetos do
 * SAX desktop (decisão 16 de ../api/docs/projetos/decisoes.md): abre Contas a pagar, Contas a receber, Orçamentos,
 * Pedidos de venda e Ordens de produção já com o filtro avançado do projeto, as atividades do projeto e uma nova atividade nele.
 * Sem a permissão da tela de destino o item aparece e o clique mostra o aviso (data-aviso-<ação> da .tela).
 * "Painel do projeto" abre project/project_panel?projeto=ID (o painel monta o menu sem esse item: semPainel).
 * O relatório do projeto (Imprimir do desktop) fica para a etapa seguinte.
 * Modelos de projeto (etapa 5 da gestão de projetos): "Salvar como modelo" nos projetos (1023.06) e "Novo projeto a
 * partir deste modelo" nos modelos (1023.02), só quando a base já tem os modelos (p.modelo "S" ou "N"); ver ./modelos.js.
 */

const projetos = new Map();
export function lembrar(p) {
    const codigo = p && (p.id_projeto ?? p.codigo);
    if (codigo === undefined || codigo === null) return;
    projetos.set(String(codigo), { ...(projetos.get(String(codigo)) || {}), codigo, descricao: p.descricao, modelo: p.modelo });
}

const GRUPOS = [
    ["Ver deste projeto", [
        ["painel", "fa-chart-line", "Painel do projeto"],
        ["cronograma", "fa-project-diagram", "Cronograma (Gantt)"],
        ["tarefas", "fa-check-square", "Tarefas"],
        ["pagar", "fa-file-invoice-dollar", "Contas a pagar"],
        ["receber", "fa-hand-holding-usd", "Contas a receber"],
        ["orcamentos", "fa-file-alt", "Orçamentos de venda"],
        ["pedidos", "fa-shopping-cart", "Pedidos de venda"],
        ["ops", "fa-industry", "Ordens de produção"],
        ["atividades", "fa-tasks", "Atividades"],
    ]],
    ["Ações", [
        ["nova-atividade", "fa-plus", "Nova atividade"],
    ]],
];

// Itens dos modelos: só aparecem quando a base tem os modelos (o registro traz modelo "S" ou "N")
const SALVAR_MODELO = ["salvar-modelo", "fa-clone", "Salvar como modelo", { permissao: "modelos" }];
const NOVO_DO_MODELO = ["novo-do-modelo", "fa-copy", "Novo projeto a partir deste modelo", { permissao: "novo" }];

export function itensMenu(p, { semPainel = false } = {}) {
    lembrar(p);
    const modelo = p.modelo === "S" ? [NOVO_DO_MODELO] : p.modelo === "N" ? [SALVAR_MODELO] : [];
    const grupos = GRUPOS.map(([titulo, itens]) => [titulo, [
        ...(titulo === "Ações" ? modelo : []),
        ...itens.filter(([acao]) => !semPainel || acao !== "painel"),
    ]]);
    return montarItens(grupos, { atributo: "acao-projeto", codigo: p.id_projeto ?? p.codigo });
}

/** Endereço do Painel do projeto (módulo Projetos), já com o projeto escolhido. */
export const urlPainel = (codigo) => `${base()}/project/project_panel?projeto=${encodeURIComponent(codigo)}`;

// Rota das atividades no mesmo menu (Financeiro ou módulo Projetos) em que a tela foi aberta
const rotaAtividades = () => (String($(".tela[data-rota]").first().data("rota") || "").startsWith("project/") ? "project" : "financial") + "/project_activities";

/** Abre a tela de origem (pagar, receber, orcamentos, pedidos, ops) já filtrada pelo projeto (também na tela inicial). */
export function atalho(p, destino) {
    const condicao = condicaoEm("projeto", p.codigo, `${p.codigo} - ${String(p.descricao || "").trim() || `Projeto ${p.codigo}`}`);
    switch (destino) {
        // Todas as situações e sem período: o histórico inteiro do projeto
        case "pagar":
            return abrirTelaFiltrada({ chave: "pagamentos", rota: "financial/payments", condicao, filtros: { texto: "", situacao: "todos", aprovado: "", filial: "", data_inicial: "", data_final: "" } });
        case "receber":
            return abrirTelaFiltrada({ chave: "recebimentos", rota: "financial/receipts", condicao, filtros: { situacao: "todos", texto: "", filial: "", tipo_data: "vencimento", data_inicial: "", data_final: "", agrupamento: "gerado" } });
        case "orcamentos": case "pedidos": {
            const filtros = { texto: "", situacao: "todas", status: "", origem: "", filial: "", data_tipo: "cadastro", data_inicio: "", data_fim: "" };
            return abrirTelaFiltrada({ chave: `vendas_${destino}`, rota: destino === "pedidos" ? "general/sales" : "general/quotes", condicao, filtros });
        }
        // OPs dos pedidos de origem do projeto (campo "Projeto (obra) do pedido" do filtro avançado das OPs), todas as situações
        case "ops":
            return abrirTelaFiltrada({ chave: "ordens_producao", rota: "ppcp/production_orders", condicao, filtros: { texto: "", situacao: "", filial: "", data_inicial: "", data_final: "" } });
        default: return null;
    }
}

export function ligarAcoesProjeto() {
    $(document).on("click", "[data-acao-projeto]", function (e) {
        e.preventDefault();
        const acao = $(this).data("acao-projeto");
        const p = projetos.get(String($(this).data("codigo"))) || { codigo: $(this).data("codigo") };
        if (acao === "painel") location.href = urlPainel(p.codigo);
        else if (acao === "cronograma") location.href = `${base()}/project/schedule?projeto=${encodeURIComponent(p.codigo)}`;
        else if (acao === "tarefas") location.href = `${base()}/project/tasks?projeto=${encodeURIComponent(p.codigo)}`;
        else if (acao === "salvar-modelo") salvarComoModelo(p);
        else if (acao === "novo-do-modelo") novoDoModelo(p);
        else if (acao === "atividades") location.href = `${base()}/${rotaAtividades()}?projeto=${encodeURIComponent(p.codigo)}`;
        else if (acao === "nova-atividade") location.href = `${base()}/${rotaAtividades()}/create?projeto=${encodeURIComponent(p.codigo)}`;
        else atalho(p, acao);
    });
}

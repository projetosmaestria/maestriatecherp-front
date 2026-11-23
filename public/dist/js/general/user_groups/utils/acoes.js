import { escapar, base, itensMenu as montarItens, abrirTelaFiltrada, condicaoEm } from "../../../helpers/acoes_registro.js";

/*
 * Menu "Mais ações" do grupo de usuários (botão ▾ ao lado de "Ver" na linha da grid). O menu de contexto da consulta de
 * grupos do SAX desktop (VENDAS/view/uFrmGrupoUsuario.pas) tem só "Permissões de Acesso" (407.06), que abre a árvore de
 * permissões do grupo; aqui ela abre a tela general/user_groups/permissions/:id. Os demais itens são atalhos da web:
 * os colaboradores do grupo (Colaboradores já filtrada, 003.01) e "Duplicar" (Novo + Permissões de Acesso).
 * Sem a permissão o item aparece e o clique mostra o aviso (data-aviso-<ação> da .tela); a API confere de novo.
 */

const grupos = new Map();
export function lembrar(g) {
    if (!g || g.codigo === undefined) return;
    grupos.set(String(g.codigo), { ...(grupos.get(String(g.codigo)) || {}), ...g });
}

const GRUPOS = [
    ["Acesso", [
        ["permissoes", "fa-user-lock", "Permissões de acesso"],
        ["duplicar", "fa-copy", "Duplicar com as permissões"],
    ]],
    ["Ver deste grupo", [
        ["colaboradores", "fa-users", "Colaboradores do grupo"],
    ]],
];

export function itensMenu(g) {
    lembrar(g);
    return montarItens(GRUPOS, { atributo: "acao-grupo-usuario", codigo: g.codigo });
}

export function ligarAcoesGrupo() {
    $(document).on("click", "[data-acao-grupo-usuario]", function (e) {
        e.preventDefault();
        const acao = $(this).data("acao-grupo-usuario");
        const g = grupos.get(String($(this).data("codigo"))) || { codigo: $(this).data("codigo"), descricao: "" };
        const codigo = encodeURIComponent(g.codigo);
        switch (acao) {
            case "permissoes": location.href = `${base()}/general/user_groups/permissions/${codigo}`; break;
            case "duplicar": location.href = `${base()}/general/user_groups/create?origem=${codigo}`; break;
            case "colaboradores":
                // Colaboradores com o filtro avançado "Grupo de usuário é este grupo" (ativos e inativos)
                abrirTelaFiltrada({
                    chave: "colaboradores", rota: "general/collaborators",
                    condicao: condicaoEm("grupo_usuario", g.codigo, `${g.codigo} - ${String(g.descricao || "").trim()}`),
                });
                break;
            default: break;
        }
    });
}

export { escapar };

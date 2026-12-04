import { abrirBusca } from "../modal_busca.js";

/*
 * Busca de grupo de usuários (Cadastros > Colaboradores > Grupos de usuários) compartilhada do Maestria ERP, pela listagem
 * GET /grupo_usuario (ativos por padrão). Começou no configurador de Vendas > Ocorrências de entrega (grupos avisados
 * pelo sino); toda tela que escolhe um grupo de usuários usa este módulo.
 *
 *   buscarGrupoUsuario({ titulo, params, aoSelecionar, aoLimpar, temValor })   abre o modal
 *   configBuscaGrupoUsuario({ titulo, params })   só a configuração
 *   itemGrupoUsuario(r) / textoGrupoUsuario(r)    cartão e o texto "código - descrição"
 */

const textoValido = (t) => (/[\p{L}\p{N}]/u.test(String(t ?? "")) ? String(t).trim() : "");
export const nomeGrupoUsuario = (r) => textoValido(r && (r.descricao ?? r.nome)) || (r && r.codigo ? `Grupo ${r.codigo}` : "");
export const textoGrupoUsuario = (r) => `${r.codigo} - ${nomeGrupoUsuario(r)}`;

export function itemGrupoUsuario(r) {
    const qtd = Number(r.qtd_colaboradores);
    return {
        codigo: r.codigo,
        titulo: nomeGrupoUsuario(r),
        subtitulo: "",
        detalhes: [
            { icone: "fa-users", texto: Number.isFinite(qtd) ? `${qtd} ${qtd === 1 ? "colaborador" : "colaboradores"}` : "" },
            { icone: "fa-hashtag", texto: `código ${r.codigo}` },
        ],
        selo: r.ativo === "N" ? { texto: "Inativo", cor: "secondary" } : null,
    };
}

export function configBuscaGrupoUsuario({ titulo = "Selecionar grupo de usuários", params = { ativo: "S" } } = {}) {
    return {
        titulo,
        endpoint: "/grupo_usuario",
        params,
        placeholder: "Descrição ou código do grupo",
        ordem: { campo: "descricao", ordem: "asc" },
        item: itemGrupoUsuario,
    };
}

export function buscarGrupoUsuario({ titulo, params, aoSelecionar, aoLimpar, temValor } = {}) {
    return abrirBusca({ ...configBuscaGrupoUsuario({ titulo, params }), aoSelecionar, aoLimpar, temValor });
}

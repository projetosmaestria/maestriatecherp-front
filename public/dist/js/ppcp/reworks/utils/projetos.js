import { configBuscaProjeto, selecaoMultipla, marcarSelecionados, selecionados } from "../../../helpers/buscas/financeiro.js";

/*
 * Filtro "Projeto" da listagem e da análise de retrabalhos: seleção múltipla com a busca compartilhada de projetos
 * (inclusive os inativos: o retrabalho pode ser de um projeto já encerrado). A API recebe `projeto` com os códigos
 * separados por vírgula; o projeto do retrabalho é o do pedido (ou o do pedido de origem da OP).
 * Nos filtros guardados (sessionStorage) vai `projetos`: [{ codigo, nome }], para remontar o select ao voltar.
 */

const SELETOR = "#filtro_projeto";
let silencio = false;

export function iniciarFiltroProjeto(aoMudar) {
    selecaoMultipla($(SELETOR), { ...configBuscaProjeto(), params: { ativo: "todos" } }, { placeholder: "Todos" });
    $(SELETOR).on("change", () => { if (!silencio) aoMudar(); });
}

export const projetosEscolhidos = () => ($(SELETOR).hasClass("select2-hidden-accessible") ? selecionados($(SELETOR)) : []);
export const codigosProjeto = () => projetosEscolhidos().map((p) => p.codigo).join(",");
export const textoProjetos = () => projetosEscolhidos().map((p) => `${p.codigo} - ${p.nome}`).join(", ");

/** Marca os projetos guardados ([{ codigo, nome }]) sem disparar a atualização da tela. */
export function marcarProjetos(lista) {
    if (!$(SELETOR).hasClass("select2-hidden-accessible")) return;
    silencio = true;
    try { marcarSelecionados($(SELETOR), Array.isArray(lista) ? lista.filter((p) => p && Number(p.codigo)) : []); } finally { silencio = false; }
}

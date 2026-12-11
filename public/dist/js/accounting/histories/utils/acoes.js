import { itensMenu as montarItens, abrirTelaFiltrada, condicaoEm } from "../../../helpers/acoes_registro.js";

/*
 * Mais ações de Contábil > Histórico contábil. A consulta do desktop (u_consultaHistoricoContabil.pas) não tem menu de
 * contexto; na web cada histórico tem o atalho para os lançamentos que o usam:
 *   - Lançamentos com este histórico: abre Contábil > Lançamentos contábeis com o filtro avançado "Histórico padrão"
 *     (exige a 164.01 da tela de lançamentos; sem ela o item aparece e o clique mostra o aviso — data-aviso-lancamentos);
 *   - Copiar o código relacional (para conferir na exportação contábil).
 */

/** Itens do menu "Mais ações" de um histórico da grid ou da tela do registro. */
export function itensMenu(r) {
    return montarItens([
        ["Uso", [
            ["lancamentos", "fa-search-dollar", "Lançamentos com este histórico", { permissao: "lancamentos" }],
        ]],
        ["Histórico", [
            ["copiar", "fa-copy", "Copiar o código relacional", r.cod_relacional ? {} : { indisponivel: "Este histórico não tem código relacional." }],
        ]],
    ], { atributo: "acao-historico", codigo: r.numero });
}

/** Contábil > Lançamentos contábeis filtrado pelo histórico padrão. */
export function abrirLancamentos(r) {
    abrirTelaFiltrada({
        chave: "lancamentos_contabeis",
        rota: "accounting/entries",
        condicao: condicaoEm("historico_padrao", r.numero, `${r.numero} - ${r.descricao}`),
    });
}

async function copiarRelacional(r) {
    try {
        await navigator.clipboard.writeText(r.cod_relacional);
        toastr["success"](`Código relacional ${r.cod_relacional} copiado.`);
    } catch (e) {
        Swal.fire({ icon: "info", title: "Código relacional", text: r.cod_relacional });
    }
}

/** Liga os itens do menu (grid e tela do registro). registro(numero) devolve o histórico já carregado. */
export function ligarAcoes(container, { registro = () => null } = {}) {
    $(container).on("click", "[data-acao-historico]", function (e) {
        e.preventDefault();
        const r = registro(Number($(this).attr("data-codigo")));
        if (!r) return;
        const acao = $(this).attr("data-acao-historico");
        if (acao === "lancamentos") abrirLancamentos(r);
        if (acao === "copiar") copiarRelacional(r);
    });
}

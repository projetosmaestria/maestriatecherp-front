import { itensMenu as montarItens, abrirTelaFiltrada } from "../../../helpers/acoes_registro.js";

/*
 * Ações de Contábil e Escrita > Plano contábil Receita Federal. A consulta do desktop (u_consultaPlanoContabilReceita.pas)
 * não tem menu de contexto; na web cada conta tem os atalhos que ajudam a usar a conta:
 *   - Ver no plano financeiro: abre Financeiro > Cadastros > Plano financeiro filtrado pelas contas ligadas a esta
 *     (filtro avançado "Conta da Receita Federal (código)");
 *   - Copiar o código da conta (para colar no SPED ou na planilha do contador).
 */

export function itensMenu(r) {
    return montarItens([
        ["Conta", [
            ["financeiro", "fa-chart-line", "Ver no plano financeiro", {}],
            ["copiar", "fa-copy", "Copiar o código", {}],
        ]],
    ], { atributo: "acao-receita", codigo: r.id });
}

/** Plano financeiro filtrado pelas contas ligadas à conta da Receita. */
export function abrirNoFinanceiro(r) {
    abrirTelaFiltrada({
        chave: "plano_financeiro",
        rota: "financial/financial_plan",
        condicao: { op: "E", itens: [{ campo: "conta_receita", operador: "igual", valor: r.codigo }] },
    });
}

async function copiarCodigo(r) {
    try {
        await navigator.clipboard.writeText(r.codigo);
        toastr["success"](`Código ${r.codigo} copiado.`);
    } catch (e) {
        Swal.fire({ icon: "info", title: "Código da conta", text: r.codigo });
    }
}

/** Liga os itens do menu (grid e prévia). registro(id) devolve a conta já carregada. */
export function ligarAcoes(container, { registro = () => null } = {}) {
    $(container).on("click", "[data-acao-receita]", function (e) {
        e.preventDefault();
        const r = registro($(this).attr("data-codigo"));
        if (!r) return;
        const acao = $(this).attr("data-acao-receita");
        if (acao === "financeiro") abrirNoFinanceiro(r);
        if (acao === "copiar") copiarCodigo(r);
    });
}

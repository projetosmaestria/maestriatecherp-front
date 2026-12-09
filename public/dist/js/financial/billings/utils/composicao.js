import { janela, consultar, falhou, tabela, escapar, moeda } from "../../../helpers/acoes_registro.js";

/*
 * Composição das outras despesas acessórias do faturamento (só leitura), como a Consulta de faturamentos do Maestria ERP
 * desktop (EditOutrasDesp em modo consulta): as despesas gravadas na nota, o valor de cada uma e os subtotais por tipo.
 * A API (GET /composicao_despesa/faturamento/:id) aplica a visibilidade do Gerenciador de faturamentos e a 033.01.
 * A escolha das despesas ao lançar a nota de entrada fica em composicao_nota.js.
 */

export const TIPOS = {
    A: '<span class="badge badge-info">Aduaneira</span>',
    I: '<span class="badge badge-warning">IOF</span>',
    O: '<span class="badge badge-light border">Outra</span>',
};

/** Carrega o valor de outras despesas e a composição da nota; null quando a consulta falhou (nada aparece). */
export async function carregarComposicao(codigo) {
    try {
        const c = await consultar(`/composicao_despesa/faturamento/${encodeURIComponent(codigo)}`);
        return c && Array.isArray(c.despesas) ? c : null;
    } catch (e) {
        return null;
    }
}

/** Link ao lado de "Outras despesas" no resumo da nota (na mesma linha: o card do resumo é estreito). */
export const botaoComposicao = () => `<a href="#" role="button" class="small ml-2 text-nowrap btn-composicao-despesas" title="Despesas que compõem as outras despesas desta nota"><i class="fas fa-list-ul mr-1"></i>Composição</a>`;

function conteudo(c) {
    const linhas = c.despesas.map((d) => `<tr>
        <td><div class="grid-titulo">${escapar(d.descricao)}</div>${d.situacao === "I" ? '<div class="grid-subtitulo">Despesa inativa</div>' : ""}</td>
        <td>${TIPOS[d.tipo] || TIPOS.O}</td>
        <td class="text-right grid-numero">${moeda(d.valor)}</td>
    </tr>`);
    const subtotal = (rotulo, valor) => (valor ? `<tr><th class="font-weight-normal">${rotulo}</th><td class="text-right grid-numero">${moeda(valor)}</td></tr>` : "");
    const aviso = c.diferenca
        ? `<div class="alert alert-warning mt-3 mb-0">O valor de outras despesas da nota (${moeda(c.outras_despesas)}) é diferente do total da composição (${moeda(c.total)}): a nota foi alterada depois de compor as despesas.</div>`
        : "";
    return `
        ${tabela([["Despesa"], ["Tipo"], ["Valor", true]], linhas, "")}
        <table class="table table-sm mt-3 mb-0"><tbody>
            ${subtotal("Aduaneiras (repartidas entre os itens como despesa aduaneira)", c.subtotais.aduaneira)}
            ${subtotal("IOF", c.subtotais.iof)}
            ${subtotal("Outras", c.subtotais.outra)}
            <tr><th>Total de outras despesas</th><td class="text-right grid-numero font-weight-bold">${moeda(c.total)}</td></tr>
        </tbody></table>
        ${aviso}`;
}

/** Abre a janela com a composição (usa a que já foi carregada; se não houver, consulta de novo). */
export async function abrirComposicao(codigo, numero, carregada = null) {
    const $m = janela("Composição de outras despesas", escapar(numero ? `Nota ${numero}` : ""), "modal-lg");
    let c = carregada;
    if (!c) {
        try { c = await consultar(`/composicao_despesa/faturamento/${encodeURIComponent(codigo)}`); } catch (r) { falhou($m, r); return; }
    }
    $m.find(".modal-body").html(c.despesas.length ? conteudo(c) : '<p class="text-muted mb-0">Esta nota não tem composição: o valor de outras despesas foi informado sem detalhar as despesas.</p>');
}

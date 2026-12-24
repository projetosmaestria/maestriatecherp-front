import { itensMenu as montarItens, base } from "../../../helpers/acoes_registro.js";

/* Ações de uma nota do Faturamento detalhado, na listagem e na prévia (a consulta da nota segue a permissão 033.01). */

export const urlNota = (codigo) => `${base()}/financial/billings/view/${encodeURIComponent(codigo)}`;

const PESSOA = { C: ["Abrir o cliente", "general/clients/view/", "cliente"], F: ["Abrir o fornecedor", "general/providers/view/", "fornecedor"] };

export function itensMenu(r) {
    return montarItens([
        ["Consultar", [
            ["abrir", "fa-file-invoice", "Abrir a nota"],
            ["pessoa", "fa-user", PESSOA[r.cli_for][0], { permissao: PESSOA[r.cli_for][2], indisponivel: r.pessoa ? "" : "A nota não tem cliente ou fornecedor." }],
        ]],
        ["Relatório", [["pdf", "fa-file-pdf", "Só esta nota em PDF"]]],
    ], { atributo: "acao-faturamento", codigo: r.codigo });
}

/** Liga os itens do menu; registro(codigo) devolve a nota e exportar(formato, [codigo]) emite o relatório dela. */
export function ligarAcoes(raiz, { registro, exportar }) {
    $(raiz).on("click", "[data-acao-faturamento]", function (e) {
        e.preventDefault();
        const r = registro(String($(this).attr("data-codigo")));
        if (!r) return;
        const acao = $(this).attr("data-acao-faturamento");
        if (acao === "abrir") location.href = urlNota(r.codigo);
        if (acao === "pessoa") location.href = `${base()}/${PESSOA[r.cli_for][1]}${encodeURIComponent(r.pessoa)}`;
        if (acao === "pdf") exportar("pdf", [r.codigo]);
    });
}

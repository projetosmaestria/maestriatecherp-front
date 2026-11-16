import { itensMenu, base, abrirTelaFiltrada, condicaoEm } from "../../../helpers/acoes_registro.js";
import { competenciaBr } from "./listagem.js";

/*
 * Menu "Mais ações" das faturas do cartão corporativo (linha da grid e rodapé da prévia). O desktop não tem esta tela;
 * as ações são atalhos: abrir a fatura (já com a ação pedida: fechar, reabrir, pagar ou conferir), o PDF, o cartão, as
 * compras do cartão e o título da fatura no contas a pagar. Sem a permissão de um item (data-aviso-<ação> na .tela)
 * ele aparece e o clique mostra o aviso; a API confere de novo.
 */

/** Itens do menu para uma fatura (linha da API: id, cartao, cartao_nome, competencia, situacao, titulo). */
export function menuAcoes(r) {
    const fatura = [["ver", "fa-file-invoice-dollar", "Abrir fatura"], ["pdf", "fa-file-pdf", "PDF da fatura"]];
    const operacoes = [];
    if (r.situacao === "aberta") operacoes.push(["fechar", "fa-lock", "Fechar fatura"]);
    if (r.situacao === "fechada") operacoes.push(["pagar", "fa-hand-holding-usd", "Pagar fatura"], ["reabrir", "fa-lock-open", "Reabrir fatura"]);
    operacoes.push(["conferir", "fa-tasks", "Conferir com o arquivo do banco"]);
    const grupos = [["Fatura", fatura], ["Operações", operacoes], ["Cartão", [["cartao", "fa-credit-card", "Abrir o cartão"], ["compras", "fa-shopping-bag", "Compras deste cartão"]]]];
    if (r.titulo) grupos.push(["Contas a pagar", [["titulo", "fa-external-link-alt", "Abrir o título da fatura"]]]);
    return itensMenu(grupos, { atributo: "acao-fatura", codigo: r.id });
}

/** Liga os cliques do menu (grid e prévia). registro(id) devolve a linha da API. */
export function ligarAcoes({ registro }) {
    $(document).on("click", "[data-acao-fatura]", function (e) {
        e.preventDefault();
        const acao = $(this).data("acao-fatura");
        const id = String($(this).data("codigo"));
        const r = registro(id) || { id };
        const ir = (caminho) => { location.href = `${base()}/${caminho}`; };
        switch (acao) {
            case "ver": return ir(`financial/corporate_card_invoices/view/${id}`);
            case "pdf": return window.open(`${base()}/financial/corporate_card_invoices/pdf/${id}`, "_blank");
            case "fechar":
            case "reabrir":
            case "pagar":
            case "conferir":
                return ir(`financial/corporate_card_invoices/view/${id}?acao=${acao}`);
            case "cartao": return r.cartao ? ir(`financial/corporate_cards/view/${r.cartao}`) : ir(`financial/corporate_card_invoices/view/${id}`);
            case "compras":
                return abrirTelaFiltrada({
                    chave: "cartoes_corporativos_compras",
                    rota: "financial/corporate_card_purchases",
                    condicao: condicaoEm("cartao", r.cartao, r.cartao_nome || `Cartão ${r.cartao}`),
                });
            case "titulo": return r.titulo ? ir(`financial/payments/view/${r.titulo}`) : null;
            default:
        }
        return null;
    });
}

export const nomeFatura = (r) => `Fatura ${competenciaBr(r.competencia)}${r.cartao_nome ? ` · ${r.cartao_nome}` : ""}`;

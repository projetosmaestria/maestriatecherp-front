import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { itensMenu, abrirTelaFiltrada, condicaoEm, base } from "../../../helpers/acoes_registro.js";

/*
 * Menu "Mais ações" de Cartões corporativos (linha da grid e rodapé da prévia). O desktop não tem esta tela; as ações
 * são atalhos para as compras e as faturas do cartão (já filtradas por ele), o lançamento de compra e a busca dos
 * títulos do contas a pagar com o tipo de pagamento ligado ao cartão (1035.06). Sem a permissão de um item
 * (data-aviso-<ação> na .tela) ele aparece e o clique mostra o aviso; a API confere de novo.
 */

/** HTML dos itens do menu para um cartão (linha da API: id, descricao, final, emissor). */
export function menuAcoes(r) {
    return itensMenu([
        ["Cartão", [["ver", "fa-eye", "Ver cartão"], ["alterar", "fa-pen", "Editar cartão e portadores"], ["emissor", "fa-university", "Abrir cadastro do emissor"]]],
        ["Movimento", [
            ["compras", "fa-shopping-bag", "Ver compras deste cartão"],
            ["faturas", "fa-file-invoice-dollar", "Ver faturas deste cartão"],
            ["lancar", "fa-plus", "Lançar compra neste cartão"],
            ["capturar", "fa-download", "Trazer títulos do contas a pagar"],
        ]],
    ], { atributo: "acao-cartao", codigo: r.id });
}

const rotuloCartao = (r) => `${r.descricao || `Cartão ${r.id}`}${r.final ? ` (final ${r.final})` : ""}`;

/** Traz os títulos do contas a pagar com o tipo de pagamento do cartão (POST /cartao_corporativo/capturar). */
async function capturar(id) {
    const r = await api_requisicao("POST", "/cartao_corporativo/capturar", { cartao: Number(id) });
    if (!r.ok) return avisarErroApi(r, "Não foi possível trazer os títulos");
    const qtd = (r.dados.compras || []).length;
    toastr[qtd ? "success" : "info"](r.dados.message || (qtd ? `${qtd} compra(s) trazida(s).` : "Nenhum título novo."), qtd ? "Sucesso" : "Cartões corporativos");
    return qtd > 0;
}

/** Liga os cliques do menu (grid e prévia). registro(id) devolve a linha da API; recarregar() atualiza a grid. */
export function ligarAcoes({ registro, recarregar }) {
    $(document).on("click", "[data-acao-cartao]", async function (e) {
        e.preventDefault();
        const acao = $(this).data("acao-cartao");
        const id = String($(this).data("codigo"));
        let r = registro(id);
        if (!r) {
            const d = await api_requisicao("GET", `/cartao_corporativo/${id}`);
            if (!d.ok) return avisarErroApi(d, "Não foi possível consultar o cartão");
            r = d.dados;
        }
        const url = (caminho) => { location.href = `${base()}/${caminho}`; };
        switch (acao) {
            case "ver": return url(`financial/corporate_cards/view/${id}`);
            case "alterar": return url(`financial/corporate_cards/edit/${id}`);
            case "emissor": return url(`general/providers/view/${r.emissor}`);
            case "lancar": return url(`financial/corporate_card_purchases/create?cartao=${id}`);
            case "compras":
                return abrirTelaFiltrada({ chave: "cartoes_corporativos_compras", rota: "financial/corporate_card_purchases", condicao: condicaoEm("cartao", id, rotuloCartao(r)) });
            case "faturas":
                return abrirTelaFiltrada({ chave: "cartoes_corporativos_faturas", rota: "financial/corporate_card_invoices", condicao: condicaoEm("cartao", id, rotuloCartao(r)) });
            case "capturar":
                if (await capturar(id) && recarregar) recarregar();
                return;
            default:
        }
    });
}

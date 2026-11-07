import { itensMenu, base } from "../../../helpers/acoes_registro.js";

/*
 * Menu "Mais ações" de Compras > Estoque > Lotes e séries (linha da grid e rodapé da prévia). O desktop consulta os
 * lotes pelo produto (LotesSeriesProd) e pelo item da nota (LotesSeriesFatur), sem menu de botão direito: as ações
 * são atalhos para o rastreio, o produto, a Movimentação de estoque e as outras séries do mesmo produto. Sem a
 * permissão de um item (data-aviso-<ação> na .tela) ele aparece e o clique mostra o aviso.
 */

/** HTML dos itens do menu para um lote (linha da API: codigo, produto, produto_descricao). */
export function menuAcoes(r) {
    return itensMenu([
        ["Lote / série", [
            ["rastreio", "fa-route", "Rastreio (entradas e saídas)"],
            ["movimentacao-lote", "fa-exchange-alt", "Movimentação de estoque deste lote"],
        ]],
        ["Produto", [
            ["lotes-produto", "fa-layer-group", "Todos os lotes deste produto"],
            ["produto", "fa-box", "Abrir cadastro do produto"],
            ["movimentacao", "fa-exchange-alt", "Movimentação de estoque do produto"],
        ]],
    ], { atributo: "acao-lote", codigo: r.codigo });
}

/**
 * Liga os cliques do menu (grid e prévia). registro(codigo) devolve a linha da API; abrirPrevia(codigo) abre a prévia
 * com o rastreio; filtrarProduto(produto, texto) mostra todos os lotes do produto nesta tela.
 */
export function ligarAcoes({ registro, abrirPrevia, filtrarProduto }) {
    $(document).on("click", "[data-acao-lote]", function (e) {
        e.preventDefault();
        const acao = $(this).data("acao-lote");
        const codigo = String($(this).data("codigo"));
        const r = registro(codigo) || {};
        switch (acao) {
            case "rastreio": return abrirPrevia(codigo);
            case "lotes-produto": return filtrarProduto(r.produto, `${r.produto} - ${r.produto_descricao || ""}`);
            case "produto": location.href = `${base()}/general/products/view/${r.produto}`; return;
            case "movimentacao":
            case "movimentacao-lote":
                try {
                    const salvos = JSON.parse(sessionStorage.getItem("estoque_movimentacao_filtros") || "null") || {};
                    const filtro = { ...salvos, produto: String(r.produto), produto_texto: `${r.produto} - ${r.produto_descricao || ""}`, visao: "movimentos", lote: "" };
                    // Do lote: todas as movimentações dele (desde 2000), filtradas pelo número do lote ou da série
                    if (acao === "movimentacao-lote") Object.assign(filtro, { lote: r.lote || r.serie || "", data_inicial: "2000-01-01", data_final: new Date().toLocaleDateString("sv-SE") });
                    sessionStorage.setItem("estoque_movimentacao_filtros", JSON.stringify(filtro));
                } catch (erro) { /* armazenamento indisponível: abre a tela sem o filtro */ }
                location.href = `${base()}/purchase/stock_movement`;
                return;
            default:
        }
    });
}

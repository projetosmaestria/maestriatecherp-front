import { escapar, itensMenu as montarItens, abrirTelaFiltrada } from "../../../helpers/acoes_registro.js";

/*
 * Menu "Mais ações" do item da tabela Camex (botão ▾ ao lado de "Ver" na grid). A consulta do SAX desktop não tem
 * menu de contexto; os atalhos abrem outras telas já filtradas pelo NCM do item. Sem a permissão da tela de destino
 * (data-aviso-<ação> da .tela) o item aparece e o clique mostra o aviso.
 */

const itens = new Map();
const GRUPOS = [
    ["Ver deste NCM", [
        ["produtos", "fa-box-open", "Ver produtos com este NCM"],
        ["classificacao", "fa-file-invoice-dollar", "Ver classificação fiscal"],
    ]],
];

export function itensMenu(item) {
    itens.set(String(item.codigo), item);
    return montarItens(GRUPOS, { atributo: "acao-camex", codigo: item.codigo });
}

function executar(acao, item) {
    if (acao === "produtos") {
        // Produtos > filtro avançado "NCM é igual a" (com ou sem pontos), todos os produtos (ativos e inativos)
        const condicao = { op: "E", itens: [{ campo: "ncm", operador: "igual", valor: item.ncm }] };
        return abrirTelaFiltrada({ chave: "produtos", rota: "general/products", condicao, filtros: { texto: "", grupo: "", subgrupo: "", marca: "", tipo: "", ativo: "" } });
    }
    if (acao === "classificacao") {
        // Classificações fiscais buscando o NCM (todas, com ou sem produtos)
        try {
            sessionStorage.setItem("classificacoes_fiscais_filtros", JSON.stringify({ texto: item.ncm, uso: "" }));
        } catch (e) { /* armazenamento indisponível: abre a tela sem o filtro */ }
        location.href = `${window.base_url || ""}/general/tax_class`;
    }
    return null;
}

/** Liga o clique dos itens do menu (uma vez por tela). */
export function ligarAcoes(container) {
    $(container).on("click", "[data-acao-camex]", function (e) {
        e.preventDefault();
        const item = itens.get(String($(this).data("codigo")));
        if (item) executar($(this).data("acao-camex"), item);
    });
}

export { escapar };

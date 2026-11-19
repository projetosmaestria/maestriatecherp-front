import { itensMenu as montarItens, abrirTelaFiltrada } from "../../../helpers/acoes_registro.js";

/*
 * Menu "Mais ações" do setor (linha da listagem). Sem a permissão o item aparece e o clique mostra o aviso
 * (data-aviso-<ação> da .tela); a API confere de novo:
 *   Produtos do setor          050.07  Cadastros > Produtos filtrada pelo estoque no setor (como "Produtos do setor..." do desktop)
 *   Movimentação do setor      051.01  Compras > Movimentação de estoque com a empresa e o setor, na lista de movimentações
 *   Transferências do setor    053.01  Transferências entre setores com o setor na origem ou no destino (todas as situações)
 */

const registros = new Map();
export function lembrar(r) {
    if (!r || r.codigo === undefined) return;
    registros.set(String(r.codigo), { ...(registros.get(String(r.codigo)) || {}), ...r });
}

const GRUPOS = [
    ["Consultar", [
        ["produtos", "fa-boxes", "Produtos do setor"],
        ["movimentacao", "fa-exchange-alt", "Movimentação do setor"],
        ["transferencias", "fa-dolly", "Transferências do setor"],
    ]],
];

const rotulo = (r) => `${r.codigo} - ${String(r.nome || "").trim()}`;
const filialDe = (r) => (r.filial && typeof r.filial === "object" ? r.filial.codigo : r.filial) || "";

export function itensMenu(r) {
    lembrar(r);
    return montarItens(GRUPOS, { atributo: "acao-setor", codigo: r.codigo });
}

function executar(acao, r) {
    switch (acao) {
        case "produtos":
            // Produtos com saldo no setor (o desktop lista a grade inteira do setor, quase sempre todos os produtos)
            abrirTelaFiltrada({
                chave: "produtos",
                rota: "general/products",
                condicao: { op: "E", itens: [{ campo: "estoque_setor", parametro: String(r.codigo), operador: "diferente", valor: "0" }] },
                filtros: { texto: "", grupo: "", subgrupo: "", marca: "", tipo: "", ativo: "" },
            });
            break;
        case "movimentacao":
            // A tela de movimentação não tem filtro avançado: grava os filtros rápidos dela (período padrão do mês)
            try {
                sessionStorage.setItem("estoque_movimentacao_filtros", JSON.stringify({ filial: String(filialDe(r)), setor: String(r.codigo), visao: "movimentos" }));
            } catch (e) { /* armazenamento indisponível: abre sem filtro */ }
            location.href = `${window.base_url || ""}/purchase/stock_movement`;
            break;
        case "transferencias":
            abrirTelaFiltrada({
                chave: "transferencias_setores",
                rota: "purchase/stock_transfers",
                condicao: {
                    op: "OU",
                    itens: [
                        { campo: "origem", operador: "em", valor: [String(r.codigo)], rotulos: { [String(r.codigo)]: rotulo(r) } },
                        { campo: "destino", operador: "em", valor: [String(r.codigo)], rotulos: { [String(r.codigo)]: rotulo(r) } },
                    ],
                },
                filtros: { texto: "", situacao: "", origem: "", destino: "", requerente: "", data_inicial: "", data_final: "" },
            });
            break;
        default:
            break;
    }
}

export function ligarAcoes() {
    $(document).on("click", "[data-acao-setor]", function (e) {
        e.preventDefault();
        const r = registros.get(String($(this).data("codigo"))) || { codigo: $(this).data("codigo") };
        executar($(this).data("acao-setor"), r);
    });
}

import { base, itensMenu as montarItens, abrirTelaFiltrada, condicaoEm } from "../../../helpers/acoes_registro.js";

/*
 * Menu "Mais ações" do subgrupo (linha da listagem e barra do cadastro). Sem a permissão o item aparece e o
 * clique mostra o aviso (data-aviso-<ação> da .tela):
 *   Produtos deste subgrupo  009.01  abre Cadastros > Produtos filtrada pelo subgrupo (filtro avançado "Subgrupo", par grupo:código)
 * Os atalhos gravam o filtro avançado da outra tela no sessionStorage (abrirTelaFiltrada).
 */

const registros = new Map();
export function lembrar(r) {
    if (!r || r.id === undefined) return;
    registros.set(String(r.id), { ...(registros.get(String(r.id)) || {}), ...r });
}

const GRUPOS = [
    ["Consultar", [
        ["produtos", "fa-boxes", "Produtos deste subgrupo"],
    ]],
];

// Produtos: abre todos (ativos e inativos), sem os filtros rápidos da última consulta
const FILTROS_PRODUTOS = { texto: "", grupo: "", subgrupo: "", marca: "", tipo: "", ativo: "" };
const rotulo = (r) => `${r.grupo_nome ? r.grupo_nome + " › " : ""}${r.descricao || ""}`;

export function itensMenu(r) {
    lembrar(r);
    return montarItens(GRUPOS, { atributo: "acao-subgrupo", codigo: r.id });
}

function executar(acao, r) {
    switch (acao) {
        case "produtos":
            // O código do subgrupo só vale dentro do grupo: o filtro de Produtos usa "grupo:subgrupo"
            abrirTelaFiltrada({ chave: "produtos", rota: "general/products", condicao: condicaoEm("subgrupo", `${Number(r.cod_grupo) || 0}:${r.codigo}`, rotulo(r)), filtros: FILTROS_PRODUTOS });
            break;
        default:
            break;
    }
}

export function ligarAcoes() {
    $(document).on("click", "[data-acao-subgrupo]", function (e) {
        e.preventDefault();
        const r = registros.get(String($(this).data("codigo"))) || { id: $(this).data("codigo") };
        executar($(this).data("acao-subgrupo"), r);
    });
}


import { base, itensMenu as montarItens, abrirTelaFiltrada, condicaoEm } from "../../../helpers/acoes_registro.js";

/*
 * Menu "Mais ações" da categoria (linha da listagem e barra do cadastro). Sem a permissão o item aparece e o
 * clique mostra o aviso (data-aviso-<ação> da .tela):
 *   Produtos desta categoria  009.01  abre Cadastros > Produtos filtrada pela categoria (filtro avançado "Categoria")
 *   Grupos desta categoria    011.01  abre Cadastros > Produtos > Grupos filtrada pela categoria
 * Os atalhos gravam o filtro avançado da outra tela no sessionStorage (abrirTelaFiltrada).
 */

const registros = new Map();
export function lembrar(r) {
    if (!r || r.codigo === undefined) return;
    registros.set(String(r.codigo), { ...(registros.get(String(r.codigo)) || {}), ...r });
}

const GRUPOS = [
    ["Consultar", [
        ["produtos", "fa-boxes", "Produtos desta categoria"],
        ["grupos", "fa-object-group", "Grupos desta categoria"],
    ]],
];

// Produtos: abre todos (ativos e inativos), sem os filtros rápidos da última consulta
const FILTROS_PRODUTOS = { texto: "", grupo: "", subgrupo: "", marca: "", tipo: "", ativo: "" };
const rotulo = (r) => `${r.codigo} - ${r.descricao || ""}`;

export function itensMenu(r) {
    lembrar(r);
    return montarItens(GRUPOS, { atributo: "acao-categoria", codigo: r.codigo });
}

function executar(acao, r) {
    switch (acao) {
        case "produtos":
            abrirTelaFiltrada({ chave: "produtos", rota: "general/products", condicao: condicaoEm("categoria", r.codigo, rotulo(r)), filtros: FILTROS_PRODUTOS });
            break;
        case "grupos":
            abrirTelaFiltrada({ chave: "grupos_produtos", rota: "general/groups", condicao: condicaoEm("categoria", r.codigo, rotulo(r)), filtros: { texto: "", ativo: "" } });
            break;
        default:
            break;
    }
}

export function ligarAcoes() {
    $(document).on("click", "[data-acao-categoria]", function (e) {
        e.preventDefault();
        const r = registros.get(String($(this).data("codigo"))) || { codigo: $(this).data("codigo") };
        executar($(this).data("acao-categoria"), r);
    });
}


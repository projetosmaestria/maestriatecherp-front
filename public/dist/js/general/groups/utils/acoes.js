import { base, itensMenu as montarItens, abrirTelaFiltrada, condicaoEm } from "../../../helpers/acoes_registro.js";

/*
 * Menu "Mais ações" do grupo (linha da listagem e barra do cadastro). Sem a permissão o item aparece e o
 * clique mostra o aviso (data-aviso-<ação> da .tela):
 *   Produtos deste grupo    009.01  abre Cadastros > Produtos filtrada pelo grupo (filtro avançado "Grupo")
 *   Subgrupos deste grupo   012.01  abre Cadastros > Produtos > Subgrupos filtrada pelo grupo
 * Os atalhos gravam o filtro avançado da outra tela no sessionStorage (abrirTelaFiltrada).
 */

const registros = new Map();
export function lembrar(r) {
    if (!r || r.codigo === undefined) return;
    registros.set(String(r.codigo), { ...(registros.get(String(r.codigo)) || {}), ...r });
}

const GRUPOS = [
    ["Consultar", [
        ["produtos", "fa-boxes", "Produtos deste grupo"],
        ["subgrupos", "fa-sitemap", "Subgrupos deste grupo"],
    ]],
];

// Produtos: abre todos (ativos e inativos), sem os filtros rápidos da última consulta
const FILTROS_PRODUTOS = { texto: "", grupo: "", subgrupo: "", marca: "", tipo: "", ativo: "" };
const rotulo = (r) => `${r.codigo} - ${r.nome || ""}`;

export function itensMenu(r) {
    lembrar(r);
    return montarItens(GRUPOS, { atributo: "acao-grupo", codigo: r.codigo });
}

function executar(acao, r) {
    switch (acao) {
        case "produtos":
            abrirTelaFiltrada({ chave: "produtos", rota: "general/products", condicao: condicaoEm("grupo", r.codigo, rotulo(r)), filtros: FILTROS_PRODUTOS });
            break;
        case "subgrupos":
            abrirTelaFiltrada({ chave: "subgrupos_produtos", rota: "general/subgroups", condicao: condicaoEm("grupo", r.codigo, rotulo(r)), filtros: { texto: "", cod_grupo: "", ativo: "" } });
            break;
        default:
            break;
    }
}

export function ligarAcoes() {
    $(document).on("click", "[data-acao-grupo]", function (e) {
        e.preventDefault();
        const r = registros.get(String($(this).data("codigo"))) || { codigo: $(this).data("codigo") };
        executar($(this).data("acao-grupo"), r);
    });
}


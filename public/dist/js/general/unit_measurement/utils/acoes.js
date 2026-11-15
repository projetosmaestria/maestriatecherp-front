import { base, itensMenu as montarItens, abrirTelaFiltrada, condicaoEm } from "../../../helpers/acoes_registro.js";

/*
 * Menu "Mais ações" da unidade (linha da listagem e barra do cadastro). Sem a permissão o item aparece e o
 * clique mostra o aviso (data-aviso-<ação> da .tela):
 *   Produtos desta unidade  009.01  abre Cadastros > Produtos filtrada pela unidade (filtro avançado "Usa a unidade de medida")
 * Os atalhos gravam o filtro avançado da outra tela no sessionStorage (abrirTelaFiltrada).
 */

const registros = new Map();
export function lembrar(r) {
    if (!r || r.codigo === undefined) return;
    registros.set(String(r.codigo), { ...(registros.get(String(r.codigo)) || {}), ...r });
}

const GRUPOS = [
    ["Consultar", [
        ["produtos", "fa-boxes", "Produtos desta unidade"],
    ]],
];

// Produtos: abre todos (ativos e inativos), sem os filtros rápidos da última consulta
const FILTROS_PRODUTOS = { texto: "", grupo: "", subgrupo: "", marca: "", tipo: "", ativo: "" };
const rotulo = (r) => `${String(r.sigla || "").trim()} - ${r.descricao || ""}`;

export function itensMenu(r) {
    lembrar(r);
    return montarItens(GRUPOS, { atributo: "acao-unidade", codigo: r.codigo });
}

function executar(acao, r) {
    switch (acao) {
        case "produtos":
            // Qualquer unidade do produto (entrada, saída ou embalagem), não só a de venda
            abrirTelaFiltrada({ chave: "produtos", rota: "general/products", condicao: condicaoEm("unidade_medida", r.codigo, rotulo(r)), filtros: FILTROS_PRODUTOS });
            break;
        default:
            break;
    }
}

export function ligarAcoes() {
    $(document).on("click", "[data-acao-unidade]", function (e) {
        e.preventDefault();
        const r = registros.get(String($(this).data("codigo"))) || { codigo: $(this).data("codigo") };
        executar($(this).data("acao-unidade"), r);
    });
}


import { itensMenu as montarItens, abrirTelaFiltrada, condicaoEm, listaPaginada, escapar } from "../../../helpers/acoes_registro.js";

/*
 * Menu "Mais ações" da classificação fiscal (linha da listagem). Sem a permissão o item aparece e o clique mostra o
 * aviso (data-aviso-<ação> da .tela); a API confere de novo:
 *   Produtos com este NCM           009.01  Cadastros > Produtos filtrada pela NCM (filtro avançado "NCM")
 *   CEST deste NCM                  473.01  Tributações > Tabela CEST filtrada (vínculo gravado ou NCM, inteira ou o início dela)
 *   Regras fiscais que a usam       —       janela com as regras (ICMS, IPI/II, CFOP, Cofins, FCP, IBS/CBS, comissão...)
 */

const registros = new Map();
export function lembrar(r) {
    if (!r || r.codigo === undefined) return;
    registros.set(String(r.codigo), { ...(registros.get(String(r.codigo)) || {}), ...r });
}

const GRUPOS = [
    ["Consultar", [
        ["produtos", "fa-boxes", "Produtos com este NCM"],
        ["cest", "fa-list-ol", "CEST deste NCM"],
        ["regras", "fa-balance-scale", "Regras fiscais que a usam"],
    ]],
];

const rotulo = (r) => `${r.ncm}${r.ex && r.ex !== "00" ? ` ex ${r.ex}` : ""}`;

export function itensMenu(r) {
    lembrar(r);
    return montarItens(GRUPOS, { atributo: "acao-ncm", codigo: r.codigo });
}

function executar(acao, r) {
    switch (acao) {
        case "produtos":
            // A NCM do produto vem da classificação: "é igual a" pelos dígitos (com ou sem pontos)
            abrirTelaFiltrada({
                chave: "produtos",
                rota: "general/products",
                condicao: { op: "E", itens: [{ campo: "ncm", operador: "igual", valor: String(r.ncm || "").replace(/\D/g, "") }] },
                filtros: { texto: "", grupo: "", subgrupo: "", marca: "", tipo: "", ativo: "" },
            });
            break;
        case "cest":
            abrirTelaFiltrada({ chave: "tabela_cest", rota: "general/cest_table", condicao: condicaoEm("classificacao", r.codigo, rotulo(r)), filtros: { texto: "" } });
            break;
        case "regras":
            listaPaginada({
                titulo: "Regras fiscais que usam a classificação",
                subtitulo: escapar(`NCM ${rotulo(r)}`),
                url: `/class_fiscal/${r.codigo}/regras`,
                cabecalho: [["Tipo de regra"], ["Código da regra", true]],
                desenhar: (x) => `<tr><td>${escapar(x.tipo)}</td><td class="text-right grid-numero">${escapar(x.regra)}</td></tr>`,
                vazio: "Nenhuma regra fiscal usa esta classificação.",
                resumo: (d) => {
                    const partes = (d.resumo || []).map((x) => `${escapar(x.tipo)}: ${Number(x.qtd).toLocaleString("pt-BR")}`);
                    return `${Number(d.total).toLocaleString("pt-BR")} regra${d.total === 1 ? "" : "s"}${partes.length ? ` · ${partes.join(" · ")}` : ""}`;
                },
            });
            break;
        default:
            break;
    }
}

export function ligarAcoes() {
    $(document).on("click", "[data-acao-ncm]", function (e) {
        e.preventDefault();
        const r = registros.get(String($(this).data("codigo"))) || { codigo: $(this).data("codigo") };
        executar($(this).data("acao-ncm"), r);
    });
}

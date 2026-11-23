import { itensMenu as montarItens, abrirTelaFiltrada, condicaoEm } from "../../../helpers/acoes_registro.js";

/*
 * Menu "Mais ações" da área de endereçamento (botão ▾ ao lado de "Ver" na linha da grid; a tela não tem prévia):
 *   Endereços desta área   abre Compras > Estoque > Endereços filtrada pela área (filtro avançado "Área")
 *   Setores desta área     abre Setores de endereçamento filtrada pela área
 * Sem a permissão de consultar a outra tela (1039.01 / 1041.01) o item aparece e o clique mostra o aviso
 * (data-aviso-enderecos / data-aviso-setores na .tela).
 */

const areas = new Map();

const GRUPOS = [["Ver desta área", [
    ["enderecos", "fa-map-marker-alt", "Endereços desta área"],
    ["setores", "fa-th", "Setores desta área"],
]]];

export function itensMenu(a) {
    areas.set(String(a.codigo), a);
    return montarItens(GRUPOS, { atributo: "acao-area", codigo: a.codigo });
}

export function ligarAcoesArea() {
    $(document).on("click", "[data-acao-area]", function (e) {
        e.preventDefault();
        const a = areas.get(String($(this).data("codigo"))) || { codigo: $(this).data("codigo"), descricao: "" };
        const rotulo = a.descricao || `Área ${a.codigo}`;
        if ($(this).data("acao-area") === "enderecos") {
            abrirTelaFiltrada({ chave: "enderecos", rota: "purchase/addressing", condicao: condicaoEm("area", a.codigo, rotulo), filtros: { ativo: "" } });
        } else {
            abrirTelaFiltrada({ chave: "setores_enderecamento", rota: "purchase/addressing_sector", condicao: condicaoEm("area", a.codigo, rotulo), filtros: { ativo: "" } });
        }
    });
}

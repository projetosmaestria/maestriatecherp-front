import { itensMenu as montarItens, abrirTelaFiltrada, condicaoEm, base } from "../../../helpers/acoes_registro.js";

/*
 * Menu "Mais ações" do setor de endereçamento (botão ▾ ao lado de "Ver" na linha da grid; a tela não tem prévia):
 *   Endereços deste setor   abre Compras > Estoque > Endereços filtrada pelo setor (filtro avançado "Setor de endereçamento")
 *   Abrir área              abre o cadastro da área do setor
 * Sem a permissão de consultar a outra tela (1039.01 / 1040.01) o item aparece e o clique mostra o aviso
 * (data-aviso-enderecos / data-aviso-abrir_area na .tela).
 */

const setores = new Map();

const GRUPOS = [["Ver deste setor", [
    ["enderecos", "fa-map-marker-alt", "Endereços deste setor"],
    ["abrir_area", "fa-map", "Abrir área"],
]]];

export function itensMenu(s) {
    setores.set(String(s.codigo), s);
    return montarItens(GRUPOS, { atributo: "acao-setor", codigo: s.codigo });
}

export function ligarAcoesSetor() {
    $(document).on("click", "[data-acao-setor]", function (e) {
        e.preventDefault();
        const s = setores.get(String($(this).data("codigo"))) || { codigo: $(this).data("codigo") };
        if ($(this).data("acao-setor") === "enderecos") {
            const rotulo = `${s.area_descricao ? `${s.area_descricao} / ` : ""}${s.descricao || `Setor ${s.codigo}`}`;
            abrirTelaFiltrada({ chave: "enderecos", rota: "purchase/addressing", condicao: condicaoEm("setor", s.codigo, rotulo), filtros: { ativo: "" } });
        } else if (s.area_id) {
            location.href = `${base()}/purchase/addressing_area/view/${encodeURIComponent(s.area_id)}`;
        } else {
            toastr["info"]("Este setor não tem área.");
        }
    });
}

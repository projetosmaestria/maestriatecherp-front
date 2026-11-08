import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { avisoPermissao } from "../../../helpers/permissao.js";
import { escapar } from "../../../helpers/acoes_registro.js";

/*
 * Grid de uma aba de cadastro: a API devolve o cadastro inteiro já filtrado (texto e situação), então a grid é
 * client-side (ordenação e paginação no navegador). Primeira coluna com a caixa de seleção (exportar os selecionados).
 */

const semPermissao = (acao) => {
    const aviso = avisoPermissao(acao);
    return aviso ? ` data-sem-permissao="${escapar(aviso)}"` : "";
};

function acoes(r) {
    return `<div class="btn-group">
        <button type="button" class="btn btn-sm btn-light border btn-editar" data-id="${r.id}" title="Editar"${semPermissao("alterar")}><i class="fas fa-pen"></i></button>
        <button type="button" class="btn btn-sm btn-light border text-danger btn-excluir" data-id="${r.id}" title="Excluir"${semPermissao("excluir")}><i class="fas fa-trash-alt"></i></button>
    </div>`;
}

/**
 * criarGrid({ entidade, cfg, $tabela, filtros, filtrarLocal, aoCarregar, aoAbrir, aoEditar, aoExcluir })
 *   filtros()        parâmetros da API ({ texto, ativo })
 *   filtrarLocal(r)  filtro feito no navegador (situação dos substitutos)
 * Devolve { tabela, recarregar(), registro(id), selecionados() }.
 */
export function criarGrid({ entidade, cfg, $tabela, filtros, filtrarLocal = () => true, aoCarregar, aoAbrir, aoEditar, aoExcluir }) {
    let registros = [];
    $tabela.html(`<thead><tr><th></th>${cfg.colunas.map((c) => `<th${/text-right/.test(c.classe || "") ? ' class="text-right"' : ""}>${escapar(c.titulo)}</th>`).join("")}<th></th></tr></thead><tbody></tbody>`);

    const tabela = $tabela.DataTable({
        responsive: true,
        autoWidth: false,
        searching: false,
        pageLength: 25,
        lengthMenu: [[10, 25, 50, 100], [10, 25, 50, 100]],
        order: [],
        language: IDIOMA_DATATABLE,
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        data: [],
        columns: [
            { data: "id", orderable: false, checkboxes: { selectRow: true }, responsivePriority: 4 },
            ...cfg.colunas.map((c, i) => ({
                data: null,
                className: c.classe || "",
                responsivePriority: c.prioridade || 10 + i,
                render: (d, tipo, r) => (tipo === "display" ? c.html(r) : c.valor(r) ?? ""),
            })),
            { data: null, orderable: false, className: "text-right text-nowrap", responsivePriority: 2, render: (d, tipo, r) => (tipo === "display" ? acoes(r) : "") },
        ],
        select: { style: "multi", selector: "td:first-child" },
    });

    async function recarregar() {
        const params = new URLSearchParams(Object.entries(filtros()).filter(([, v]) => v !== "" && v !== null && v !== undefined));
        const r = await api_requisicao("GET", `/alcadas/${entidade}${params.toString() ? `?${params}` : ""}`);
        if (!r.ok) {
            registros = [];
            tabela.clear().draw();
            if (aoCarregar) aoCarregar(0, r);
            return;
        }
        registros = (r.dados && Array.isArray(r.dados.data) ? r.dados.data : []).filter(filtrarLocal);
        tabela.column(0).checkboxes.deselectAll();
        tabela.clear().rows.add(registros).draw();
        if (aoCarregar) aoCarregar(registros.length, r);
    }

    // Clique na linha abre o registro; caixa de seleção, botões e o "+" do modo responsivo mantêm o próprio comportamento
    $tabela.on("click", "tbody tr", function (e) {
        if ($(e.target).closest("td.dt-checkboxes-cell, a, button, input, .dtr-control").length) return;
        const dados = tabela.row(this).data();
        if (dados && dados.id) aoAbrir(dados.id);
    });
    $tabela.on("click", ".btn-editar", function () { aoEditar($(this).data("id")); });
    $tabela.on("click", ".btn-excluir", function () {
        const r = registros.find((x) => String(x.id) === String($(this).data("id")));
        if (r) aoExcluir(r);
    });

    return {
        tabela,
        recarregar,
        registro: (id) => registros.find((x) => String(x.id) === String(id)),
        total: () => registros.length,
        selecionados: () => tabela.column(0).checkboxes.selected().toArray(),
    };
}

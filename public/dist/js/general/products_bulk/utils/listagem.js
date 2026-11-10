import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";

/*
 * Grid do passo 1 da Alteração dinâmica de produtos (GET /produto_alteracao): caixa de seleção na primeira coluna,
 * colunas escolhidas pelo usuário (tela "produtos_alteracao") e clique na linha marcando o produto.
 */

export function escapar(texto) {
    return String(texto ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

const VAZIO = '<span class="grid-subtitulo">—</span>';
const DESENHOS = {
    produto: (p) => `<div class="grid-titulo">${escapar(p.descricao)}</div>${p.descr_reduz && p.descr_reduz !== p.descricao ? `<div class="grid-subtitulo">${escapar(p.descr_reduz)}</div>` : ""}`,
    situacao: (p) => (p.ativo === "N" ? '<span class="badge badge-secondary">Inativo</span>' : '<span class="badge badge-success">Ativo</span>'),
};
const PRIORIDADE = { produto: 1, grupo: 4, codigo: 5, marca: 6, ativo: 7 };

function desenharCelula(col, p) {
    if (col.coluna === "codigo") return `<span class="grid-numero">${escapar(p.codigo)}</span>`;
    if (DESENHOS[col.tipo]) return DESENHOS[col.tipo](p, col);
    const valor = p[col.dado];
    return valor === null || valor === undefined || valor === "" ? VAZIO : formatarValor(col, valor);
}

/** Cria a grid com as colunas escolhidas. Devolve { tabela }. */
export function criarListagem({ getFiltros, aoCarregar, colunas }) {
    $("#grid-produtos-alteracao").html(`
        <table id="datatable-produtos-alteracao" class="table grid-padrao">
            <thead><tr><th></th>${colunas.map((c) => `<th>${escapar(c.rotulo)}</th>`).join("")}<th></th></tr></thead>
            <tbody></tbody>
        </table>`);
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    const inicial = colunas.findIndex((c) => c.coluna === "produto") + 1 || 1;
    const base = window.base_url || "";
    let ultimoPedido = 0;
    const tabela = $("#datatable-produtos-alteracao").DataTable({
        responsive: true,
        autoWidth: false,
        processing: true,
        serverSide: true,
        searching: false,
        pageLength: 25,
        lengthMenu: [[10, 25, 50, 100], [10, 25, 50, 100]],
        order: [[inicial, "asc"]],
        language: IDIOMA_DATATABLE,
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: [
            { targets: 0, orderable: false, checkboxes: { selectRow: true }, responsivePriority: 2 },
            ...colunas.map((c, i) => ({
                targets: i + 1,
                orderable: !!ordenacao[i + 1],
                responsivePriority: prioridadeColuna(PRIORIDADE, c, i),
                className: c.tipo === "data" ? "text-nowrap" : "",
            })),
            { targets: colunas.length + 1, orderable: false, responsivePriority: 3, className: "text-right text-nowrap" },
        ],
        select: { style: "multi", selector: "td:first-child" },
        ajax: (data, callback) => {
            const pedido = ++ultimoPedido;
            const ordem = data.order && data.order[0] ? data.order[0] : { column: inicial, dir: "asc" };
            api_get("/produto_alteracao", {
                offset: data.start,
                limit: data.length,
                ordem: JSON.stringify([{ campo: ordenacao[ordem.column] || "descricao", ordem: ordem.dir }]),
                colunas: colunas.map((c) => c.coluna).join(","),
                ...getFiltros(),
            }).then((r) => {
                if (pedido !== ultimoPedido) return;
                const lista = r && Array.isArray(r.data) ? r.data : [];
                const total = r && r.total ? parseInt(r.total, 10) : 0;
                if (r && r.message && !Array.isArray(r.data)) toastr["error"](String(r.message).replace(/<[^>]+>/g, " "));
                callback({
                    draw: data.draw, recordsTotal: total, recordsFiltered: total,
                    data: lista.map((p) => [
                        p.codigo,
                        ...colunas.map((col) => desenharCelula(col, p)),
                        `<a href="${base}/general/products/view/${encodeURIComponent(p.codigo)}" target="_blank" rel="noopener" class="btn btn-sm btn-light border" title="Abrir o cadastro em outra aba">Ver</a>`,
                    ]),
                });
                if (aoCarregar) aoCarregar(total);
            }).catch(() => {
                callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                toastr["error"]("Não foi possível carregar os produtos. Tente novamente.");
            });
        },
    });
    return { tabela };
}

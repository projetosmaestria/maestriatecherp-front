import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { linkPermitido } from "../../../helpers/permissao.js";

// Índice da coluna na tabela -> campo de ordenação da API
const ORDENACAO = { 1: "descricao", 3: "qtd_grades" };

function escapar(texto) {
    return String(texto ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

// Os primeiros valores da característica, com a contagem dos demais
function resumoValores(valores) {
    const lista = Array.isArray(valores) ? valores.map((v) => v.valor) : [];
    if (!lista.length) return "—";
    const mostrados = lista.slice(0, 8).map((v) => `<span class="badge badge-light border mr-1">${escapar(v)}</span>`).join("");
    return mostrados + (lista.length > 8 ? `<span class="text-muted small">+${lista.length - 8}</span>` : "");
}

function colunaAcoes(r) {
    const base = window.base_url || "";
    // Sem a permissão Alterar (057.03) o clique mostra o aviso em vez de abrir a tela
    const editar = `<a ${linkPermitido(`${base}/general/grade_characteristics/edit/${r.codigo}`, "alterar")} class="btn btn-sm btn-light border" title="Editar"><i class="fas fa-pen"></i></a>`;
    return `
        <div class="btn-group">
            <a href="${base}/general/grade_characteristics/view/${r.codigo}" class="btn btn-sm btn-light border">Ver</a>
            ${editar}
        </div>`;
}

function htmlTabela() {
    return `
        <table id="datatable-caracteristicas-lista" class="table grid-padrao">
            <thead>
                <tr>
                    <th></th>
                    <th>Característica</th>
                    <th>Valores</th>
                    <th>Grades</th>
                    <th></th>
                </tr>
            </thead>
            <tbody></tbody>
        </table>`;
}

function criarListagem({ getFiltros, aoCarregar }) {
    $("#grid-lista").html(htmlTabela());
    const selecionavel = $(".tela").data("pode-excluir") !== 0;

    return $("#datatable-caracteristicas-lista").DataTable({
        responsive: true,
        autoWidth: false,
        processing: true,
        serverSide: true,
        searching: false,
        pageLength: 25,
        lengthMenu: [[10, 25, 50, 100], [10, 25, 50, 100]],
        order: [[1, "asc"]],
        language: IDIOMA_DATATABLE,
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: [
            { targets: 0, orderable: false, checkboxes: { selectRow: true }, visible: selecionavel, responsivePriority: 3 },
            { targets: 1, responsivePriority: 1 },
            { targets: 2, orderable: false, responsivePriority: 4, className: "grid-quebra" },
            { targets: 3, responsivePriority: 5 },
            { targets: 4, orderable: false, responsivePriority: 2, className: "text-right text-nowrap" },
        ],
        select: { style: "multi", selector: "td:first-child" },
        ajax: (data, callback) => {
            const ordem = data.order && data.order[0] ? data.order[0] : { column: 1, dir: "asc" };
            const params = {
                offset: data.start,
                limit: data.length,
                ordem: JSON.stringify([{ campo: ORDENACAO[ordem.column] || "descricao", ordem: ordem.dir }]),
                valores: "S",
                ...getFiltros(),
            };

            api_get("/carac_grade/", params)
                .then((response) => {
                    const lista = response && Array.isArray(response.data) ? response.data : [];
                    const total = response && response.total ? parseInt(response.total, 10) : 0;
                    callback({
                        draw: data.draw,
                        recordsTotal: total,
                        recordsFiltered: total,
                        data: lista.map((r) => [
                            r.codigo,
                            `<div class="grid-titulo">${escapar(r.descricao)}</div>${r.descricao_reduzida ? `<div class="grid-subtitulo">${escapar(r.descricao_reduzida)}</div>` : ""}`,
                            resumoValores(r.valores),
                            `<span class="grid-numero">${Number(r.qtd_grades) || 0}</span>`,
                            colunaAcoes(r),
                        ]),
                    });
                    if (aoCarregar) aoCarregar(total);
                })
                .catch(() => {
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    toastr["error"]("Não foi possível carregar as características de grade. Tente novamente.");
                });
        },
    });
}

export { criarListagem, ORDENACAO, escapar };

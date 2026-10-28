import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { linkPermitido } from "../../../helpers/permissao.js";

// Índice da coluna na tabela -> campo de ordenação da API
const ORDENACAO = { 1: "placa", 2: "marca", 3: "ano", 4: "cliente", 5: "frota" };

function escapar(texto) {
    return String(texto ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

// "BI-COMBUSTÍVEL" -> "Bi-combustível"
const legivel = (texto) => String(texto || "").charAt(0) + String(texto || "").slice(1).toLowerCase();

function colunaAcoes(v) {
    const base = window.base_url || "";
    // Sem a permissão Alterar (006.03) o clique mostra o aviso em vez de abrir a edição
    const editar = `<a ${linkPermitido(`${base}/general/vehicles/edit/${v.codigo}`, "alterar")} class="btn btn-sm btn-light border" title="Editar"><i class="fas fa-pen"></i></a>`;
    return `
        <div class="btn-group">
            <a href="${base}/general/vehicles/view/${v.codigo}" class="btn btn-sm btn-light border">Ver</a>
            ${editar}
        </div>`;
}

function htmlTabela() {
    return `
        <table id="datatable-veiculos-lista" class="table grid-padrao">
            <thead>
                <tr>
                    <th></th>
                    <th>Placa</th>
                    <th>Marca / modelo</th>
                    <th>Ano</th>
                    <th>Cliente</th>
                    <th>Frota</th>
                    <th></th>
                </tr>
            </thead>
            <tbody></tbody>
        </table>`;
}

function criarListagem({ getFiltros, aoCarregar }) {
    $("#datatable-list-vehicles").html(htmlTabela());
    const selecionavel = $(".tela").data("pode-excluir") !== 0;

    return $("#datatable-veiculos-lista").DataTable({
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
            { targets: 1, responsivePriority: 1, className: "text-nowrap" },
            { targets: 2, responsivePriority: 4 },
            { targets: 3, responsivePriority: 7 },
            { targets: 4, responsivePriority: 5 },
            { targets: 5, responsivePriority: 6 },
            { targets: 6, orderable: false, responsivePriority: 2, className: "text-right text-nowrap" },
        ],
        select: { style: "multi", selector: "td:first-child" },
        ajax: (data, callback) => {
            const ordem = data.order && data.order[0] ? data.order[0] : { column: 1, dir: "asc" };
            const params = {
                offset: data.start,
                limit: data.length,
                ordem: JSON.stringify([{ campo: ORDENACAO[ordem.column] || "placa", ordem: ordem.dir }]),
                ...getFiltros(),
            };

            api_get("/veiculos/", params)
                .then((response) => {
                    const lista = response && Array.isArray(response.data) ? response.data : [];
                    const total = response && response.total ? parseInt(response.total, 10) : 0;
                    callback({
                        draw: data.draw,
                        recordsTotal: total,
                        recordsFiltered: total,
                        data: lista.map((v) => {
                            const cliente = v.cliente && v.cliente.nome ? v.cliente.apelido || v.cliente.nome : "";
                            return [
                                v.codigo,
                                `<div class="grid-titulo grid-numero">${escapar(v.placa)}</div>${v.uf_placa ? `<div class="grid-subtitulo">${escapar(v.uf_placa)}</div>` : ""}`,
                                `<div class="grid-titulo">${escapar(v.modelo && v.modelo.descricao) || "—"}</div><div class="grid-subtitulo">${escapar(v.marca && v.marca.descricao)}${v.combustivel ? ` · ${escapar(legivel(v.combustivel))}` : ""}</div>`,
                                `<span class="grid-numero">${escapar(v.ano) || "—"}</span>`,
                                cliente ? `<div class="grid-titulo">${escapar(cliente)}</div>${v.cliente.cidade ? `<div class="grid-subtitulo">${escapar([v.cliente.cidade, v.cliente.estado].filter(Boolean).join(" - "))}</div>` : ""}` : '<span class="grid-subtitulo">—</span>',
                                escapar(v.frota) || '<span class="grid-subtitulo">—</span>',
                                colunaAcoes(v),
                            ];
                        }),
                    });
                    if (aoCarregar) aoCarregar(total);
                })
                .catch(() => {
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    toastr["error"]("Não foi possível carregar os veículos. Tente novamente.");
                });
        },
    });
}

export { criarListagem, ORDENACAO };

import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { linkPermitido } from "../../../helpers/permissao.js";

// Índice da coluna na tabela -> campo de ordenação da API
const ORDENACAO = { 1: "codigo", 2: "descricao", 3: "marca" };

function escapar(texto) {
    return String(texto ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

// Marcas em ordem alfabética (lista pequena), para o filtro e a busca do formulário
async function carregarMarcas() {
    const resposta = await api_get("/marca_veic/", { limit: -1, ordem: JSON.stringify([{ campo: "descricao", ordem: "asc" }]) }).catch(() => null);
    return resposta && Array.isArray(resposta.data) ? resposta.data : [];
}

function colunaAcoes(m) {
    const base = window.base_url || "";
    // Sem a permissão Alterar (008.03) o clique mostra o aviso em vez de abrir a edição
    const editar = `<a ${linkPermitido(`${base}/general/vehicles_models/edit/${m.codigo}`, "alterar")} class="btn btn-sm btn-light border" title="Editar"><i class="fas fa-pen"></i></a>`;
    return `
        <div class="btn-group">
            <a href="${base}/general/vehicles_models/view/${m.codigo}" class="btn btn-sm btn-light border">Ver</a>
            ${editar}
        </div>`;
}

function htmlTabela() {
    return `
        <table id="datatable-modelos-lista" class="table grid-padrao">
            <thead>
                <tr>
                    <th></th>
                    <th>Cód.</th>
                    <th>Modelo</th>
                    <th>Marca</th>
                    <th>Veículos</th>
                    <th></th>
                </tr>
            </thead>
            <tbody></tbody>
        </table>`;
}

function criarListagem({ getFiltros, aoCarregar }) {
    $("#datatable-list-vehicles_models").html(htmlTabela());
    const selecionavel = $(".tela").data("pode-excluir") !== 0;

    return $("#datatable-modelos-lista").DataTable({
        responsive: true,
        autoWidth: false,
        processing: true,
        serverSide: true,
        searching: false,
        pageLength: 25,
        lengthMenu: [[10, 25, 50, 100], [10, 25, 50, 100]],
        order: [[3, "asc"]],
        language: IDIOMA_DATATABLE,
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: [
            { targets: 0, orderable: false, checkboxes: { selectRow: true }, visible: selecionavel, responsivePriority: 3 },
            { targets: 1, responsivePriority: 5, className: "text-nowrap" },
            { targets: 2, responsivePriority: 1 },
            { targets: 3, responsivePriority: 4 },
            { targets: 4, orderable: false, responsivePriority: 6 },
            { targets: 5, orderable: false, responsivePriority: 2, className: "text-right text-nowrap" },
        ],
        select: { style: "multi", selector: "td:first-child" },
        ajax: (data, callback) => {
            const ordem = data.order && data.order[0] ? data.order[0] : { column: 3, dir: "asc" };
            const params = {
                offset: data.start,
                limit: data.length,
                ordem: JSON.stringify([{ campo: ORDENACAO[ordem.column] || "marca", ordem: ordem.dir }]),
                ...getFiltros(),
            };

            api_get("/modelo_veic/", params)
                .then((response) => {
                    const lista = response && Array.isArray(response.data) ? response.data : [];
                    const total = response && response.total ? parseInt(response.total, 10) : 0;
                    callback({
                        draw: data.draw,
                        recordsTotal: total,
                        recordsFiltered: total,
                        data: lista.map((m) => {
                            const veiculos = Number(m.qtd_veiculos) || 0;
                            return [
                                m.codigo,
                                `<span class="grid-numero">${escapar(m.codigo)}</span>`,
                                `<div class="grid-titulo">${escapar(m.descricao)}</div>`,
                                m.marca ? escapar(m.marca.descricao) : '<span class="grid-subtitulo">Sem marca</span>',
                                veiculos ? `<span class="grid-numero">${veiculos}</span>` : '<span class="grid-subtitulo">Nenhum</span>',
                                colunaAcoes(m),
                            ];
                        }),
                    });
                    if (aoCarregar) aoCarregar(total);
                })
                .catch(() => {
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    toastr["error"]("Não foi possível carregar os modelos. Tente novamente.");
                });
        },
    });
}

export { criarListagem, carregarMarcas, ORDENACAO };

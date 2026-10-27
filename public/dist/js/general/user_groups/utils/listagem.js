import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";

// Índice da coluna na tabela -> campo de ordenação da API
const ORDENACAO = { 1: "codigo", 2: "descricao", 5: "ativo" };

function escapar(texto) {
    return String(texto ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

function dataBr(data) {
    return /^\d{4}-\d{2}-\d{2}/.test(data || "") && !String(data).startsWith("0000") ? data.slice(0, 10).split("-").reverse().join("/") : "";
}

function quantidade(qtd, singular, plural) {
    const n = Number(qtd) || 0;
    return n ? `<span class="grid-numero">${n.toLocaleString("pt-BR")}</span> <span class="grid-subtitulo d-inline">${n === 1 ? singular : plural}</span>` : '<span class="grid-subtitulo">Nenhum</span>';
}

function colunaAcoes(g) {
    const base = window.base_url || "";
    // Sem a permissão Alterar (407.03) a view marca data-pode-alterar="0"
    const editar = $(".tela").data("pode-alterar") === 0 ? "" :
        `<a href="${base}/general/user_groups/edit/${g.codigo}" class="btn btn-sm btn-light border" title="Editar"><i class="fas fa-pen"></i></a>`;
    // Duplicar exige Novo (407.02) e Permissões de Acesso (407.06)
    const duplicar = $(".tela").data("pode-duplicar") !== 1 ? "" :
        `<a href="${base}/general/user_groups/create?origem=${encodeURIComponent(g.codigo)}" class="btn btn-sm btn-light border" title="Duplicar"><i class="fas fa-copy"></i></a>`;
    return `
        <div class="btn-group">
            <a href="${base}/general/user_groups/view/${g.codigo}" class="btn btn-sm btn-light border">Ver</a>
            ${editar}
            ${duplicar}
        </div>`;
}

function htmlTabela() {
    return `
        <table id="datatable-grupos-lista" class="table grid-padrao">
            <thead>
                <tr>
                    <th></th>
                    <th>Cód.</th>
                    <th>Grupo</th>
                    <th>Permissões</th>
                    <th>Colaboradores</th>
                    <th>Situação</th>
                    <th></th>
                </tr>
            </thead>
            <tbody></tbody>
        </table>`;
}

function criarListagem({ getFiltros, aoCarregar }) {
    $("#datatable-list-user_groups").html(htmlTabela());
    const selecionavel = $(".tela").data("pode-excluir") !== 0;

    return $("#datatable-grupos-lista").DataTable({
        responsive: true,
        autoWidth: false,
        processing: true,
        serverSide: true,
        searching: false,
        pageLength: 25,
        lengthMenu: [[10, 25, 50, 100], [10, 25, 50, 100]],
        order: [[2, "asc"]],
        language: IDIOMA_DATATABLE,
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: [
            { targets: 0, orderable: false, checkboxes: { selectRow: true }, visible: selecionavel, responsivePriority: 3 },
            { targets: 1, responsivePriority: 4, className: "text-nowrap" },
            { targets: 2, responsivePriority: 1 },
            { targets: 3, orderable: false, responsivePriority: 6, className: "text-nowrap" },
            { targets: 4, orderable: false, responsivePriority: 5, className: "text-nowrap" },
            { targets: 5, responsivePriority: 7 },
            { targets: 6, orderable: false, responsivePriority: 2, className: "text-right text-nowrap" },
        ],
        select: { style: "multi", selector: "td:first-child" },
        ajax: (data, callback) => {
            const ordem = data.order && data.order[0] ? data.order[0] : { column: 2, dir: "asc" };
            const params = {
                offset: data.start,
                limit: data.length,
                ordem: JSON.stringify([{ campo: ORDENACAO[ordem.column] || "descricao", ordem: ordem.dir }]),
                ...getFiltros(),
            };

            api_get("/grupo_usuario/", params)
                .then((response) => {
                    const lista = response && Array.isArray(response.data) ? response.data : [];
                    const total = response && response.total ? parseInt(response.total, 10) : 0;
                    callback({
                        draw: data.draw,
                        recordsTotal: total,
                        recordsFiltered: total,
                        data: lista.map((g) => {
                            const cadastro = dataBr(g.data_cadastro);
                            return [
                                g.codigo,
                                `<span class="grid-numero">${escapar(g.codigo)}</span>`,
                                `<div class="grid-titulo">${escapar(g.descricao)}</div>${cadastro ? `<div class="grid-subtitulo">Cadastrado em ${cadastro}</div>` : ""}`,
                                quantidade(g.qtd_permissoes, "permissão", "permissões"),
                                quantidade(g.qtd_colaboradores, "colaborador", "colaboradores"),
                                g.ativo === "S" ? '<span class="badge badge-success">Ativo</span>' : '<span class="badge badge-secondary">Inativo</span>',
                                colunaAcoes(g),
                            ];
                        }),
                    });
                    if (aoCarregar) aoCarregar(total);
                })
                .catch(() => {
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    toastr["error"]("Não foi possível carregar os grupos de usuários. Tente novamente.");
                });
        },
    });
}

export { criarListagem, ORDENACAO };

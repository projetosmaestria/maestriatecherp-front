import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { linkPermitido } from "../../../helpers/permissao.js";

// Índice da coluna na tabela -> campo de ordenação da API
const ORDENACAO = { 1: "descricao", 2: "num_original", 3: "grupo_nome", 4: "marca_nome", 5: "qtd_variacoes", 6: "preco", 7: "ativo" };

function escapar(texto) {
    return String(texto ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

const moeda = (v) => Number(v || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function colunaAcoes(r) {
    const base = window.base_url || "";
    // Sem a permissão Alterar (300.03) o clique mostra o aviso em vez de abrir a tela
    const editar = `<a ${linkPermitido(`${base}/general/grades/edit/${r.codigo}`, "alterar")} class="btn btn-sm btn-light border" title="Editar"><i class="fas fa-pen"></i></a>`;
    return `
        <div class="btn-group">
            <a href="${base}/general/grades/view/${r.codigo}" class="btn btn-sm btn-light border">Ver</a>
            ${editar}
        </div>`;
}

function colunaGrade(r) {
    const detalhes = [`Cód. ${r.codigo}`];
    if (r.eixos) detalhes.push(escapar(r.eixos));
    return `<div class="grid-titulo">${escapar(r.descricao)}</div><div class="grid-subtitulo">${detalhes.join(" · ")}</div>`;
}

function colunaGrupo(r) {
    if (!r.grupo_nome) return "—";
    const subgrupo = r.subgrupo_nome ? `<div class="grid-subtitulo">${escapar(r.subgrupo_nome)}</div>` : "";
    return `<div>${escapar(r.grupo_nome)}</div>${subgrupo}`;
}

function htmlTabela() {
    return `
        <table id="datatable-grades-lista" class="table grid-padrao">
            <thead>
                <tr>
                    <th></th>
                    <th>Grade</th>
                    <th>Referência</th>
                    <th>Grupo</th>
                    <th>Marca</th>
                    <th class="text-right">Variações</th>
                    <th class="text-right">Preço</th>
                    <th>Situação</th>
                    <th></th>
                </tr>
            </thead>
            <tbody></tbody>
        </table>`;
}

function criarListagem({ getFiltros, aoCarregar }) {
    $("#grid-lista").html(htmlTabela());
    const selecionavel = $(".tela").data("pode-excluir") !== 0;

    return $("#datatable-grades-lista").DataTable({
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
            { targets: 2, responsivePriority: 7 },
            { targets: 3, responsivePriority: 6 },
            { targets: 4, responsivePriority: 8 },
            { targets: 5, responsivePriority: 4, className: "text-right" },
            { targets: 6, responsivePriority: 5, className: "text-right" },
            { targets: 7, responsivePriority: 9 },
            { targets: 8, orderable: false, responsivePriority: 2, className: "text-right text-nowrap" },
        ],
        select: { style: "multi", selector: "td:first-child" },
        ajax: (data, callback) => {
            const ordem = data.order && data.order[0] ? data.order[0] : { column: 1, dir: "asc" };
            const params = {
                offset: data.start,
                limit: data.length,
                ordem: JSON.stringify([{ campo: ORDENACAO[ordem.column] || "descricao", ordem: ordem.dir }]),
                ...getFiltros(),
            };

            api_get("/grade/", params)
                .then((response) => {
                    const lista = response && Array.isArray(response.data) ? response.data : [];
                    const total = response && response.total ? parseInt(response.total, 10) : 0;
                    callback({
                        draw: data.draw,
                        recordsTotal: total,
                        recordsFiltered: total,
                        data: lista.map((r) => [
                            r.codigo,
                            colunaGrade(r),
                            escapar(r.num_original) || "—",
                            colunaGrupo(r),
                            escapar(r.marca_nome) || "—",
                            `<span class="grid-numero" title="${Number(r.qtd_ativas) || 0} ativa(s)">${Number(r.qtd_variacoes) || 0}</span>`,
                            `<span class="grid-numero">${moeda(r.preco)}</span>`,
                            r.ativo === "N" ? '<span class="badge badge-secondary">Inativa</span>' : '<span class="badge badge-success">Ativa</span>',
                            colunaAcoes(r),
                        ]),
                    });
                    if (aoCarregar) aoCarregar(total);
                })
                .catch(() => {
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    toastr["error"]("Não foi possível carregar as grades. Tente novamente.");
                });
        },
    });
}

export { criarListagem, ORDENACAO, escapar, moeda };

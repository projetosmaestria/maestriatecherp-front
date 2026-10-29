import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { corDoTexto } from "../../../general/status/utils/cores.js";

/*
 * Grid de Compras > Cadastros > Departamentos. A versão antiga (utils/datatable.js) fica como estava.
 */

// Índice da coluna na tabela -> campo de ordenação da API
const ORDENACAO = { 1: "descricao", 2: "qtd_colaboradores", 3: "data_cadastro", 4: "ativo" };

function escapar(texto) {
    return String(texto ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

function data(d) {
    const texto = String(d || "").slice(0, 10);
    return /^\d{4}-\d{2}-\d{2}$/.test(texto) && texto > "1900-01-01" ? texto.split("-").reverse().join("/") : "—";
}

/** Selo com a cor do departamento (mesmo visual da prévia do formulário). */
function selo(r) {
    const cor = /^#[0-9a-f]{6}$/i.test(r.cor || "") ? r.cor : "#000000";
    return `<span class="badge" style="background:${cor};color:${corDoTexto(cor)};border:1px solid rgba(0,0,0,.15)">${escapar(r.descricao)}</span>`;
}

function colunaAcoes(r) {
    const base = window.base_url || "";
    // Sem a permissão Alterar (409.03) o clique mostra o aviso em vez de abrir a tela
    const editar = `<a ${linkPermitido(`${base}/purchase/departaments/edit/${r.codigo}`, "alterar")} class="btn btn-sm btn-light border" title="Editar"><i class="fas fa-pen"></i></a>`;
    return `
        <div class="btn-group">
            <a href="${base}/purchase/departaments/view/${r.codigo}" class="btn btn-sm btn-light border">Ver</a>
            ${editar}
        </div>`;
}

function htmlTabela() {
    return `
        <table id="datatable-departamentos-lista" class="table grid-padrao">
            <thead>
                <tr>
                    <th></th>
                    <th>Departamento</th>
                    <th class="text-right">Colaboradores</th>
                    <th>Cadastro</th>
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

    const tabela = $("#datatable-departamentos-lista").DataTable({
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
            { targets: 2, responsivePriority: 4, className: "text-right" },
            { targets: 3, responsivePriority: 6 },
            { targets: 4, responsivePriority: 5 },
            { targets: 5, orderable: false, responsivePriority: 2, className: "text-right text-nowrap" },
        ],
        select: { style: "multi", selector: "td:first-child" },
        ajax: (dt, callback) => {
            const ordem = dt.order && dt.order[0] ? dt.order[0] : { column: 1, dir: "asc" };
            const params = {
                offset: dt.start,
                limit: dt.length,
                ordem: JSON.stringify([{ campo: ORDENACAO[ordem.column] || "descricao", ordem: ordem.dir }]),
                ...getFiltros(),
            };

            api_get("/departamento/", params)
                .then((resposta) => {
                    const lista = resposta && Array.isArray(resposta.data) ? resposta.data : [];
                    const total = resposta && resposta.total ? parseInt(resposta.total, 10) : 0;
                    callback({
                        draw: dt.draw,
                        recordsTotal: total,
                        recordsFiltered: total,
                        data: lista.map((r) => [
                            r.codigo,
                            `<div class="grid-titulo">${selo(r)}</div><div class="grid-subtitulo">Cód. ${escapar(r.codigo)}</div>`,
                            `<span class="grid-numero">${(Number(r.qtd_colaboradores) || 0).toLocaleString("pt-BR")}</span>`,
                            `<span class="grid-numero">${data(r.data_cadastro)}</span>`,
                            r.ativo === "N" ? '<span class="badge badge-secondary">Inativo</span>' : '<span class="badge badge-success">Ativo</span>',
                            colunaAcoes(r),
                        ]),
                    });
                })
                .catch(() => {
                    callback({ draw: dt.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    toastr["error"]("Não foi possível carregar os departamentos. Tente novamente.");
                });
        },
    });
    // Resumo pelo desenho da grid: o DataTables descarta respostas antigas quando os filtros mudam rápido
    if (aoCarregar) tabela.on("draw", () => aoCarregar(tabela.page.info().recordsDisplay));
    return tabela;
}

export { criarListagem, ORDENACAO, escapar };

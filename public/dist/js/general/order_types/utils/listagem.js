import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { linkPermitido } from "../../../helpers/permissao.js";

// Módulos em que o tipo vale (campos S/N de tipos_pedidos)
const USOS = { vendas: "Vendas", compras: "Compras" };

// Índice da coluna na tabela -> campo de ordenação da API
const ORDENACAO = { 1: "codigo", 2: "descricao", 5: "ativo" };

function escapar(texto) {
    return String(texto ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

function colunaTipo(t) {
    const detalhes = [];
    if (t.dias_parcela_faturamento) detalhes.push(`parcela em ${t.dias_parcela_faturamento} dia(s)`);
    if (t.obrigatorio_anexo_pedido === "S") detalhes.push("anexo obrigatório");
    if (t.site === "S") detalhes.push("site");
    return `<div class="grid-titulo">${escapar(t.tipo)}</div>${detalhes.length ? `<div class="grid-subtitulo">${escapar(detalhes.join(" · "))}</div>` : ""}`;
}

function colunaUsos(t) {
    const marcados = Object.keys(USOS).filter((campo) => t[campo] === "S");
    if (!marcados.length) return '<span class="grid-subtitulo">Nenhum</span>';
    return marcados.map((campo) => `<span class="badge badge-light border mr-1">${USOS[campo]}</span>`).join("");
}

function colunaAcoes(t) {
    const base = window.base_url || "";
    // Sem a permissão Alterar (432.03) o clique mostra o aviso em vez de abrir a edição
    const editar = `<a ${linkPermitido(`${base}/general/order_types/edit/${t.codigo}`, "alterar")} class="btn btn-sm btn-light border" title="Editar"><i class="fas fa-pen"></i></a>`;
    return `
        <div class="btn-group">
            <a href="${base}/general/order_types/view/${t.codigo}" class="btn btn-sm btn-light border">Ver</a>
            ${editar}
        </div>`;
}

function htmlTabela() {
    return `
        <table id="datatable-tipos-lista" class="table grid-padrao">
            <thead>
                <tr>
                    <th></th>
                    <th>Cód.</th>
                    <th>Tipo de pedido</th>
                    <th>Aplicado em</th>
                    <th>Dias p/ parcela</th>
                    <th>Situação</th>
                    <th></th>
                </tr>
            </thead>
            <tbody></tbody>
        </table>`;
}

function criarListagem({ getFiltros, aoCarregar }) {
    $("#datatable-list-order_types").html(htmlTabela());
    const selecionavel = $(".tela").data("pode-excluir") !== 0;

    return $("#datatable-tipos-lista").DataTable({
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
            { targets: 3, orderable: false, responsivePriority: 5 },
            { targets: 4, orderable: false, responsivePriority: 7, className: "text-nowrap" },
            { targets: 5, responsivePriority: 6 },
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

            api_get("/tipo_pedido/", params)
                .then((response) => {
                    const lista = response && Array.isArray(response.data) ? response.data : [];
                    const total = response && response.total ? parseInt(response.total, 10) : 0;
                    callback({
                        draw: data.draw,
                        recordsTotal: total,
                        recordsFiltered: total,
                        data: lista.map((t) => [
                            t.codigo,
                            `<span class="grid-numero">${escapar(t.codigo)}</span>`,
                            colunaTipo(t),
                            colunaUsos(t),
                            `<span class="grid-numero">${t.dias_parcela_faturamento ? escapar(t.dias_parcela_faturamento) : "—"}</span>`,
                            Number(t.ativo) === 1 ? '<span class="badge badge-success">Ativo</span>' : '<span class="badge badge-secondary">Inativo</span>',
                            colunaAcoes(t),
                        ]),
                    });
                    if (aoCarregar) aoCarregar(total);
                })
                .catch(() => {
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    toastr["error"]("Não foi possível carregar os tipos de pedido. Tente novamente.");
                });
        },
    });
}

export { criarListagem, USOS, ORDENACAO };

import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { linkPermitido } from "../../../helpers/permissao.js";

// Índice da coluna na tabela -> campo de ordenação da API
const ORDENACAO = { 1: "descricao", 2: "num_fabricante", 3: "grupo_nome", 4: "marca_nome", 5: "unidade", 6: "preco", 7: "estoque", 8: "ativo" };

function escapar(texto) {
    return String(texto ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

const moeda = (v) => Number(v || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const quantidade = (v) => Number(v || 0).toLocaleString("pt-BR", { maximumFractionDigits: 3 });

function colunaAcoes(r) {
    const base = window.base_url || "";
    // Sem a permissão Alterar (009.03) o clique mostra o aviso em vez de abrir a tela
    const editar = `<a ${linkPermitido(`${base}/general/products/edit/${r.codigo}`, "alterar")} class="btn btn-sm btn-light border" title="Editar"><i class="fas fa-pen"></i></a>`;
    return `
        <div class="btn-group">
            <a href="${base}/general/products/view/${r.codigo}" class="btn btn-sm btn-light border">Ver</a>
            ${editar}
        </div>`;
}

function colunaProduto(r) {
    const detalhes = [`Cód. ${r.codigo}`];
    if (r.num_original) detalhes.push(`Ref. ${escapar(r.num_original)}`);
    const grade = Number(r.grade) ? ' <span class="badge badge-info" title="Produto gerado por uma grade">Grade</span>' : "";
    return `<div class="grid-titulo">${escapar(r.descricao)}${grade}</div><div class="grid-subtitulo">${detalhes.join(" · ")}</div>`;
}

function colunaGrupo(r) {
    if (!r.grupo_nome) return "—";
    const subgrupo = r.subgrupo_nome
        ? `<div class="grid-subtitulo">${escapar(r.subgrupo_nome)}</div>`
        : Number(r.subgrupo) ? '<div class="grid-subtitulo text-warning" title="O subgrupo gravado não existe neste grupo">Subgrupo inválido</div>' : "";
    return `<div>${escapar(r.grupo_nome)}</div>${subgrupo}`;
}

function htmlTabela() {
    return `
        <table id="datatable-produtos-lista" class="table grid-padrao">
            <thead>
                <tr>
                    <th></th>
                    <th>Produto</th>
                    <th>Cód. barras</th>
                    <th>Grupo</th>
                    <th>Marca</th>
                    <th>Unid.</th>
                    <th class="text-right">Preço</th>
                    <th class="text-right">Estoque</th>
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

    return $("#datatable-produtos-lista").DataTable({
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
            { targets: 4, responsivePriority: 9 },
            { targets: 5, responsivePriority: 8 },
            { targets: 6, responsivePriority: 4, className: "text-right" },
            { targets: 7, responsivePriority: 5, className: "text-right" },
            { targets: 8, responsivePriority: 10 },
            { targets: 9, orderable: false, responsivePriority: 2, className: "text-right text-nowrap" },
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

            api_get("/produto/cadastro", params)
                .then((response) => {
                    const lista = response && Array.isArray(response.data) ? response.data : [];
                    const total = response && response.total ? parseInt(response.total, 10) : 0;
                    callback({
                        draw: data.draw,
                        recordsTotal: total,
                        recordsFiltered: total,
                        data: lista.map((r) => [
                            r.codigo,
                            colunaProduto(r),
                            r.num_fabricante ? `<span class="grid-numero">${escapar(r.num_fabricante)}</span>` : "—",
                            colunaGrupo(r),
                            escapar(r.marca_nome) || "—",
                            escapar(r.unidade) || '<span class="text-warning" title="Produto sem unidade de medida">—</span>',
                            `<span class="grid-numero">${moeda(r.preco)}</span>`,
                            `<span class="grid-numero${Number(r.estoque) < 0 ? " text-danger" : ""}">${quantidade(r.estoque)}</span>`,
                            r.ativo === "N" ? '<span class="badge badge-secondary">Inativo</span>' : '<span class="badge badge-success">Ativo</span>',
                            colunaAcoes(r),
                        ]),
                    });
                    if (aoCarregar) aoCarregar(total);
                })
                .catch(() => {
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    toastr["error"]("Não foi possível carregar os produtos. Tente novamente.");
                });
        },
    });
}

export { criarListagem, ORDENACAO, escapar, moeda, quantidade };

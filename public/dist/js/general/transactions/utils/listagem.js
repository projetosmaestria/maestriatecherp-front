import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { linkPermitido } from "../../../helpers/permissao.js";

// Tipo da transação (coluna TIPO) -> texto e cor do selo
const TIPOS = {
    V: ["Venda/Prestação", "success"],
    C: ["Compra/Aquisição", "primary"],
    D: ["Devolução", "warning"],
    T: ["Transferência", "info"],
    O: ["Outras", "secondary"],
    H: ["Conhec. de transporte", "dark"],
    L: ["Complemento", "light"],
    P: ["Permuta", "light"],
};

// Índice da coluna na tabela -> campo de ordenação da API
const ORDENACAO = { 1: "codigo", 2: "nome", 3: "tipo", 4: "ent_sai", 5: "ativa" };

function escapar(texto) {
    return String(texto ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

function colunaAcoes(t) {
    const base = window.base_url || "";
    // Sem a permissão (035.03 / 035.02) o clique mostra o aviso em vez de abrir a tela
    const editar = `<a ${linkPermitido(`${base}/general/transactions/edit/${t.id}`, "alterar")} class="btn btn-sm btn-light border" title="Editar"><i class="fas fa-pen"></i></a>`;
    const duplicar = `<a ${linkPermitido(`${base}/general/transactions/create?modelo=${t.id}`, "duplicar")} class="btn btn-sm btn-light border" title="Duplicar"><i class="fas fa-copy"></i></a>`;
    return `
        <div class="btn-group">
            <a href="${base}/general/transactions/view/${t.id}" class="btn btn-sm btn-light border">Ver</a>
            ${editar}
            ${duplicar}
        </div>`;
}

function htmlTabela() {
    return `
        <table id="datatable-transacoes-lista" class="table grid-padrao">
            <thead>
                <tr>
                    <th></th>
                    <th>Filial / cód.</th>
                    <th>Transação</th>
                    <th>Tipo</th>
                    <th>Movimento</th>
                    <th>Situação</th>
                    <th></th>
                </tr>
            </thead>
            <tbody></tbody>
        </table>`;
}

function criarListagem({ getFiltros, aoCarregar, filiais }) {
    $("#datatable-list-transactions").html(htmlTabela());
    const selecionavel = $(".tela").data("pode-excluir") !== 0;
    const nomes = Object.fromEntries(filiais.map((f) => [f.codigo, f.nome]));

    return $("#datatable-transacoes-lista").DataTable({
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
            { targets: 3, responsivePriority: 5 },
            { targets: 4, responsivePriority: 6 },
            { targets: 5, responsivePriority: 7 },
            { targets: 6, orderable: false, responsivePriority: 2, className: "text-right text-nowrap" },
        ],
        select: { style: "multi", selector: "td:first-child" },
        ajax: (data, callback) => {
            const ordem = data.order && data.order[0] ? data.order[0] : { column: 2, dir: "asc" };
            const params = {
                offset: data.start,
                limit: data.length,
                ordem: JSON.stringify([{ campo: ORDENACAO[ordem.column] || "nome", ordem: ordem.dir }]),
                ...getFiltros(),
            };

            api_get("/transacoes/", params)
                .then((response) => {
                    const lista = response && Array.isArray(response.data) ? response.data : [];
                    const total = response && response.total ? parseInt(response.total, 10) : 0;
                    callback({
                        draw: data.draw,
                        recordsTotal: total,
                        recordsFiltered: total,
                        data: lista.map((t) => {
                            const [tipo, cor] = TIPOS[t.tipo] || [t.tipo, "secondary"];
                            const movimento = [{ E: "Entrada", S: "Saída" }[t.ent_sai], { C: "de cliente", F: "de fornecedor" }[t.cli_for]].filter(Boolean).join(" ");
                            return [
                                t.id,
                                `<span class="grid-numero">${escapar(t.codigo)}</span><div class="grid-subtitulo">${escapar(nomes[String(t.filial)] || `Filial ${t.filial}`)}</div>`,
                                `<div class="grid-titulo">${escapar(t.nome)}</div>${t.natureza && t.natureza !== t.nome ? `<div class="grid-subtitulo">${escapar(t.natureza)}</div>` : ""}`,
                                `<span class="badge badge-${cor} border">${escapar(tipo)}</span>`,
                                escapar(movimento) || "—",
                                t.ativa === "N" ? '<span class="badge badge-secondary">Inativa</span>' : '<span class="badge badge-success">Ativa</span>',
                                colunaAcoes(t),
                            ];
                        }),
                    });
                    if (aoCarregar) aoCarregar(total);
                })
                .catch(() => {
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    toastr["error"]("Não foi possível carregar as transações. Tente novamente.");
                });
        },
    });
}

export { criarListagem, ORDENACAO, TIPOS };

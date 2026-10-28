import { api_get } from "../../../helpers/api/get.js";
import { corParaHex, corDoTexto } from "./cores.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { linkPermitido } from "../../../helpers/permissao.js";

// Onde o status aparece no SAX Web (campos S/N de cad_status)
const USOS = {
    exibir_em_orcamentos: "Orçamentos",
    exibir_em_pedidos: "Pedidos",
    aprovar_ordem_servico: "Aprova O.S.",
    site: "Site",
    visivel_cliente_online: "Cliente online",
};

// Índice da coluna na tabela -> campo de ordenação da API
const ORDENACAO = { 1: "codigo", 2: "descricao", 4: "ordem", 5: "situacao" };

function escapar(texto) {
    return String(texto ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

// Selo com a própria cor do status, como aparece em pedidos e orçamentos
function seloStatus(s) {
    const fundo = corParaHex(s.cor);
    return `<span class="badge" style="background:${fundo};color:${corDoTexto(fundo)};border:1px solid rgba(0,0,0,.15);font-size:.8rem">${escapar(s.descricao)}</span>`;
}

function colunaUsos(s) {
    const marcados = Object.keys(USOS).filter((campo) => s[campo] === "S");
    if (!marcados.length) return '<span class="grid-subtitulo">Nenhum</span>';
    return marcados.map((campo) => `<span class="badge badge-light border mr-1">${USOS[campo]}</span>`).join("");
}

function colunaAcoes(s) {
    const base = window.base_url || "";
    // Sem a permissão Alterar (1004.03) o clique mostra o aviso em vez de abrir a tela
    return `
        <div class="btn-group">
            <a href="${base}/general/status/view/${s.codigo}" class="btn btn-sm btn-light border">Ver</a>
            <a ${linkPermitido(`${base}/general/status/edit/${s.codigo}`, "alterar")} class="btn btn-sm btn-light border" title="Editar"><i class="fas fa-pen"></i></a>
        </div>`;
}

function htmlTabela() {
    return `
        <table id="datatable-status-lista" class="table grid-padrao">
            <thead>
                <tr>
                    <th></th>
                    <th>Cód.</th>
                    <th>Status</th>
                    <th>Usado em</th>
                    <th>Ordem</th>
                    <th>Situação</th>
                    <th></th>
                </tr>
            </thead>
            <tbody></tbody>
        </table>`;
}

function criarListagem({ getFiltros, aoCarregar }) {
    $("#datatable-list-status").html(htmlTabela());
    // Sem a permissão Excluir (1004.04) não há seleção na grid; o botão do cabeçalho mostra o aviso
    const selecionavel = $(".tela").data("pode-excluir") !== 0;

    return $("#datatable-status-lista").DataTable({
        responsive: true,
        autoWidth: false,
        processing: true,
        serverSide: true,
        searching: false,
        pageLength: 25,
        lengthMenu: [[10, 25, 50, 100], [10, 25, 50, 100]],
        order: [[4, "asc"]],
        language: IDIOMA_DATATABLE,
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: [
            { targets: 0, orderable: false, checkboxes: { selectRow: true }, visible: selecionavel, responsivePriority: 3 },
            { targets: 1, responsivePriority: 4, className: "text-nowrap" },
            { targets: 2, responsivePriority: 1 },
            { targets: 3, orderable: false, responsivePriority: 6 },
            { targets: 4, responsivePriority: 7, className: "text-nowrap" },
            { targets: 5, responsivePriority: 5 },
            { targets: 6, orderable: false, responsivePriority: 2, className: "text-right text-nowrap" },
        ],
        select: { style: "multi", selector: "td:first-child" },
        ajax: (data, callback) => {
            const ordem = data.order && data.order[0] ? data.order[0] : { column: 4, dir: "asc" };
            const params = {
                offset: data.start,
                limit: data.length,
                ordem: JSON.stringify([{ campo: ORDENACAO[ordem.column] || "ordem", ordem: ordem.dir }]),
                ...getFiltros(),
            };

            api_get("/status/", params)
                .then((response) => {
                    const lista = response && Array.isArray(response.data) ? response.data : [];
                    const total = response && response.total ? parseInt(response.total, 10) : 0;
                    callback({
                        draw: data.draw,
                        recordsTotal: total,
                        recordsFiltered: total,
                        data: lista.map((s) => [
                            s.codigo,
                            escapar(s.codigo),
                            seloStatus(s),
                            colunaUsos(s),
                            `<span class="grid-numero">${s.ordem === null || s.ordem === undefined ? "—" : escapar(s.ordem)}</span>`,
                            s.situacao === "True" ? '<span class="badge badge-success">Ativo</span>' : '<span class="badge badge-secondary">Inativo</span>',
                            colunaAcoes(s),
                        ]),
                    });
                    if (aoCarregar) aoCarregar(total);
                })
                .catch(() => {
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    toastr["error"]("Não foi possível carregar os status. Tente novamente.");
                });
        },
    });
}

export { criarListagem, USOS, ORDENACAO };

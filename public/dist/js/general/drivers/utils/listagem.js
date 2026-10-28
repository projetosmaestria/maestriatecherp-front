import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { linkPermitido } from "../../../helpers/permissao.js";

// Índice da coluna na tabela -> campo de ordenação da API
const ORDENACAO = { 1: "codigo", 2: "nome", 3: "categoria", 4: "validade" };

function escapar(texto) {
    return String(texto ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

const dataBr = (d) => (/^\d{4}-\d{2}-\d{2}/.test(d || "") ? d.slice(0, 10).split("-").reverse().join("/") : "");

// Validade da CNH com selo: vencida, vence em até 30 dias ou válida
function situacaoCnh(validade) {
    if (!dataBr(validade)) return { texto: "Sem validade", cor: "secondary" };
    const hoje = new Date().toISOString().slice(0, 10);
    const em30 = new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10);
    if (validade < hoje) return { texto: "Vencida", cor: "danger" };
    if (validade <= em30) return { texto: "Vence em breve", cor: "warning" };
    return { texto: "Válida", cor: "success" };
}

function colunaValidade(m) {
    const s = situacaoCnh(m.validade);
    return `<span class="grid-numero">${dataBr(m.validade) || "—"}</span> <span class="badge badge-${s.cor}">${s.texto}</span>`;
}

function colunaAcoes(m) {
    const base = window.base_url || "";
    // Sem a permissão Alterar (1000.03) o clique mostra o aviso em vez de abrir a edição
    const editar = `<a ${linkPermitido(`${base}/general/drivers/edit/${m.codigo}`, "alterar")} class="btn btn-sm btn-light border" title="Editar"><i class="fas fa-pen"></i></a>`;
    return `
        <div class="btn-group">
            <a href="${base}/general/drivers/view/${m.codigo}" class="btn btn-sm btn-light border">Ver</a>
            ${editar}
        </div>`;
}

function htmlTabela() {
    return `
        <table id="datatable-motoristas-lista" class="table grid-padrao">
            <thead>
                <tr>
                    <th></th>
                    <th>Cód.</th>
                    <th>Motorista</th>
                    <th>CNH</th>
                    <th>Validade</th>
                    <th>Veículos</th>
                    <th></th>
                </tr>
            </thead>
            <tbody></tbody>
        </table>`;
}

function criarListagem({ getFiltros, aoCarregar }) {
    $("#datatable-list-drivers").html(htmlTabela());
    const selecionavel = $(".tela").data("pode-excluir") !== 0;

    return $("#datatable-motoristas-lista").DataTable({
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
            { targets: 1, responsivePriority: 5, className: "text-nowrap" },
            { targets: 2, responsivePriority: 1 },
            { targets: 3, responsivePriority: 6 },
            { targets: 4, responsivePriority: 4, className: "text-nowrap" },
            { targets: 5, orderable: false, responsivePriority: 7 },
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

            api_get("/motorista/", params)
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
                                `<div class="grid-titulo">${escapar(m.nome)}</div>${m.cpf ? `<div class="grid-subtitulo">CPF <span class="grid-numero">${escapar(m.cpf)}</span></div>` : ""}`,
                                `<span class="grid-numero">${escapar(m.cnh)}</span>${m.categoria ? `<div class="grid-subtitulo">Categoria ${escapar(m.categoria)}</div>` : ""}`,
                                colunaValidade(m),
                                veiculos ? `<span class="grid-numero">${veiculos}</span>` : '<span class="grid-subtitulo">Nenhum</span>',
                                colunaAcoes(m),
                            ];
                        }),
                    });
                    if (aoCarregar) aoCarregar(total);
                })
                .catch(() => {
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    toastr["error"]("Não foi possível carregar os motoristas. Tente novamente.");
                });
        },
    });
}

export { criarListagem, ORDENACAO, situacaoCnh };

import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { linkPermitido } from "../../../helpers/permissao.js";

// Índice da coluna na tabela -> campo de ordenação da API
const ORDENACAO = { 1: "codigo", 2: "nome", 4: "juros", 5: "ativo" };

const ESPECIES = { cobranca: "Cobrança", dinheiro: "Dinheiro", cheque: "Cheque", cartao: "Cartão" };

function escapar(texto) {
    return String(texto ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

const percentual = (valor) => `${(Number(valor) || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 4 })}%`;

function badgesEspecie(r) {
    const marcadas = Object.entries(ESPECIES).filter(([campo]) => r[campo] === "S");
    if (!marcadas.length) return '<span class="text-muted">—</span>';
    return marcadas.map(([, nome]) => `<span class="badge badge-light border mr-1">${nome}</span>`).join("");
}

function jurosMulta(r) {
    const juros = Number(r.juros) || 0;
    const multa = Number(r.multa) || 0;
    if (!juros && !multa) return '<span class="text-muted">—</span>';
    return `<span class="grid-numero">${percentual(juros)} ao dia</span><div class="grid-subtitulo">Multa ${percentual(multa)}</div>`;
}

function colunaAcoes(r) {
    const base = window.base_url || "";
    // Sem a permissão Alterar (101.03) o clique mostra o aviso em vez de abrir a tela
    const editar = `<a ${linkPermitido(`${base}/financial/receipt_type/edit/${r.codigo}`, "alterar")} class="btn btn-sm btn-light border" title="Editar"><i class="fas fa-pen"></i></a>`;
    return `
        <div class="btn-group">
            <a href="${base}/financial/receipt_type/view/${r.codigo}" class="btn btn-sm btn-light border">Ver</a>
            ${editar}
        </div>`;
}

function htmlTabela() {
    return `
        <table id="datatable-tipos-recebimento-lista" class="table grid-padrao">
            <thead>
                <tr>
                    <th></th>
                    <th>Cód.</th>
                    <th>Tipo</th>
                    <th>Espécie</th>
                    <th>Juros/multa</th>
                    <th>Situação</th>
                    <th></th>
                </tr>
            </thead>
            <tbody></tbody>
        </table>`;
}

function criarListagem({ getFiltros, aoCarregar }) {
    $("#grid-lista").html(htmlTabela());

    // Caixa de seleção sempre visível (padrão de telas); sem a permissão Excluir o botão Remover mostra o aviso
    return $("#datatable-tipos-recebimento-lista").DataTable({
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
            { targets: 0, orderable: false, checkboxes: { selectRow: true }, responsivePriority: 3 },
            { targets: 1, responsivePriority: 4 },
            { targets: 2, responsivePriority: 1 },
            { targets: 3, orderable: false, responsivePriority: 6 },
            { targets: 4, responsivePriority: 7 },
            { targets: 5, responsivePriority: 5 },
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

            api_get("/tipo_recebimento/", params)
                .then((response) => {
                    const lista = response && Array.isArray(response.data) ? response.data : [];
                    const total = response && response.total ? parseInt(response.total, 10) : 0;
                    callback({
                        draw: data.draw,
                        recordsTotal: total,
                        recordsFiltered: total,
                        data: lista.map((r) => {
                            const filial = `Filial ${escapar(r.filial)}${r.nome_filial ? " - " + escapar(r.nome_filial) : ""}`;
                            const conta = Number(r.conta) ? ` · Conta ${escapar(r.conta)}${r.nome_conta ? " - " + escapar(String(r.nome_conta).trim()) : ""}` : "";
                            return [
                                r.codigo,
                                `<span class="grid-numero">${escapar(r.codigo)}</span>`,
                                `<div class="grid-titulo">${escapar(r.nome)}</div><div class="grid-subtitulo">${filial}${conta}</div>`,
                                badgesEspecie(r),
                                jurosMulta(r),
                                r.ativo === "N" ? '<span class="badge badge-secondary">Inativo</span>' : '<span class="badge badge-success">Ativo</span>',
                                colunaAcoes(r),
                            ];
                        }),
                    });
                    if (aoCarregar) aoCarregar(total);
                })
                .catch(() => {
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    toastr["error"]("Não foi possível carregar os tipos de pagamento/recebimento. Tente novamente.");
                });
        },
    });
}

export { criarListagem, ORDENACAO, ESPECIES, escapar };

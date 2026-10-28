import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { linkPermitido } from "../../../helpers/permissao.js";

// Índice da coluna na tabela -> campo de ordenação da API
const ORDENACAO = { 1: "codigo", 2: "nome", 3: "doc", 4: "cidade", 6: "ativo" };

function escapar(texto) {
    return String(texto ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

// Valores de preenchimento do desktop ("(  )     -    ", "(00)0000-0000") e nomes só com símbolos ficam vazios
function telefoneValido(t) {
    const d = String(t || "").replace(/\D/g, "");
    return d.length >= 10 && /[1-9]/.test(d.slice(2)) ? String(t).trim() : "";
}

function textoValido(t) {
    return /[\p{L}\p{N}]/u.test(String(t || "")) ? String(t).trim() : "";
}

function colunaAcoes(c) {
    const base = window.base_url || "";
    // Sem a permissão Alterar (001.03) o clique mostra o aviso em vez de abrir a tela
    const editar = `<a ${linkPermitido(`${base}/general/clients/edit/${c.codigo}`, "alterar")} class="btn btn-sm btn-light border" title="Editar"><i class="fas fa-pen"></i></a>`;
    return `
        <div class="btn-group">
            <a href="${base}/general/clients/view/${c.codigo}" class="btn btn-sm btn-light border">Ver</a>
            ${editar}
        </div>`;
}

function htmlTabela() {
    return `
        <table id="datatable-clientes-lista" class="table grid-padrao">
            <thead>
                <tr>
                    <th></th>
                    <th>Cód.</th>
                    <th>Cliente</th>
                    <th>CPF/CNPJ</th>
                    <th>Cidade/UF</th>
                    <th>Telefone</th>
                    <th>Situação</th>
                    <th></th>
                </tr>
            </thead>
            <tbody></tbody>
        </table>`;
}

function criarListagem({ getFiltros, aoCarregar }) {
    $("#datatable-list-clients").html(htmlTabela());
    const selecionavel = $(".tela").data("pode-excluir") !== 0;

    return $("#datatable-clientes-lista").DataTable({
        responsive: true,
        autoWidth: false,
        processing: true,
        serverSide: true,
        searching: false,
        pageLength: 25,
        lengthMenu: [[10, 25, 50, 100], [10, 25, 50, 100]],
        order: [[1, "desc"]],
        language: IDIOMA_DATATABLE,
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: [
            { targets: 0, orderable: false, checkboxes: { selectRow: true }, visible: selecionavel, responsivePriority: 3 },
            { targets: 1, responsivePriority: 4 },
            { targets: 2, responsivePriority: 1 },
            { targets: 3, responsivePriority: 5, className: "text-nowrap" },
            { targets: 4, responsivePriority: 6 },
            { targets: 5, orderable: false, responsivePriority: 7, className: "text-nowrap" },
            { targets: 6, responsivePriority: 8 },
            { targets: 7, orderable: false, responsivePriority: 2, className: "text-right text-nowrap" },
        ],
        select: { style: "multi", selector: "td:first-child" },
        ajax: (data, callback) => {
            const ordem = data.order && data.order[0] ? data.order[0] : { column: 1, dir: "desc" };
            const params = {
                offset: data.start,
                limit: data.length,
                ordem: JSON.stringify([{ campo: ORDENACAO[ordem.column] || "codigo", ordem: ordem.dir }]),
                ...getFiltros(),
            };

            api_get("/cliente/", params)
                .then((response) => {
                    const lista = response && Array.isArray(response.data) ? response.data : [];
                    const total = response && response.total ? parseInt(response.total, 10) : 0;
                    callback({
                        draw: data.draw,
                        recordsTotal: total,
                        recordsFiltered: total,
                        data: lista.map((c) => {
                            const fantasia = textoValido(c.apelido);
                            const titulo = fantasia || c.nome;
                            const subtitulo = [fantasia && fantasia !== c.nome ? c.nome : "", c.vendedor_nome ? `Vendedor: ${c.vendedor_nome}` : ""].filter(Boolean);
                            const telefone = telefoneValido(c.telefone) || telefoneValido(c.celular) || telefoneValido(c.telefone_res);
                            return [
                                c.codigo,
                                `<span class="grid-numero">${escapar(c.codigo)}</span>`,
                                `<div class="grid-titulo">${escapar(titulo)}</div>${subtitulo.length ? `<div class="grid-subtitulo">${escapar(subtitulo.join(" · "))}</div>` : ""}`,
                                `<span class="grid-numero">${escapar(c.doc)}</span><div class="grid-subtitulo">${c.tipo === "F" ? "Pessoa física" : "Pessoa jurídica"}</div>`,
                                escapar([c.cidade, c.estado].filter(Boolean).join(" - ")) || "—",
                                telefone ? `<span class="grid-numero">${escapar(telefone)}</span>` : "—",
                                c.ativo === "N" ? '<span class="badge badge-secondary">Inativo</span>' : '<span class="badge badge-success">Ativo</span>',
                                colunaAcoes(c),
                            ];
                        }),
                    });
                    if (aoCarregar) aoCarregar(total);
                })
                .catch(() => {
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    toastr["error"]("Não foi possível carregar os clientes. Tente novamente.");
                });
        },
    });
}

export { criarListagem, ORDENACAO, telefoneValido, textoValido, escapar };

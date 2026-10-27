import { api_get } from "../../../helpers/api/get.js";

const ATIVIDADES = {
    D: "Distribuidora",
    I: "Indústria",
    R: "Revendedora",
    P: "Prestadora de serviços",
    O: "O.N.G.",
    M: "Órgão púb. municipal",
    E: "Órgão púb. estadual",
    F: "Órgão púb. federal",
    U: "Outro",
};

// Índice da coluna na tabela -> campo de ordenação da API
const ORDENACAO = { 1: "codigo", 2: "nome_exibicao", 3: "cnpj", 4: "cidade", 5: "telefone", 6: "ativ_empr", 7: "ativo" };

function escapar(texto) {
    return String(texto ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

function telefoneValido(telefone) {
    const d = String(telefone ?? "").replace(/\D/g, "");
    return d.length >= 10 && !/^0+$/.test(d.slice(2)) ? telefone : "";
}

function colunaFornecedor(f) {
    const fantasia = String(f.nome_fantasia ?? "").trim();
    const razao = String(f.razao_social ?? "").trim();
    const titulo = fantasia || razao;
    const sub = fantasia && razao && fantasia !== razao ? `<div class="grid-subtitulo">${escapar(razao)}</div>` : "";
    return `<div class="grid-titulo">${escapar(titulo)}</div>${sub}`;
}

function colunaAcoes(f) {
    const base = window.base_url || "";
    // Sem a permissão Alterar (002.03) a view marca data-pode-alterar="0"
    const podeAlterar = document.querySelector(".tela")?.dataset.podeAlterar !== "0";
    return `
        <div class="btn-group">
            <a href="${base}/general/providers/view/${f.codigo}" class="btn btn-sm btn-light border">Ver</a>
            ${podeAlterar ? `<a href="${base}/general/providers/edit/${f.codigo}" class="btn btn-sm btn-light border" title="Editar"><i class="fas fa-pen"></i></a>` : ""}
        </div>`;
}

function htmlTabela() {
    return `
        <table id="datatable-fornecedor" class="table grid-padrao">
            <thead>
                <tr>
                    <th></th>
                    <th>Cód.</th>
                    <th>Fornecedor</th>
                    <th>CNPJ / CPF</th>
                    <th>Cidade</th>
                    <th>Telefone</th>
                    <th>Atividade</th>
                    <th>Situação</th>
                    <th></th>
                </tr>
            </thead>
            <tbody></tbody>
        </table>`;
}

function criarListagem({ getFiltros, aoCarregar }) {
    $("#datatable-list-providers").html(htmlTabela());

    return $("#datatable-fornecedor").DataTable({
        responsive: true,
        autoWidth: false,
        processing: true,
        serverSide: true,
        searching: false,
        pageLength: 25,
        lengthMenu: [[10, 25, 50, 100], [10, 25, 50, 100]],
        language: {
            url: "//cdn.datatables.net/plug-ins/1.11.5/i18n/pt-BR.json",
            lengthMenu: "Mostrar _MENU_ registros por página",
            zeroRecords: "Nenhum fornecedor encontrado",
            info: "Mostrando de _START_ até _END_ de _TOTAL_ registros",
            infoEmpty: "Mostrando 0 até 0 de 0 registros",
            infoFiltered: "(filtrado de _MAX_ registros no total)",
            search: "Buscar:",
            paginate: {
                first: "Primeiro",
                previous: "Anterior",
                next: "Próximo",
                last: "Último",
            },
        },
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: [
            { targets: 0, orderable: false, checkboxes: { selectRow: true }, responsivePriority: 3 },
            { targets: 1, responsivePriority: 4, className: "text-nowrap" },
            { targets: 2, responsivePriority: 1 },
            { targets: 3, responsivePriority: 5 },
            { targets: 4, responsivePriority: 6 },
            { targets: 5, responsivePriority: 8 },
            { targets: 6, responsivePriority: 9 },
            { targets: 7, responsivePriority: 7 },
            { targets: 8, orderable: false, responsivePriority: 2, className: "text-right text-nowrap" },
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

            api_get("/fornecedor/", params)
                .then((response) => {
                    const lista = response && Array.isArray(response.data) ? response.data : [];
                    const total = response && response.total ? parseInt(response.total, 10) : 0;
                    callback({
                        draw: data.draw,
                        recordsTotal: total,
                        recordsFiltered: total,
                        data: lista.map((f) => [
                            f.codigo,
                            escapar(f.codigo),
                            colunaFornecedor(f),
                            `<span class="grid-numero">${escapar(f.cnpj)}</span>`,
                            escapar([f.cidade, f.estado].filter(Boolean).join(" - ")),
                            escapar(telefoneValido(f.telefone)),
                            escapar(ATIVIDADES[f.ativ_empr] || ""),
                            f.ativo === "S" ? '<span class="badge badge-success">Ativo</span>' : '<span class="badge badge-secondary">Inativo</span>',
                            colunaAcoes(f),
                        ]),
                    });
                    if (aoCarregar) aoCarregar(total);
                })
                .catch(() => {
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    toastr["error"]("Não foi possível carregar os fornecedores. Tente novamente.");
                });
        },
    });
}

export { criarListagem, ATIVIDADES, ORDENACAO };

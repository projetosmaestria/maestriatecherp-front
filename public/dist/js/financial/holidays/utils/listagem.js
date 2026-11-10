import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";

let avisouSemTabela = false;

function escapar(texto) {
    return String(texto ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

const dataBr = (iso) => (/^\d{4}-\d{2}-\d{2}/.test(iso || "") ? iso.slice(0, 10).split("-").reverse().join("/") : "");

/** "25/12/2026" ou "18/07/2026 a 31/07/2026", com a quantidade de dias abaixo. */
function periodo(f) {
    const texto = f.data_inicial === f.data_final ? dataBr(f.data_inicial) : `${dataBr(f.data_inicial)} a ${dataBr(f.data_final)}`;
    const dias = Number(f.dias) || 1;
    return `<div class="grid-numero">${texto}</div><div class="grid-subtitulo">${dias === 1 ? "1 dia" : `${dias.toLocaleString("pt-BR")} dias`}</div>`;
}

function feriado(f) {
    const empresa = `${f.filial} - ${f.empresa}${f.cidade ? ` / ${f.cidade}` : ""}`;
    const pedagogico = f.somente_desktop === "S"
        ? ` <span class="badge badge-light border" title="Feriado do Pedagógico: altere ou exclua pelo SAX desktop">Pedagógico${f.turma ? ` · ${escapar(f.turma)}` : ""}</span>`
        : "";
    return `<div class="grid-titulo">${escapar(f.descricao)}${pedagogico}</div><div class="grid-subtitulo">${escapar(empresa)}</div>`;
}

function colunaAcoes(f) {
    const base = window.base_url || "";
    // Feriado do Pedagógico: o botão continua visível e o clique explica que só o desktop altera
    const editar = f.somente_desktop === "S"
        ? `<a href="#" class="btn btn-sm btn-light border btn-so-desktop" title="Editar"><i class="fas fa-pen"></i></a>`
        : `<a ${linkPermitido(`${base}/financial/holidays/edit/${f.codigo}`, "alterar")} class="btn btn-sm btn-light border" title="Editar"><i class="fas fa-pen"></i></a>`;
    return `
        <div class="btn-group">
            <a href="${base}/financial/holidays/view/${f.codigo}" class="btn btn-sm btn-light border">Ver</a>
            ${editar}
        </div>`;
}

// Desenho das colunas próprias da tela (pelo tipo do catálogo de GET /grid_preferencia/feriados); as demais usam formatarValor()
const DESENHOS = {
    codigo: (f) => `<span class="grid-numero">${escapar(f.codigo)}</span>`,
    feriado: (f) => feriado(f),
    periodo: (f) => periodo(f),
    situacao: (f) => (f.ativo === "N" ? '<span class="badge badge-danger">Inativo</span>' : '<span class="badge badge-success">Ativo</span>'),
};
const PRIORIDADE = { descricao: 1, periodo: 2 };
const DIREITA = new Set(["moeda", "quantidade", "numero"]);

function desenharCelula(c, f) {
    if (DESENHOS[c.tipo]) return DESENHOS[c.tipo](f, c);
    return formatarValor(c, f[c.dado]);
}

function htmlTabela(colunas) {
    return `
        <table id="datatable-feriados-lista" class="table grid-padrao">
            <thead>
                <tr>
                    <th></th>
                    ${colunas.map((c) => `<th${DIREITA.has(c.tipo) ? ' class="text-right"' : ""}>${escapar(c.rotulo)}</th>`).join("")}
                    <th></th>
                </tr>
            </thead>
            <tbody></tbody>
        </table>`;
}

/**
 * Cria a grid com as colunas escolhidas (metadados de GET /grid_preferencia/feriados, na ordem).
 * Devolve { tabela, ordenacao } — ordenacao: índice da coluna -> campo de ordenação da API.
 */
function criarListagem({ getFiltros, aoCarregar, colunas }) {
    $("#datatable-list-holidays").html(htmlTabela(colunas));
    const selecionavel = $(".tela").data("pode-excluir") !== 0;
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    const ultima = colunas.length + 1;
    // Ordem inicial: período inicial mais recente primeiro
    const colunaInicial = Math.max(colunas.findIndex((c) => c.coluna === "periodo"), 0) + 1;

    const tabela = $("#datatable-feriados-lista").DataTable({
        responsive: true,
        autoWidth: false,
        processing: true,
        serverSide: true,
        searching: false,
        pageLength: 25,
        lengthMenu: [[10, 25, 50, 100], [10, 25, 50, 100]],
        order: [[colunaInicial, "desc"]],
        language: IDIOMA_DATATABLE,
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: [
            { targets: 0, orderable: false, checkboxes: { selectRow: true }, visible: selecionavel, responsivePriority: 3 },
            ...colunas.map((c, i) => ({
                targets: i + 1,
                orderable: !!c.ordem,
                responsivePriority: prioridadeColuna(PRIORIDADE, c, i),
                className: DIREITA.has(c.tipo) ? "text-right text-nowrap" : ["codigo", "data", "periodo"].includes(c.tipo) ? "text-nowrap" : "",
            })),
            { targets: ultima, orderable: false, responsivePriority: 2, className: "text-right text-nowrap" },
        ],
        select: { style: "multi", selector: "td:first-child" },
        ajax: (data, callback) => {
            const ordem = data.order && data.order[0] ? data.order[0] : { column: colunaInicial, dir: "desc" };
            const params = {
                offset: data.start,
                limit: data.length,
                ordem: JSON.stringify([{ campo: ordenacao[ordem.column] || "periodo", ordem: ordem.dir }]),
                colunas: colunas.map((c) => c.coluna).join(","),
                ...getFiltros(),
            };

            api_get("/feriado/", params)
                .then((response) => {
                    // 409: o banco da empresa não tem o banco/tabela do Pedagógico (desktop desatualizado)
                    if (response === "HTTP error: 409" && !avisouSemTabela) {
                        avisouSemTabela = true;
                        toastr["warning"]("O banco desta empresa não tem o cadastro de feriados (banco do Pedagógico). Atualize o banco pelo SAX desktop e tente de novo.",
                            "Feriados", { timeOut: 0, extendedTimeOut: 0 });
                    }
                    const lista = response && Array.isArray(response.data) ? response.data : [];
                    const total = response && response.total ? parseInt(response.total, 10) : 0;
                    callback({
                        draw: data.draw,
                        recordsTotal: total,
                        recordsFiltered: total,
                        data: lista.map((f) => [f.codigo, ...colunas.map((c) => desenharCelula(c, f)), colunaAcoes(f)]),
                    });
                    if (aoCarregar) aoCarregar(total);
                })
                .catch(() => {
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    toastr["error"]("Não foi possível carregar os feriados. Tente novamente.");
                });
        },
    });
    return { tabela, ordenacao };
}

export { criarListagem };

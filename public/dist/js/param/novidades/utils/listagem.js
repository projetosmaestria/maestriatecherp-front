import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";

/*
 * Grid da listagem de Parâmetros e Configurações > Novidades, com as colunas escolhidas pelo usuário
 * (catálogo em GET /grid_preferencia/novidades). Novidade da MaestriaTech: só "Ver" (não edita nem exclui).
 */

function escapar(texto) {
    return String(texto ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
}

const dataBr = (iso) => (iso ? String(iso).slice(0, 10).split("-").reverse().join("/") : "");
const SITUACOES = {
    V: '<span class="badge badge-success">No ar</span>',
    F: '<span class="badge badge-info">Agendada</span>',
    E: '<span class="badge badge-secondary">Encerrada</span>',
    I: '<span class="badge badge-light border">Inativa</span>',
};

let nomesModulos = {};
const nomeModulo = (r) => nomesModulos[r.modulo] || r.modulo_nome || `Módulo ${r.modulo}`;

function colunaAcoes(r) {
    const base = window.base_url || "";
    const editar = r.origem === "X"
        ? '<button type="button" class="btn btn-sm btn-light border" disabled title="Novidade da MaestriaTech: só consulta"><i class="fas fa-pen"></i></button>'
        : `<a href="${base}/param/novidades/edit/${r.codigo}" class="btn btn-sm btn-light border" title="Editar"><i class="fas fa-pen"></i></a>`;
    return `
        <div class="btn-group">
            <a href="${base}/param/novidades/view/${r.codigo}" class="btn btn-sm btn-light border">Ver</a>
            ${editar}
        </div>`;
}

// Desenho das colunas próprias da tela (pelo tipo do catálogo); as demais usam formatarValor()
const DESENHOS = {
    novidade: (r) => `<div class="grid-titulo">${escapar(r.titulo)}</div>${r.link_wiki ? '<div class="grid-subtitulo"><i class="fas fa-book-open mr-1"></i>com link da wiki</div>' : ""}`,
    modulo: (r) => escapar(nomeModulo(r)),
    periodo: (r) => `<span class="text-nowrap">${dataBr(r.data_inicio)} a ${dataBr(r.data_fim)}</span>`,
    origem: (r) => (r.origem === "X" ? '<span class="badge badge-primary">MaestriaTech</span>' : '<span class="badge badge-light border">Empresa</span>'),
    situacao: (r) => SITUACOES[r.situacao] || "",
};
const PRIORIDADE = { titulo: 1 };
const DIREITA = new Set(["numero"]);

function desenharCelula(c, r) {
    if (DESENHOS[c.tipo]) return DESENHOS[c.tipo](r, c);
    return formatarValor(c, r[c.dado]);
}

function htmlTabela(colunas) {
    return `
        <table id="datatable-novidades-lista" class="table grid-padrao">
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
 * Cria a grid com as colunas escolhidas (na ordem). Devolve { tabela, ordenacao, registros } — ordenacao: índice da
 * coluna -> campo de ordenação da API; registros: Map código -> linha (para saber a origem ao remover).
 */
function criarListagem({ getFiltros, aoCarregar, colunas, modulos = {} }) {
    nomesModulos = modulos;
    $("#grid-lista").html(htmlTabela(colunas));
    const ordenacao = {};
    const registros = new Map();
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    const ultima = colunas.length + 1;
    // Ordem inicial: as mais recentes primeiro (início do período)
    const colunaInicial = Math.max(colunas.findIndex((c) => c.coluna === "periodo"), 0) + 1;

    const tabela = $("#datatable-novidades-lista").DataTable({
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
            { targets: 0, orderable: false, checkboxes: { selectRow: true }, responsivePriority: 3 },
            ...colunas.map((c, i) => ({
                targets: i + 1,
                orderable: !!c.ordem,
                responsivePriority: prioridadeColuna(PRIORIDADE, c, i),
                className: DIREITA.has(c.tipo) ? "text-right text-nowrap" : ["data", "periodo"].includes(c.tipo) ? "text-nowrap" : "",
            })),
            { targets: ultima, orderable: false, responsivePriority: 2, className: "text-right text-nowrap" },
        ],
        select: { style: "multi", selector: "td:first-child" },
        ajax: (data, callback) => {
            const ordem = data.order && data.order[0] ? data.order[0] : { column: colunaInicial, dir: "desc" };
            const params = {
                offset: data.start,
                limit: data.length,
                ordem: JSON.stringify([{ campo: ordenacao[ordem.column] || "data_inicio", ordem: ordem.dir }]),
                colunas: colunas.map((c) => c.coluna).join(","),
                ...getFiltros(),
            };

            api_get("/novidade/", params)
                .then((response) => {
                    const lista = response && Array.isArray(response.data) ? response.data : [];
                    const total = response && response.total ? parseInt(response.total, 10) : 0;
                    lista.forEach((r) => registros.set(String(r.codigo), r));
                    callback({
                        draw: data.draw,
                        recordsTotal: total,
                        recordsFiltered: total,
                        data: lista.map((r) => [r.codigo, ...colunas.map((c) => desenharCelula(c, r)), colunaAcoes(r)]),
                    });
                    if (aoCarregar) aoCarregar(total);
                })
                .catch(() => {
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    toastr["error"]("Não foi possível carregar as novidades. Tente novamente.");
                });
        },
    });
    return { tabela, ordenacao, registros };
}

export { criarListagem, escapar };

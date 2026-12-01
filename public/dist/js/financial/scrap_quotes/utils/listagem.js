import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";

const AVISO_SEM_TABELA = "O banco desta empresa não tem o cadastro de cotações de sucata. Atualize o banco pelo SAX desktop e tente de novo.";

function escapar(texto) {
    return String(texto ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

const dataBr = (iso) => (/^\d{4}-\d{2}-\d{2}/.test(iso || "") ? String(iso).slice(0, 10).split("-").reverse().join("/") : "—");

function colunaAcoes(a) {
    const base = window.base_url || "";
    // Sem a permissão Alterar (717.03) o clique mostra o aviso em vez de abrir a edição
    const editar = `<a ${linkPermitido(`${base}/financial/scrap_quotes/edit/${a.codigo}`, "alterar")} class="btn btn-sm btn-light border" title="Editar"><i class="fas fa-pen"></i></a>`;
    return `
        <div class="btn-group">
            <a href="${base}/financial/scrap_quotes/view/${a.codigo}" class="btn btn-sm btn-light border">Ver</a>
            ${editar}
        </div>`;
}

function percentual(valor) {
    if (valor === null || valor === undefined || valor === "") return '<span class="grid-subtitulo">—</span>';
    const n = Number(valor);
    const classe = n > 0 ? "text-success" : n < 0 ? "text-danger" : "";
    const sinal = n > 0 ? "+" : "";
    return `<span class="grid-numero ${classe}">${sinal}${n.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%</span>`;
}

// Desenho das colunas próprias da tela (tipos do catálogo de GET /grid_preferencia/cotacoes_sucata); as demais usam formatarValor()
const DESENHOS = {
    codigo: (a) => `<span class="grid-numero">${escapar(a.codigo)}</span>`,
    cotacao_data: (a) => `<div class="grid-titulo">${dataBr(a.data)}</div>${a.vigente === "S" ? '<span class="badge badge-success" title="Cotação que vale hoje">Vigente hoje</span>' : ""}`,
    percentual: (a, c) => percentual(a[c.dado]),
};
const PRIORIDADE = { data: 1, valor: 2 };
const DIREITA = new Set(["moeda", "quantidade", "percentual"]);

function desenharCelula(c, a) {
    if (DESENHOS[c.tipo]) return DESENHOS[c.tipo](a, c);
    return formatarValor(c, a[c.dado]);
}

function htmlTabela(colunas) {
    return `
        <table id="datatable-cotacoes-lista" class="table grid-padrao">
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
 * Cria a grid com as colunas escolhidas (metadados de GET /grid_preferencia/cotacoes_sucata, na ordem).
 * Devolve { tabela, ordenacao } — ordenacao: índice da coluna -> campo de ordenação da API.
 */
function criarListagem({ getFiltros, aoCarregar, colunas }) {
    $("#datatable-list-scrap-quotes").html(htmlTabela(colunas));
    const selecionavel = $(".tela").data("pode-excluir") !== 0;
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    const ultima = colunas.length + 1;
    // Ordem inicial: da mais recente para a mais antiga, como o desktop
    const colunaInicial = Math.max(colunas.findIndex((c) => c.coluna === "data"), 0) + 1;

    const tabela = $("#datatable-cotacoes-lista").DataTable({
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
                className: DIREITA.has(c.tipo) ? "text-right text-nowrap" : ["codigo", "cotacao_data", "data"].includes(c.tipo) ? "text-nowrap" : "",
            })),
            { targets: ultima, orderable: false, responsivePriority: 2, className: "text-right text-nowrap" },
        ],
        select: { style: "multi", selector: "td:first-child" },
        ajax: (data, callback) => {
            const ordem = data.order && data.order[0] ? data.order[0] : { column: colunaInicial, dir: "desc" };
            const params = {
                offset: data.start,
                limit: data.length,
                ordem: JSON.stringify([{ campo: ordenacao[ordem.column] || "data", ordem: ordem.dir }]),
                colunas: colunas.map((c) => c.coluna).join(","),
                ...getFiltros(),
            };

            api_get("/cotacao_sucata/", params)
                .then((response) => {
                    // 409: o banco da empresa não tem a tabela cotacao_sucata (desktop desatualizado)
                    if (response === "HTTP error: 409") $("#aviso_sem_tabela").text(AVISO_SEM_TABELA).removeClass("d-none");
                    const lista = response && Array.isArray(response.data) ? response.data : [];
                    const total = response && response.total ? parseInt(response.total, 10) : 0;
                    callback({
                        draw: data.draw,
                        recordsTotal: total,
                        recordsFiltered: total,
                        data: lista.map((a) => [a.codigo, ...colunas.map((c) => desenharCelula(c, a)), colunaAcoes(a)]),
                    });
                    if (aoCarregar) aoCarregar(total);
                })
                .catch(() => {
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    toastr["error"]("Não foi possível carregar as cotações de sucata. Tente novamente.");
                });
        },
    });
    return { tabela, ordenacao };
}

export { criarListagem };

import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";
import { botaoMaisAcoes } from "../../../helpers/acoes_registro.js";
import { itensMenu } from "./acoes.js";

function escapar(texto) {
    return String(texto ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

function quantidade(qtd) {
    const n = Number(qtd) || 0;
    return n ? `<span class="grid-numero">${n.toLocaleString("pt-BR")}</span>` : '<span class="grid-subtitulo">Nenhum</span>';
}

const aliquota = (v) => (v === null || v === undefined || v === ""
    ? '<span class="grid-subtitulo">—</span>'
    : `<span class="grid-numero">${Number(v).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%</span>`);

const origem = (t) => (t === "M"
    ? '<span class="badge badge-info">Manual</span>'
    : '<span class="badge badge-light border">Script do Maestria ERP</span>');

function colunaAcoes(c) {
    const base = window.base_url || "";
    // Sem a permissão Alterar (473.03) o clique mostra o aviso em vez de abrir a edição
    const editar = `<a ${linkPermitido(`${base}/general/camex/edit/${c.codigo}`, "alterar")} class="btn btn-sm btn-light border" title="Editar"><i class="fas fa-pen"></i></a>`;
    return `
        <div class="btn-group">
            <a href="${base}/general/camex/view/${c.codigo}" class="btn btn-sm btn-light border">Ver</a>
            ${editar}
            ${botaoMaisAcoes(itensMenu(c))}
        </div>`;
}

// Desenho das colunas próprias da tela (pelo tipo do catálogo de GET /grid_preferencia/camex); as demais usam formatarValor()
const DESENHOS = {
    codigo: (c) => `<span class="grid-numero">${escapar(c.codigo)}</span>`,
    ncm: (c) => `<span class="grid-numero text-nowrap">${escapar(c.ncm)}</span>`,
    item: (c) => `<div class="grid-titulo">${escapar(c.descricao)}</div>${c.ncm_descricao ? `<div class="grid-subtitulo">NCM: ${escapar(c.ncm_descricao)}</div>` : ""}`,
    aliquota: (c) => aliquota(c.aliquota),
    origem: (c) => origem(c.tipo),
    contagem: (c, col) => quantidade(c[col.dado]),
};
// Colunas principais (1 a 3) são as últimas a ir para o "+"; as demais seguem a ordem escolhida (prioridadeColuna)
const PRIORIDADE = { descricao: 1 };
const DIREITA = new Set(["moeda", "quantidade", "aliquota", "contagem"]);

function desenharCelula(col, c) {
    if (DESENHOS[col.tipo]) return DESENHOS[col.tipo](c, col);
    return formatarValor(col, c[col.dado]);
}

function htmlTabela(colunas) {
    return `
        <table id="datatable-camex-lista" class="table grid-padrao">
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
 * Cria a grid com as colunas escolhidas (metadados de GET /grid_preferencia/camex, na ordem).
 * Devolve { tabela, ordenacao } — ordenacao: índice da coluna -> campo de ordenação da API.
 */
function criarListagem({ getFiltros, aoCarregar, colunas }) {
    $("#datatable-list-camex").html(htmlTabela(colunas));
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    const ultima = colunas.length + 1;
    // Ordem inicial: pelo NCM (ou pela descrição, se o usuário tirou a coluna do NCM)
    const inicial = colunas.findIndex((c) => c.coluna === "ncm");
    const colunaInicial = (inicial >= 0 ? inicial : Math.max(colunas.findIndex((c) => c.coluna === "descricao"), 0)) + 1;

    const tabela = $("#datatable-camex-lista").DataTable({
        responsive: true,
        autoWidth: false,
        processing: true,
        serverSide: true,
        searching: false,
        pageLength: 25,
        lengthMenu: [[10, 25, 50, 100], [10, 25, 50, 100]],
        order: [[colunaInicial, "asc"]],
        language: IDIOMA_DATATABLE,
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: [
            { targets: 0, orderable: false, checkboxes: { selectRow: true }, responsivePriority: 3 },
            ...colunas.map((c, i) => ({
                targets: i + 1,
                orderable: !!c.ordem,
                responsivePriority: prioridadeColuna(PRIORIDADE, c, i),
                className: DIREITA.has(c.tipo) ? "text-right text-nowrap" : ["codigo", "ncm", "numero", "origem"].includes(c.tipo) ? "text-nowrap" : "",
            })),
            { targets: ultima, orderable: false, responsivePriority: 2, className: "text-right text-nowrap" },
        ],
        select: { style: "multi", selector: "td:first-child" },
        ajax: (data, callback) => {
            const ordem = data.order && data.order[0] ? data.order[0] : { column: colunaInicial, dir: "asc" };
            const params = {
                offset: data.start,
                limit: data.length,
                ordem: JSON.stringify([{ campo: ordenacao[ordem.column] || "ncm", ordem: ordem.dir }]),
                colunas: colunas.map((c) => c.coluna).join(","),
                ...getFiltros(),
            };

            api_get("/camex/", params)
                .then((response) => {
                    const lista = response && Array.isArray(response.data) ? response.data : [];
                    const total = response && response.total ? parseInt(response.total, 10) : 0;
                    callback({
                        draw: data.draw,
                        recordsTotal: total,
                        recordsFiltered: total,
                        data: lista.map((c) => [c.codigo, ...colunas.map((col) => desenharCelula(col, c)), colunaAcoes(c)]),
                    });
                    if (aoCarregar) aoCarregar(total);
                })
                .catch(() => {
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    toastr["error"]("Não foi possível carregar a tabela Camex. Tente novamente.");
                });
        },
    });
    return { tabela, ordenacao };
}

export { criarListagem };

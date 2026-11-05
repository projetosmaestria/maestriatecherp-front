import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";

/*
 * Grid da listagem de Centros de custo, com as colunas escolhidas pelo usuário (GET /grid_preferencia/centros_custo).
 * O utils/datatable.js continua sendo o modal de busca usado por outras telas e não deve ser alterado por esta tela.
 */

function escapar(texto) {
    return String(texto ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

function colunaAcoes(r) {
    const base = window.base_url || "";
    // Sem a permissão Alterar (146.03) o clique mostra o aviso em vez de abrir a tela
    return `
        <div class="btn-group">
            <a href="${base}/financial/costs_center/view/${r.codigo}" class="btn btn-sm btn-light border">Ver</a>
            <a ${linkPermitido(`${base}/financial/costs_center/edit/${r.codigo}`, "alterar")} class="btn btn-sm btn-light border" title="Editar"><i class="fas fa-pen"></i></a>
        </div>`;
}

// Desenho das colunas próprias da tela (pelo tipo do catálogo); as demais usam formatarValor()
const DESENHOS = {
    centro: (r) => `<div class="grid-titulo">${escapar(r.nome)}</div>`,
    situacao: (r) => (r.ativo === "N" ? '<span class="badge badge-secondary">Inativo</span>' : '<span class="badge badge-success">Ativo</span>'),
};
// Colunas principais são as últimas a ir para o "+"; as demais seguem a ordem escolhida (prioridadeColuna)
const PRIORIDADE = { centro: 1, codigo: 4, qtd_lancamentos: 5, ativo: 6 };
const DIREITA = new Set(["moeda", "quantidade", "numero"]);

function desenharCelula(c, r) {
    if (c.coluna === "codigo") return `<span class="grid-numero">${escapar(r.codigo)}</span>`;
    if (DESENHOS[c.tipo]) return DESENHOS[c.tipo](r);
    const valor = r[c.dado];
    // Datas "0000-00-00" gravadas pelo desktop ficam em branco
    if (c.tipo === "data" && (!valor || String(valor).startsWith("0000"))) return '<span class="grid-subtitulo">—</span>';
    if (c.coluna === "qtd_lancamentos") return `<span class="grid-numero">${(Number(valor) || 0).toLocaleString("pt-BR")}</span>`;
    return formatarValor(c, valor);
}

function htmlTabela(colunas) {
    return `
        <table id="datatable-centros-custo-lista" class="table grid-padrao">
            <thead>
                <tr>
                    <th></th>
                    ${colunas.map((c) => `<th${DIREITA.has(c.tipo) && c.coluna !== "codigo" ? ' class="text-right"' : ""}>${escapar(c.rotulo)}</th>`).join("")}
                    <th></th>
                </tr>
            </thead>
            <tbody></tbody>
        </table>`;
}

/**
 * Cria a grid com as colunas escolhidas (metadados de GET /grid_preferencia/centros_custo, na ordem).
 * Devolve { tabela, ordenacao } — ordenacao: índice da coluna -> campo de ordenação da API.
 */
function criarListagem({ getFiltros, aoCarregar, colunas }) {
    $("#grid-lista").html(htmlTabela(colunas));
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    const ultima = colunas.length + 1;
    const inicial = colunas.findIndex((c) => c.coluna === "centro") + 1 || 1;

    // Caixa de seleção sempre visível (padrão de telas); sem a permissão Excluir o botão Remover mostra o aviso
    const tabela = $("#datatable-centros-custo-lista").DataTable({
        responsive: true,
        autoWidth: false,
        processing: true,
        serverSide: true,
        searching: false,
        pageLength: 25,
        lengthMenu: [[10, 25, 50, 100], [10, 25, 50, 100]],
        order: [[inicial, "asc"]],
        language: IDIOMA_DATATABLE,
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: [
            { targets: 0, orderable: false, checkboxes: { selectRow: true }, responsivePriority: 3 },
            ...colunas.map((c, i) => ({
                targets: i + 1,
                orderable: !!c.ordem,
                responsivePriority: prioridadeColuna(PRIORIDADE, c, i),
                className: DIREITA.has(c.tipo) && c.coluna !== "codigo" ? "text-right text-nowrap" : c.tipo === "data" ? "text-nowrap" : "",
            })),
            { targets: ultima, orderable: false, responsivePriority: 2, className: "text-right text-nowrap" },
        ],
        select: { style: "multi", selector: "td:first-child" },
        ajax: (data, callback) => {
            const ordem = data.order && data.order[0] ? data.order[0] : { column: inicial, dir: "asc" };
            const params = {
                offset: data.start,
                limit: data.length,
                ordem: JSON.stringify([{ campo: ordenacao[ordem.column] || "nome", ordem: ordem.dir }]),
                colunas: colunas.map((c) => c.coluna).join(","),
            };
            Object.entries(getFiltros()).forEach(([k, v]) => { if (v !== "") params[k] = v; });

            api_get("/centro_custo/", params)
                .then((response) => {
                    const lista = response && Array.isArray(response.data) ? response.data : [];
                    const total = response && response.total ? parseInt(response.total, 10) : 0;
                    callback({
                        draw: data.draw,
                        recordsTotal: total,
                        recordsFiltered: total,
                        data: lista.map((r) => [r.codigo, ...colunas.map((c) => desenharCelula(c, r)), colunaAcoes(r)]),
                    });
                })
                .catch(() => {
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    toastr["error"]("Não foi possível carregar os centros de custo. Tente novamente.");
                });
        },
    });
    // Resumo pelo desenho da grid: o DataTables descarta respostas antigas quando os filtros mudam rápido
    if (aoCarregar) tabela.on("draw", () => aoCarregar(tabela.page.info().recordsDisplay));
    return { tabela, ordenacao };
}

export { criarListagem, escapar };

import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";
import { botaoMaisAcoes } from "../../../helpers/acoes_registro.js";
import { itensMenu } from "./acoes.js";

const AVISO_SEM_TABELA = "O banco desta empresa não tem a composição de outras despesas. Atualize o banco pelo SAX desktop e tente de novo.";
let avisouSemTabela = false;

function escapar(texto) {
    return String(texto ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

function quantidade(qtd) {
    const n = Number(qtd) || 0;
    return n ? `<span class="grid-numero">${n.toLocaleString("pt-BR")}</span>` : '<span class="grid-subtitulo">Nenhum</span>';
}

const TIPOS = {
    A: '<span class="badge badge-info">Aduaneira</span>',
    I: '<span class="badge badge-warning">IOF</span>',
    O: '<span class="badge badge-light border">Outra</span>',
};

function colunaAcoes(a) {
    const base = window.base_url || "";
    // Sem a permissão Alterar (353.03) o clique mostra o aviso em vez de abrir a edição
    const editar = `<a ${linkPermitido(`${base}/general/other_expenses/edit/${a.codigo}`, "alterar")} class="btn btn-sm btn-light border" title="Editar"><i class="fas fa-pen"></i></a>`;
    return `
        <div class="btn-group">
            <a href="${base}/general/other_expenses/view/${a.codigo}" class="btn btn-sm btn-light border">Ver</a>
            ${editar}
            ${botaoMaisAcoes(itensMenu(a))}
        </div>`;
}

// Desenho das colunas próprias da tela (pelo tipo do catálogo de GET /grid_preferencia/composicao_despesas)
const DESENHOS = {
    codigo: (a) => `<span class="grid-numero">${escapar(a.codigo)}</span>`,
    despesa: (a) => `<div class="grid-titulo">${escapar(a.descricao)}</div>`,
    tipo_despesa: (a) => TIPOS[a.tipo] || TIPOS.O,
    situacao: (a) => (a.situacao === "I" ? '<span class="badge badge-secondary">Inativa</span>' : '<span class="badge badge-success">Ativa</span>'),
    contagem: (a, c) => quantidade(a[c.dado]),
};
// Colunas principais (1 a 3) são as últimas a ir para o "+"; as demais seguem a ordem escolhida (prioridadeColuna)
const PRIORIDADE = { descricao: 1, tipo: 2 };
const DIREITA = new Set(["moeda", "quantidade", "contagem"]);

function desenharCelula(c, a) {
    if (DESENHOS[c.tipo]) return DESENHOS[c.tipo](a, c);
    return formatarValor(c, a[c.dado]);
}

function htmlTabela(colunas) {
    return `
        <table id="datatable-outras-despesas-lista" class="table grid-padrao">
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
 * Cria a grid com as colunas escolhidas (metadados de GET /grid_preferencia/composicao_despesas, na ordem).
 * Devolve { tabela, ordenacao } — ordenacao: índice da coluna -> campo de ordenação da API.
 */
function criarListagem({ getFiltros, aoCarregar, colunas }) {
    $("#datatable-list-other-expenses").html(htmlTabela(colunas));
    const selecionavel = $(".tela").data("pode-excluir") !== 0;
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    const ultima = colunas.length + 1;
    // Ordem inicial: pela descrição, como o desktop
    const colunaInicial = Math.max(colunas.findIndex((c) => c.coluna === "descricao"), 0) + 1;

    const tabela = $("#datatable-outras-despesas-lista").DataTable({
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
            { targets: 0, orderable: false, checkboxes: { selectRow: true }, visible: selecionavel, responsivePriority: 3 },
            ...colunas.map((c, i) => ({
                targets: i + 1,
                orderable: !!c.ordem,
                responsivePriority: prioridadeColuna(PRIORIDADE, c, i),
                className: DIREITA.has(c.tipo) ? "text-right text-nowrap" : ["codigo", "data", "tipo_despesa", "situacao"].includes(c.tipo) ? "text-nowrap" : "",
            })),
            { targets: ultima, orderable: false, responsivePriority: 2, className: "text-right text-nowrap" },
        ],
        select: { style: "multi", selector: "td:first-child" },
        ajax: (data, callback) => {
            const ordem = data.order && data.order[0] ? data.order[0] : { column: colunaInicial, dir: "asc" };
            const params = {
                offset: data.start,
                limit: data.length,
                ordem: JSON.stringify([{ campo: ordenacao[ordem.column] || "descricao", ordem: ordem.dir }]),
                colunas: colunas.map((c) => c.coluna).join(","),
                ...getFiltros(),
            };

            api_get("/composicao_despesa/", params)
                .then((response) => {
                    // 409: o banco da empresa não tem a tabela (desktop desatualizado)
                    if (response === "HTTP error: 409" && !avisouSemTabela) {
                        avisouSemTabela = true;
                        toastr["warning"](AVISO_SEM_TABELA, "Composição de outras despesas", { timeOut: 0, extendedTimeOut: 0 });
                    }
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
                    toastr["error"]("Não foi possível carregar as despesas. Tente novamente.");
                });
        },
    });
    return { tabela, ordenacao };
}

export { criarListagem };

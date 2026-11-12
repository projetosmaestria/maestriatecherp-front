import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";

const AVISO_SEM_TABELA = "O banco desta empresa não tem o cadastro de índices financeiros. Atualize o banco pelo SAX desktop e tente de novo.";
let avisouSemTabela = false;

function escapar(texto) {
    return String(texto ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

const vazio = '<span class="grid-subtitulo">—</span>';

function quantidade(qtd) {
    const n = Number(qtd) || 0;
    return n ? `<span class="grid-numero">${n.toLocaleString("pt-BR")}</span>` : '<span class="grid-subtitulo">Nenhum</span>';
}

function percentual(valor) {
    if (valor === null || valor === undefined || valor === "") return vazio;
    const n = Number(valor);
    const texto = `${n.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%`;
    return `<span class="grid-numero${n < 0 ? " text-danger" : ""}">${texto}</span>`;
}

const mes = (iso) => (/^\d{4}-\d{2}/.test(iso || "") ? `<span class="grid-numero">${iso.slice(5, 7)}/${iso.slice(0, 4)}</span>` : vazio);

function colunaAcoes(a) {
    const base = window.base_url || "";
    // Sem a permissão Alterar (066.03) o clique mostra o aviso em vez de abrir a edição
    const editar = `<a ${linkPermitido(`${base}/financial/financial_indexes/edit/${a.codigo}`, "alterar")} class="btn btn-sm btn-light border" title="Editar"><i class="fas fa-pen"></i></a>`;
    return `
        <div class="btn-group">
            <a href="${base}/financial/financial_indexes/view/${a.codigo}" class="btn btn-sm btn-light border">Ver</a>
            ${editar}
        </div>`;
}

// Desenho das colunas próprias da tela (pelo tipo do catálogo de GET /grid_preferencia/indices_financeiros); as demais usam formatarValor()
const DESENHOS = {
    codigo: (a) => `<span class="grid-numero">${escapar(a.codigo)}</span>`,
    indice: (a) => `<div class="grid-titulo">${escapar(a.descricao)}${a.ativo === "N" ? ' <span class="badge badge-secondary ml-1">Inativo</span>' : ""}</div>`,
    mes: (a, c) => mes(a[c.dado]),
    percentual: (a, c) => percentual(a[c.dado]),
    contagem: (a, c) => quantidade(a[c.dado]),
};
// Colunas principais (1 a 3) são as últimas a ir para o "+"; as demais seguem a ordem escolhida (prioridadeColuna)
const PRIORIDADE = { descricao: 1, valor_ultimo_mes: 2, ultimo_mes: 3 };
const DIREITA = new Set(["moeda", "quantidade", "contagem", "percentual"]);

function desenharCelula(c, a) {
    if (DESENHOS[c.tipo]) return DESENHOS[c.tipo](a, c);
    return formatarValor(c, a[c.dado]);
}

function htmlTabela(colunas) {
    return `
        <table id="datatable-indices-lista" class="table grid-padrao">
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
 * Cria a grid com as colunas escolhidas (metadados de GET /grid_preferencia/indices_financeiros, na ordem).
 * Devolve { tabela, ordenacao } — ordenacao: índice da coluna -> campo de ordenação da API.
 * aoCarregar(total, resposta): a resposta traz parametro_atualizar_titulos (S/N).
 */
function criarListagem({ getFiltros, aoCarregar, colunas }) {
    $("#datatable-list-indices").html(htmlTabela(colunas));
    const selecionavel = $(".tela").data("pode-excluir") !== 0;
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    const ultima = colunas.length + 1;
    // Ordem inicial: pela descrição
    const colunaInicial = Math.max(colunas.findIndex((c) => c.coluna === "descricao"), 0) + 1;

    const tabela = $("#datatable-indices-lista").DataTable({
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
                className: DIREITA.has(c.tipo) ? "text-right text-nowrap" : ["codigo", "data", "mes"].includes(c.tipo) ? "text-nowrap" : "",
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

            api_get("/indice_financeiro/", params)
                .then((response) => {
                    // 409: o banco da empresa não tem as tabelas do índice (desktop desatualizado)
                    if (response === "HTTP error: 409" && !avisouSemTabela) {
                        avisouSemTabela = true;
                        toastr["warning"](AVISO_SEM_TABELA, "Índices financeiros", { timeOut: 0, extendedTimeOut: 0 });
                    }
                    const lista = response && Array.isArray(response.data) ? response.data : [];
                    const total = response && response.total ? parseInt(response.total, 10) : 0;
                    callback({
                        draw: data.draw,
                        recordsTotal: total,
                        recordsFiltered: total,
                        data: lista.map((a) => [a.codigo, ...colunas.map((c) => desenharCelula(c, a)), colunaAcoes(a)]),
                    });
                    if (aoCarregar) aoCarregar(total, response);
                })
                .catch(() => {
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    toastr["error"]("Não foi possível carregar os índices financeiros. Tente novamente.");
                });
        },
    });
    return { tabela, ordenacao };
}

export { criarListagem };

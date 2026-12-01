import { api_get } from "../../../helpers/api/get.js";
import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";
import { escapar } from "../../../helpers/acoes_registro.js";

/*
 * Grid da impressão de faturamentos em lote, com as colunas escolhidas pelo usuário
 * (GET /grid_preferencia/faturamentos_impressao_lote). Pelo número, como o desktop. A seleção vale entre as páginas.
 */

export const registros = new Map();

const DESENHOS = {
    regra: (r) => `<div class="grid-titulo">${escapar(r.texto_cliente)}</div>${r.nome_secundario ? `<div class="grid-subtitulo">${escapar(r.nome_secundario)}</div>` : ""}`,
};
const VALORES = {
    numero: (r) => `<span class="grid-numero">${escapar(String(r.numero).padStart(9, "0"))}</span>`,
    impresso: (r) => (r.impresso ? '<span class="impresso-sim"><i class="fas fa-check mr-1"></i>Sim</span>' : '<span class="text-muted">Não</span>'),
    web: (r) => (r.imprime
        ? '<span class="impressao-web sim"><i class="fas fa-file-pdf mr-1"></i>DANFE</span>'
        : `<span class="impressao-web nao" title="${escapar(r.motivo)}"><i class="fas fa-desktop mr-1"></i>SAX desktop</span><div class="grid-subtitulo">${escapar(r.motivo)}</div>`),
};
const PRIORIDADE = { numero: 1, web: 2, cliente: 3, total: 4, emissao: 5, impresso: 6, serie: 7 };
const DIREITA = new Set(["numero", "moeda"]);

function desenharCelula(c, r) {
    if (VALORES[c.coluna]) return VALORES[c.coluna](r);
    if (DESENHOS[c.tipo]) return DESENHOS[c.tipo](r, c);
    return formatarValor(c, c.dado ? r[c.dado] : r[`col_${c.coluna}`]);
}

function htmlTabela(colunas) {
    return `
        <table id="datatable-impressao-fatur" class="table grid-padrao">
            <thead><tr><th></th>${colunas.map((c) => `<th${DIREITA.has(c.tipo) ? ' class="text-right"' : ""}>${escapar(c.rotulo)}</th>`).join("")}</tr></thead>
            <tbody></tbody>
        </table>`;
}

/**
 * Cria a grid. Devolve { tabela, ordenacao }. aoCarregar recebe a resposta da API ({ total, total_geral }); aoErro, a
 * mensagem da API (ex.: ordem de faturamento não encontrada).
 */
export function criarListagem({ getFiltros, aoCarregar, aoErro, colunas }) {
    $("#grid-lista").html(htmlTabela(colunas));
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    let ultimoPedido = 0; // só a resposta da última consulta atualiza o resumo
    const tabela = $("#datatable-impressao-fatur").DataTable({
        responsive: true, autoWidth: false, processing: true, serverSide: true, searching: false, pageLength: 50,
        lengthMenu: [[25, 50, 100], [25, 50, 100]], order: [], language: IDIOMA_DATATABLE,
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: [
            { targets: 0, orderable: false, checkboxes: { selectRow: true, selectAllPages: false }, responsivePriority: 1 },
            ...colunas.map((c, i) => ({
                targets: i + 1, orderable: !!c.ordem, responsivePriority: prioridadeColuna(PRIORIDADE, c, i),
                className: DIREITA.has(c.tipo) ? "text-right text-nowrap" : c.tipo === "data" ? "text-nowrap" : "",
            })),
        ],
        select: { style: "multi", selector: "td:first-child" },
        ajax: (data, callback) => {
            const ordem = data.order && data.order[0];
            const params = { offset: data.start, limit: data.length };
            if (ordem && ordenacao[ordem.column]) params.ordem = JSON.stringify([{ campo: ordenacao[ordem.column], ordem: ordem.dir }]);
            Object.entries(getFiltros()).forEach(([k, v]) => { if (v !== undefined) params[k] = v; });
            const pedido = ++ultimoPedido;
            api_get("/impressao_faturamento/", params)
                .then((response) => {
                    if (typeof response === "string") throw new Error(response);
                    const itens = response && Array.isArray(response.data) ? response.data : [];
                    const total = response && response.total ? parseInt(response.total, 10) : 0;
                    itens.forEach((r) => registros.set(String(r.codigo), r));
                    callback({ draw: data.draw, recordsTotal: total, recordsFiltered: total, data: itens.map((r) => [r.codigo, ...colunas.map((c) => desenharCelula(c, r))]) });
                    if (aoCarregar && pedido === ultimoPedido) aoCarregar(response || {});
                })
                .catch((erro) => {
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    if (pedido !== ultimoPedido) return;
                    const status = erro && erro.message ? (erro.message.match(/HTTP error: (\d+)/) || [])[1] : "";
                    if (!aoErro) return;
                    // 422 (ex.: ordem de faturamento não encontrada): a mensagem da API explica o motivo
                    if (status === "422") {
                        api_requisicao("GET", `/impressao_faturamento/?${new URLSearchParams({ ...params, somente_total: 1 })}`).then((r) => aoErro(status, r.mensagem));
                    } else {
                        aoErro(status, "");
                    }
                });
        },
    });
    return { tabela, ordenacao };
}

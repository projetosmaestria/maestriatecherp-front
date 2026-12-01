import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";
import { escapar } from "../../../helpers/acoes_registro.js";

/*
 * Grid da impressão de pedidos em lote, com as colunas escolhidas pelo usuário (GET /grid_preferencia/pedidos_impressao_lote).
 * Os aprovados mais recentes primeiro, como o desktop. A seleção (checkboxes) vale entre as páginas.
 */

export const registros = new Map();

export const seloSituacao = (r) => `<span class="situacao-venda situacao-${escapar(r.situacao)}">${escapar(r.texto_situacao)}</span>`;

const DESENHOS = {
    regra: (r) => `<div class="grid-titulo">${escapar(r.texto_cliente)}</div>${r.apelido_cliente ? `<div class="grid-subtitulo">${escapar(r.apelido_cliente)}</div>` : ""}`,
    situacao: (r) => seloSituacao(r),
};
const VALORES = {
    codigo: (r) => `<a class="grid-numero" href="${window.base_url || ""}/sales/details_view/${r.codigo}" target="_blank" rel="noopener" title="Abrir o pedido numa aba nova">${escapar(r.codigo)}</a>`,
    impresso: (r) => (r.impresso ? '<span class="impresso-sim"><i class="fas fa-check mr-1"></i>Sim</span>' : '<span class="text-muted">Não</span>'),
    lote: (r) => (r.lote ? `<span class="grid-numero">${escapar(r.lote)}</span>` : ""),
    peso: (r) => formatarValor({ tipo: "numero" }, r.peso),
};
const PRIORIDADE = { codigo: 1, cliente: 2, total: 3, situacao: 4, impresso: 5, data_pedido: 6, vendedor: 7 };
const DIREITA = new Set(["numero", "moeda"]);

function desenharCelula(c, r) {
    if (VALORES[c.coluna]) return VALORES[c.coluna](r);
    if (DESENHOS[c.tipo]) return DESENHOS[c.tipo](r, c);
    return formatarValor(c, c.dado ? r[c.dado] : r[`col_${c.coluna}`]);
}

function htmlTabela(colunas) {
    return `
        <table id="datatable-impressao-lote" class="table grid-padrao">
            <thead><tr><th></th>${colunas.map((c) => `<th${DIREITA.has(c.tipo) && c.coluna !== "codigo" ? ' class="text-right"' : ""}>${escapar(c.rotulo)}</th>`).join("")}</tr></thead>
            <tbody></tbody>
        </table>`;
}

/** Cria a grid. Devolve { tabela, ordenacao }. aoCarregar recebe a resposta da API ({ total, total_geral }). */
export function criarListagem({ getFiltros, aoCarregar, colunas }) {
    $("#grid-lista").html(htmlTabela(colunas));
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    let ultimoPedido = 0; // só a resposta da última consulta atualiza o resumo (o DataTables já descarta as linhas antigas)
    const tabela = $("#datatable-impressao-lote").DataTable({
        responsive: true, autoWidth: false, processing: true, serverSide: true, searching: false, pageLength: 50,
        lengthMenu: [[25, 50, 100, 300], [25, 50, 100, 300]], order: [], language: IDIOMA_DATATABLE,
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: [
            { targets: 0, orderable: false, checkboxes: { selectRow: true, selectAllPages: false }, responsivePriority: 1 },
            ...colunas.map((c, i) => ({
                targets: i + 1, orderable: !!c.ordem, responsivePriority: prioridadeColuna(PRIORIDADE, c, i),
                className: DIREITA.has(c.tipo) && c.coluna !== "codigo" ? "text-right text-nowrap" : c.tipo === "data" || c.tipo === "situacao" ? "text-nowrap" : "",
            })),
        ],
        select: { style: "multi", selector: "td:first-child" },
        ajax: (data, callback) => {
            const ordem = data.order && data.order[0];
            const params = { offset: data.start, limit: data.length };
            if (ordem && ordenacao[ordem.column]) params.ordem = JSON.stringify([{ campo: ordenacao[ordem.column], ordem: ordem.dir }]);
            Object.entries(getFiltros()).forEach(([k, v]) => { if (v !== "" && v !== undefined) params[k] = v; });
            const pedido = ++ultimoPedido;
            api_get("/impressao_pedido_lote/", params)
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
                    const status = erro && erro.message ? (erro.message.match(/HTTP error: (\d+)/) || [])[1] : "";
                    toastr["error"](status === "403" ? "Você não tem permissão para imprimir orçamentos nem pedidos (017.09 ou 019.08)."
                        : status === "422" ? "O filtro avançado tem uma condição inválida." : "Não foi possível carregar os pedidos. Tente novamente.");
                });
        },
    });
    return { tabela, ordenacao };
}

import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";
import { botaoMaisAcoes, escapar, base } from "../../../helpers/acoes_registro.js";
import { menuAcoes } from "./acoes.js";

/*
 * Grid de Vendas > Ordem de faturamento, com as colunas escolhidas pelo usuário (GET /grid_preferencia/ordens_faturamento).
 * Das mais novas para as mais antigas, como o desktop. O valor total vem calculado pela API só para a página exibida.
 */

export const registros = new Map();

export const seloSituacao = (r) => `<span class="situacao-ordem situacao-${escapar(r.situacao)}">${escapar(r.situacao_nome)}</span>`;
export const dataHoraBr = (data, hora) => (/^\d{4}-\d{2}-\d{2}/.test(String(data || "")) ? `${String(data).slice(0, 10).split("-").reverse().join("/")}${hora ? ` ${String(hora).slice(0, 5)}` : ""}` : "");
const numeroBr = (v) => `<span class="grid-numero">${(Number(v) || 0).toLocaleString("pt-BR")}</span>`;

function colunaAcoes(r) {
    return `
        <div class="btn-group">
            <a href="${base()}/general/billing_orders/view/${encodeURIComponent(r.codigo)}" class="btn btn-sm btn-light border">Ver</a>
            ${botaoMaisAcoes(menuAcoes(r))}
        </div>`;
}

// Desenho dos tipos próprios do catálogo da API (codigo, situacao, data_hora, contagem); os demais vão para formatarValor
const DESENHOS = {
    codigo: (r) => `<span class="grid-numero">${escapar(r.codigo_real ?? r.codigo)}</span>${r.recebimentos === "S" ? ' <span class="badge badge-light border" title="Ordem de recebimentos">Receb.</span>' : ""}`,
    situacao: (r) => seloSituacao(r),
    data_hora: (r) => escapar(dataHoraBr(r.data_cadastro, r.hora_cadastro)),
    contagem: (r, c) => {
        const v = c.dado ? r[c.dado] : r[`col_${c.coluna}`];
        return Number(v) ? numeroBr(v) : '<span class="grid-subtitulo">—</span>';
    },
};
const PRIORIDADE = { codigo: 1, situacao: 2, total: 3, transacao: 4, empresa: 5, cadastro: 6, serie: 7, lote: 8 };
const DIREITA = new Set(["moeda", "contagem"]);

const desenharCelula = (c, r) => (DESENHOS[c.tipo] ? DESENHOS[c.tipo](r, c) : formatarValor(c, c.dado ? r[c.dado] : r[`col_${c.coluna}`]));

function htmlTabela(colunas) {
    return `
        <table id="datatable-ordens" class="table grid-padrao">
            <thead><tr><th></th>${colunas.map((c) => `<th${DIREITA.has(c.tipo) ? ' class="text-right"' : ""}>${escapar(c.rotulo)}</th>`).join("")}<th></th></tr></thead>
            <tbody></tbody>
        </table>`;
}

const MENSAGEM_ERRO = {
    403: "Você não tem permissão para consultar as ordens de faturamento (330.01).",
    422: "O filtro avançado tem uma condição inválida.",
};

/** Cria a grid. Devolve { tabela, ordenacao }. aoCarregar(total, resumo) recebe o resumo por situação. */
export function criarListagem({ getFiltros, aoCarregar, colunas }) {
    $("#grid-lista").html(htmlTabela(colunas));
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    const inicial = Math.max(colunas.findIndex((c) => c.coluna === "codigo"), 0) + 1;
    const tabela = $("#datatable-ordens").DataTable({
        responsive: true, autoWidth: false, processing: true, serverSide: true, searching: false, pageLength: 25,
        lengthMenu: [[10, 25, 50, 100], [10, 25, 50, 100]], order: [[inicial, "desc"]], language: IDIOMA_DATATABLE,
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: [
            { targets: 0, orderable: false, checkboxes: { selectRow: true, selectAllPages: false }, responsivePriority: 1 },
            ...colunas.map((c, i) => ({
                targets: i + 1, orderable: !!c.ordem, responsivePriority: prioridadeColuna(PRIORIDADE, c, i),
                className: DIREITA.has(c.tipo) ? "text-right text-nowrap" : ["data_hora", "situacao", "codigo"].includes(c.tipo) ? "text-nowrap" : "",
            })),
            { targets: colunas.length + 1, orderable: false, responsivePriority: 2, className: "text-right text-nowrap" },
        ],
        select: { style: "multi", selector: "td:first-child" },
        ajax: (data, callback) => {
            const ordem = data.order && data.order[0] ? data.order[0] : { column: inicial, dir: "desc" };
            const params = {
                offset: data.start, limit: data.length, colunas: colunas.map((c) => c.coluna).join(","),
                ordem: JSON.stringify([{ campo: ordenacao[ordem.column] || "codigo", ordem: ordem.dir }]),
            };
            Object.entries(getFiltros()).forEach(([k, v]) => { if (v !== "" && v !== undefined) params[k] = v; });
            api_get("/ordem_faturamento/", params)
                .then((resposta) => {
                    if (typeof resposta === "string") throw new Error(resposta);
                    const itens = resposta && Array.isArray(resposta.data) ? resposta.data : [];
                    const total = Number(resposta && resposta.total) || 0;
                    registros.clear();
                    itens.forEach((r) => registros.set(String(r.codigo), r));
                    if (aoCarregar) aoCarregar(total, resposta.resumo || {});
                    callback({ draw: data.draw, recordsTotal: total, recordsFiltered: total, data: itens.map((r) => [r.codigo, ...colunas.map((c) => desenharCelula(c, r)), colunaAcoes(r)]) });
                })
                .catch((erro) => {
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    const status = erro && erro.message ? (erro.message.match(/HTTP error: (\d+)/) || [])[1] : "";
                    toastr["error"](MENSAGEM_ERRO[status] || "Não foi possível carregar as ordens de faturamento. Tente novamente.");
                });
        },
    });
    return { tabela, ordenacao };
}

import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";
import { botaoMaisAcoes } from "../../../helpers/acoes_registro.js";
import { menuAcoes } from "./acoes.js";

/*
 * Grid de Financeiro > Cartões corporativos > Faturas, com as colunas escolhidas pelo usuário
 * (GET /grid_preferencia/cartoes_corporativos_faturas). Faturas não são excluídas: a caixa de seleção serve para
 * exportar só as escolhidas. Os registros da página ficam em `registros` (id -> linha da API), usados no "Mais ações".
 */

export const registros = new Map();
export const escapar = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export const valor = (v) => (Number(v) || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const dataBr = (d) => (/^\d{4}-\d{2}-\d{2}/.test(String(d || "")) && !String(d).startsWith("0000") ? String(d).slice(0, 10).split("-").reverse().join("/") : "");
/** AAAA-MM -> MM/AAAA */
export const competenciaBr = (c) => (/^\d{4}-\d{2}$/.test(String(c || "")) ? `${String(c).slice(5, 7)}/${String(c).slice(0, 4)}` : String(c || ""));

export const SITUACOES = {
    aberta: { texto: "Aberta", cor: "info" },
    fechada: { texto: "Fechada", cor: "warning" },
    parcial: { texto: "Paga em parte", cor: "primary" },
    paga: { texto: "Paga", cor: "success" },
};
export const seloSituacao = (s) => { const x = SITUACOES[s] || { texto: s || "—", cor: "secondary" }; return `<span class="badge badge-${x.cor}">${escapar(x.texto)}</span>`; };

function colunaAcoes(r) {
    const base = window.base_url || "";
    return `
        <div class="btn-group">
            <a href="${base}/financial/corporate_card_invoices/view/${r.id}" class="btn btn-sm btn-light border">Ver</a>
            ${botaoMaisAcoes(menuAcoes(r))}
        </div>`;
}

// Colunas próprias da tela (pelo tipo do catálogo); as demais usam formatarValor()
const DESENHOS = {
    fatura: (r) => `<div class="grid-titulo">Fatura ${escapar(competenciaBr(r.competencia))}</div><div class="grid-subtitulo">${escapar(r.cartao_nome || "")}</div>`,
    periodo: (r) => `<span class="text-nowrap">${dataBr(r.inicio)}</span> a <span class="text-nowrap">${dataBr(r.fechamento)}</span>`,
    situacao_fatura: (r) => seloSituacao(r.situacao),
};
const VALORES = {
    total: (r) => `<span class="grid-numero font-weight-bold${r.total < 0 ? " text-danger" : ""}">${valor(r.total)}</span>`,
    pago: (r) => (r.pago ? `<span class="grid-numero text-success">${valor(r.pago)}</span>` : '<span class="grid-subtitulo">—</span>'),
    saldo_levado: (r) => (Number(r.saldo_levado) ? `<span class="grid-numero${r.saldo_levado > 0 ? " text-danger" : ""}">${valor(r.saldo_levado)}</span>` : '<span class="grid-subtitulo">—</span>'),
};
const PRIORIDADE = { fatura: 1, total: 4, situacao: 5, vencimento: 6, pago: 7 };
const DIREITA = new Set(["moeda", "quantidade", "numero"]);

function desenharCelula(c, r) {
    if (c.coluna === "codigo") return `<span class="grid-numero">${escapar(r.id)}</span>`;
    if (VALORES[c.coluna]) return VALORES[c.coluna](r);
    if (DESENHOS[c.tipo]) return DESENHOS[c.tipo](r);
    const v = r[c.dado];
    if (c.tipo === "data" && (!v || String(v).startsWith("0000"))) return '<span class="grid-subtitulo">—</span>';
    return formatarValor(c, v);
}

function htmlTabela(colunas) {
    return `
        <table id="datatable-faturas-lista" class="table grid-padrao">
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

/** Cria a grid. Devolve { tabela, ordenacao } (índice da coluna -> campo de ordenação da API). */
export function criarListagem({ getFiltros, aoCarregar, colunas }) {
    $("#grid-lista").html(htmlTabela(colunas));
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    const ultima = colunas.length + 1;
    // Sem ordem escolhida (order: []) a API põe as fechadas a pagar primeiro e depois por vencimento

    const tabela = $("#datatable-faturas-lista").DataTable({
        responsive: true,
        autoWidth: false,
        processing: true,
        serverSide: true,
        searching: false,
        pageLength: 25,
        lengthMenu: [[10, 25, 50, 100], [10, 25, 50, 100]],
        order: [],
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
            const ordem = data.order && data.order[0] ? data.order[0] : null;
            const params = {
                offset: data.start,
                limit: data.length,
                colunas: colunas.map((c) => c.coluna).join(","),
            };
            if (ordem && ordenacao[ordem.column]) params.ordem = JSON.stringify([{ campo: ordenacao[ordem.column], ordem: ordem.dir }]);
            Object.entries(getFiltros()).forEach(([k, v]) => { if (v !== "" && v !== undefined) params[k] = v; });

            api_get("/cartao_corporativo/faturas", params)
                .then((response) => {
                    if (typeof response === "string") throw new Error(response);
                    const lista = response && Array.isArray(response.data) ? response.data : [];
                    const total = response && response.total ? parseInt(response.total, 10) : 0;
                    registros.clear();
                    lista.forEach((r) => registros.set(String(r.id), r));
                    callback({
                        draw: data.draw,
                        recordsTotal: total,
                        recordsFiltered: total,
                        data: lista.map((r) => [r.id, ...colunas.map((c) => desenharCelula(c, r)), colunaAcoes(r)]),
                    });
                })
                .catch((erro) => {
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    const status = erro && erro.message ? (erro.message.match(/HTTP error: (\d+)/) || [])[1] : "";
                    const mensagem = status === "403"
                        ? "Você não tem permissão para consultar as faturas do cartão corporativo (1035.01)."
                        : status === "422"
                            ? "O filtro avançado tem uma condição inválida. Revise o filtro."
                            : status === "409"
                                ? "O banco desta empresa ainda não tem as tabelas dos cartões corporativos."
                                : "Não foi possível carregar as faturas. Tente novamente.";
                    toastr["error"](mensagem);
                });
        },
    });
    if (aoCarregar) tabela.on("draw", () => aoCarregar(tabela.page.info().recordsDisplay));
    return { tabela, ordenacao };
}

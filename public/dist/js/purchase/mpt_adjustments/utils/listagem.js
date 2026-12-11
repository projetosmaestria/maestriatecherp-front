import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";
import { botaoMaisAcoes, base } from "../../../helpers/acoes_registro.js";
import { menuAcoes } from "./acoes.js";

/*
 * Grids de Compras > Estoque > Acertos MPT:
 *   - "Movimentos": colunas escolhidas pelo usuário (GET /grid_preferencia/acertos_mpt), caixa de seleção na 1ª coluna;
 *     os registros da página ficam em `registros` (nº do movimento -> linha da API), usados pelo menu "Mais ações";
 *   - "Saldos por produto": saldo (entradas − saídas) de cada cliente/fornecedor em cada produto (GET /acerto_mpt/saldos).
 */

export const registros = new Map();
export const escapar = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export const qtd = (v) => (Number(v) || 0).toLocaleString("pt-BR", { maximumFractionDigits: 4 });
export const dataBr = (d) => (d ? String(d).slice(0, 10).split("-").reverse().join("/") : "");

/** Selo de entrada (verde) ou saída (vermelho). */
export const seloEntSai = (es) => (es === "S"
    ? '<span class="badge badge-danger">Saída</span>'
    : '<span class="badge badge-success">Entrada</span>');

/** Origem: acerto manual ou a nota (com o link para o faturamento). */
export function origemHtml(r) {
    if (r.origem !== "nota") return '<span class="badge badge-light border">Acerto manual</span>';
    return `<a href="${base()}/financial/billings/view/${escapar(r.nota_codigo)}" class="grid-numero" title="Abrir a nota">NF ${escapar(r.nota || r.nota_codigo)}</a>`;
}

/** Selo da situação: estornado, estorno de outro acerto ou nada. */
export function seloSituacao(r) {
    if (r.estornado_por) return `<span class="badge badge-secondary" title="Desfeito pelo acerto ${escapar(r.estornado_por)}">Estornado (${escapar(r.estornado_por)})</span>`;
    if (r.estorno_de) return `<span class="badge badge-warning" title="Este acerto desfez o acerto ${escapar(r.estorno_de)}">Estorno do ${escapar(r.estorno_de)}</span>`;
    return '<span class="grid-subtitulo">—</span>';
}

export function quantidadeHtml(r) {
    const sinal = r.ent_sai === "S" ? "−" : "+";
    return `<span class="grid-numero ${r.ent_sai === "S" ? "text-danger" : "text-success"}">${sinal} ${qtd(r.quantidade)}</span> <small class="text-muted">${escapar(r.unidade)}</small>`;
}

function colunaAcoes(r) {
    return `
        <div class="btn-group">
            <button type="button" class="btn btn-sm btn-light border btn-ver-movimento" data-codigo="${escapar(r.codigo)}">Ver</button>
            ${botaoMaisAcoes(menuAcoes(r))}
        </div>`;
}

// Desenho das colunas próprias da tela (pelo tipo do catálogo); as demais usam formatarValor()
const DESENHOS = {
    data_hora: (r) => `<div class="grid-numero">${dataBr(r.data)}</div><div class="grid-subtitulo">${escapar(r.hora || "")}</div>`,
    terceiro: (r) => `<div class="grid-titulo">${escapar(r.terceiro_nome)}</div><div class="grid-subtitulo">${r.cli_for === "F" ? "Fornecedor" : "Cliente"} ${escapar(r.cod_cli_for)}</div>`,
    produto: (r) => `<div class="grid-titulo">${escapar(r.produto_descricao)}</div><div class="grid-subtitulo">${escapar(r.produto)}${r.produto_referencia ? ` · Ref. ${escapar(r.produto_referencia)}` : ""}${r.produto_ativo === "N" ? " · inativo" : ""}</div>`,
    ent_sai: (r) => seloEntSai(r.ent_sai),
    quantidade_unidade: (r) => quantidadeHtml(r),
    origem_mpt: (r) => origemHtml(r),
    historico: (r) => (r.historico ? `<div class="text-truncate" style="max-width:22rem" title="${escapar(r.historico)}">${escapar(r.historico)}</div>` : '<span class="grid-subtitulo">—</span>'),
    situacao_mpt: (r) => seloSituacao(r),
};
const PRIORIDADE = { codigo: 1, terceiro: 2, produto: 3, quantidade: 4, ent_sai: 5, data: 6 };
const DIREITA = new Set(["moeda", "quantidade", "numero", "quantidade_unidade"]);

const desenharCelula = (c, r) => (DESENHOS[c.tipo] ? DESENHOS[c.tipo](r) : formatarValor(c, r[c.dado]));

function avisarFalha(erro, contexto) {
    const status = erro && erro.message ? (erro.message.match(/HTTP error: (\d+)/) || [])[1] : "";
    toastr["error"](status === "403"
        ? "Você não tem permissão para consultar os acertos MPT (324.01)."
        : status === "422" ? "O filtro avançado tem uma condição inválida. Revise o filtro." : `Não foi possível carregar ${contexto}. Tente novamente.`);
}

/**
 * Grid dos movimentos com as colunas escolhidas. Devolve { tabela, ordenacao } — ordenacao: índice da coluna -> campo da API.
 * Ordem inicial: data e hora, dos mais recentes para os mais antigos (como a consulta do desktop).
 */
export function criarListagem({ getFiltros, aoCarregar, colunas }) {
    $("#grid-lista").html(`
        <table id="datatable-mpt-lista" class="table grid-padrao">
            <thead><tr><th></th>${colunas.map((c) => `<th${DIREITA.has(c.tipo) && c.coluna !== "codigo" ? ' class="text-right"' : ""}>${escapar(c.rotulo)}</th>`).join("")}<th></th></tr></thead>
            <tbody></tbody>
        </table>`);
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    const ultima = colunas.length + 1;
    const inicial = colunas.findIndex((c) => c.coluna === "data") + 1 || 1;

    const tabela = $("#datatable-mpt-lista").DataTable({
        responsive: true,
        autoWidth: false,
        processing: true,
        serverSide: true,
        searching: false,
        pageLength: 25,
        lengthMenu: [[10, 25, 50, 100], [10, 25, 50, 100]],
        order: [[inicial, "desc"]],
        language: IDIOMA_DATATABLE,
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: [
            { targets: 0, orderable: false, checkboxes: { selectRow: true }, responsivePriority: 3 },
            ...colunas.map((c, i) => ({
                targets: i + 1,
                orderable: !!c.ordem,
                responsivePriority: prioridadeColuna(PRIORIDADE, c, i),
                className: DIREITA.has(c.tipo) && c.coluna !== "codigo" ? "text-right text-nowrap" : c.tipo === "data_hora" ? "text-nowrap" : "",
            })),
            { targets: ultima, orderable: false, responsivePriority: 2, className: "text-right text-nowrap" },
        ],
        select: { style: "multi", selector: "td:first-child" },
        ajax: (data, callback) => {
            const ordem = data.order && data.order[0] ? data.order[0] : { column: inicial, dir: "desc" };
            const params = {
                offset: data.start,
                limit: data.length,
                ordem: JSON.stringify([{ campo: ordenacao[ordem.column] || "data", ordem: ordem.dir }]),
                colunas: colunas.map((c) => c.coluna).join(","),
            };
            Object.entries(getFiltros()).forEach(([k, v]) => { if (v !== "" && v !== undefined) params[k] = v; });
            api_get("/acerto_mpt/", params)
                .then((response) => {
                    if (typeof response === "string") throw new Error(response);
                    const lista = response && Array.isArray(response.data) ? response.data : [];
                    const total = response && response.total ? parseInt(response.total, 10) : 0;
                    registros.clear();
                    lista.forEach((r) => registros.set(String(r.codigo), r));
                    callback({
                        draw: data.draw, recordsTotal: total, recordsFiltered: total,
                        data: lista.map((r) => [r.codigo, ...colunas.map((c) => desenharCelula(c, r)), colunaAcoes(r)]),
                    });
                })
                .catch((erro) => {
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    avisarFalha(erro, "os movimentos MPT");
                });
        },
    });
    if (aoCarregar) tabela.on("draw", () => aoCarregar(tabela.page.info().recordsDisplay));
    return { tabela, ordenacao };
}

const COLUNAS_SALDOS = [
    { campo: "terceiro", rotulo: "Cliente/fornecedor" },
    { campo: "produto", rotulo: "Produto" },
    { campo: "entradas", rotulo: "Entradas", direita: true },
    { campo: "saidas", rotulo: "Saídas", direita: true },
    { campo: "saldo", rotulo: "Saldo", direita: true },
    { campo: "ultimo", rotulo: "Último movimento" },
];

/** Grid dos saldos por cliente/fornecedor e produto. Devolve { tabela, ordenacao }. */
export function criarSaldos({ getFiltros, aoCarregar }) {
    $("#grid-lista").html(`
        <table id="datatable-mpt-saldos" class="table grid-padrao">
            <thead><tr>${COLUNAS_SALDOS.map((c) => `<th${c.direita ? ' class="text-right"' : ""}>${c.rotulo}</th>`).join("")}<th></th></tr></thead>
            <tbody></tbody>
        </table>`);
    const ordenacao = Object.fromEntries(COLUNAS_SALDOS.map((c, i) => [i, c.campo]));
    const tabela = $("#datatable-mpt-saldos").DataTable({
        responsive: true,
        autoWidth: false,
        processing: true,
        serverSide: true,
        searching: false,
        pageLength: 25,
        lengthMenu: [[10, 25, 50, 100], [10, 25, 50, 100]],
        order: [[0, "asc"]],
        language: IDIOMA_DATATABLE,
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: [
            ...COLUNAS_SALDOS.map((c, i) => ({ targets: i, className: c.direita ? "text-right text-nowrap" : "", responsivePriority: [1, 2, 5, 5, 3, 6][i] })),
            { targets: COLUNAS_SALDOS.length, orderable: false, responsivePriority: 4, className: "text-right text-nowrap" },
        ],
        ajax: (data, callback) => {
            const ordem = data.order && data.order[0] ? data.order[0] : { column: 0, dir: "asc" };
            const params = { offset: data.start, limit: data.length, ordem: JSON.stringify([{ campo: ordenacao[ordem.column] || "terceiro", ordem: ordem.dir }]) };
            Object.entries(getFiltros()).forEach(([k, v]) => { if (v !== "" && v !== undefined) params[k] = v; });
            api_get("/acerto_mpt/saldos", params)
                .then((response) => {
                    if (typeof response === "string") throw new Error(response);
                    const lista = response && Array.isArray(response.data) ? response.data : [];
                    callback({
                        draw: data.draw, recordsTotal: Number(response.total) || 0, recordsFiltered: Number(response.total) || 0,
                        data: lista.map((r) => [
                            `<div class="grid-titulo">${escapar(r.terceiro_nome)}</div><div class="grid-subtitulo">${r.cli_for === "F" ? "Fornecedor" : "Cliente"} ${escapar(r.cod_cli_for)}</div>`,
                            `<div class="grid-titulo">${escapar(r.produto_descricao)}</div><div class="grid-subtitulo">${escapar(r.produto)}${r.produto_referencia ? ` · Ref. ${escapar(r.produto_referencia)}` : ""}</div>`,
                            `<span class="grid-numero">${qtd(r.entradas)}</span>`,
                            `<span class="grid-numero">${qtd(r.saidas)}</span>`,
                            `<b class="grid-numero ${Number(r.saldo) < 0 ? "text-danger" : ""}">${qtd(r.saldo)}</b> <small class="text-muted">${escapar(r.unidade || "")}</small>`,
                            `<span class="grid-numero">${dataBr(r.ultimo)}</span><div class="grid-subtitulo">${r.movimentos} ${r.movimentos === 1 ? "movimento" : "movimentos"}</div>`,
                            `<button type="button" class="btn btn-sm btn-light border btn-ver-movimentos" data-cli-for="${escapar(r.cli_for)}" data-terceiro="${escapar(r.cod_cli_for)}" data-terceiro-nome="${escapar(r.terceiro_nome)}" data-produto="${escapar(r.produto)}" data-produto-nome="${escapar(r.produto_descricao)}">Movimentos</button>`,
                        ]),
                    });
                })
                .catch((erro) => {
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    avisarFalha(erro, "os saldos MPT");
                });
        },
    });
    if (aoCarregar) tabela.on("draw", () => aoCarregar(tabela.page.info().recordsDisplay));
    return { tabela, ordenacao };
}

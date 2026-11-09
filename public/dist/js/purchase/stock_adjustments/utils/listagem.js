import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";
import { botaoMaisAcoes } from "../../../helpers/acoes_registro.js";
import { menuAcoes } from "./acoes.js";

/*
 * Grid de Compras > Estoque > Acertos de estoque, com as colunas escolhidas pelo usuário (GET /grid_preferencia/acertos_estoque).
 * Os registros da página ficam em `registros` (nº do acerto -> linha da API), usados pelo menu "Mais ações".
 */

export const registros = new Map();
export const escapar = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export const qtd = (v) => (Number(v) || 0).toLocaleString("pt-BR", { maximumFractionDigits: 4 });
export const dataBr = (d) => (d ? String(d).slice(0, 10).split("-").reverse().join("/") : "");

export const nomeLotes = (lotes) => (lotes || []).map((l) => `${[l.lote, l.serie].filter(Boolean).join(" / ") || l.lote_serie} (${qtd(l.quantidade)})`).join(", ");

/** Selo de entrada (verde) ou saída (vermelho). */
export const seloEntSai = (es) => (es === "S"
    ? '<span class="badge badge-danger">Saída</span>'
    : '<span class="badge badge-success">Entrada</span>');

/** Selo da situação: estornado, estorno de outro acerto ou nada. */
export function seloSituacao(r) {
    if (r.estornado_por) return `<span class="badge badge-secondary" title="Desfeito pelo acerto ${escapar(r.estornado_por)}">Estornado (${escapar(r.estornado_por)})</span>`;
    if (r.estorno_de) return `<span class="badge badge-warning" title="Este acerto desfez o acerto ${escapar(r.estorno_de)}">Estorno do ${escapar(r.estorno_de)}</span>`;
    return '<span class="grid-subtitulo">—</span>';
}

/** Quantidade na unidade do acerto e, com fator ≠ 1, na unidade base. */
export function quantidadeHtml(r) {
    const sinal = r.ent_sai === "S" ? "−" : "+";
    const base = Number(r.fator) !== 1 ? `<div class="grid-subtitulo">= ${qtd(r.quantidade_base)}${r.unidade_base ? " " + escapar(r.unidade_base) : " na unidade base"}</div>` : "";
    return `<span class="grid-numero ${r.ent_sai === "S" ? "text-danger" : "text-success"}">${sinal} ${qtd(r.quantidade)}</span> <small class="text-muted">${escapar(r.unidade)}</small>${base}`;
}

function colunaAcoes(r) {
    return `
        <div class="btn-group">
            <button type="button" class="btn btn-sm btn-light border btn-ver-acerto" data-item="${escapar(r.item)}">Ver</button>
            ${botaoMaisAcoes(menuAcoes(r))}
        </div>`;
}

// Desenho das colunas próprias da tela (pelo tipo do catálogo); as demais usam formatarValor()
const DESENHOS = {
    data_hora: (r) => `<div class="grid-numero">${dataBr(r.data)}</div><div class="grid-subtitulo">${escapar(r.hora || "")}</div>`,
    produto: (r) => `<div class="grid-titulo">${escapar(r.produto_descricao)}</div><div class="grid-subtitulo">${escapar(r.produto)}${r.produto_referencia ? ` · Ref. ${escapar(r.produto_referencia)}` : ""}${r.produto_ativo === "N" ? " · inativo" : ""}</div>`,
    ent_sai: (r) => seloEntSai(r.ent_sai),
    quantidade_unidade: (r) => quantidadeHtml(r),
    historico: (r) => (r.historico ? `<div class="text-truncate" style="max-width:22rem" title="${escapar(r.historico)}">${escapar(r.historico)}</div>` : '<span class="grid-subtitulo">—</span>'),
    situacao_acerto: (r) => seloSituacao(r),
    lotes: (r) => (r.lotes && r.lotes.length ? `<span class="grid-subtitulo">${escapar(nomeLotes(r.lotes))}</span>` : '<span class="grid-subtitulo">—</span>'),
};
const PRIORIDADE = { item: 1, produto: 2, quantidade: 3, ent_sai: 4, data: 5, setor: 6 };
const DIREITA = new Set(["moeda", "quantidade", "numero", "quantidade_unidade"]);

function desenharCelula(c, r) {
    if (DESENHOS[c.tipo]) return DESENHOS[c.tipo](r);
    return formatarValor(c, r[c.dado]);
}

function htmlTabela(colunas) {
    return `
        <table id="datatable-acertos-lista" class="table grid-padrao">
            <thead>
                <tr>
                    <th></th>
                    ${colunas.map((c) => `<th${DIREITA.has(c.tipo) && c.coluna !== "item" ? ' class="text-right"' : ""}>${escapar(c.rotulo)}</th>`).join("")}
                    <th></th>
                </tr>
            </thead>
            <tbody></tbody>
        </table>`;
}

/**
 * Cria a grid com as colunas escolhidas. Devolve { tabela, ordenacao } — ordenacao: índice da coluna -> campo da API.
 * Ordem inicial: o nº do acerto, do mais recente para o mais antigo (como a consulta do desktop).
 */
export function criarListagem({ getFiltros, aoCarregar, colunas }) {
    $("#grid-lista").html(htmlTabela(colunas));
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    const ultima = colunas.length + 1;
    const inicial = colunas.findIndex((c) => c.coluna === "item") + 1 || 1;

    const tabela = $("#datatable-acertos-lista").DataTable({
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
                className: DIREITA.has(c.tipo) && c.coluna !== "item" ? "text-right text-nowrap" : c.tipo === "data_hora" ? "text-nowrap" : "",
            })),
            { targets: ultima, orderable: false, responsivePriority: 2, className: "text-right text-nowrap" },
        ],
        select: { style: "multi", selector: "td:first-child" },
        ajax: (data, callback) => {
            const ordem = data.order && data.order[0] ? data.order[0] : { column: inicial, dir: "desc" };
            const params = {
                offset: data.start,
                limit: data.length,
                ordem: JSON.stringify([{ campo: ordenacao[ordem.column] || "item", ordem: ordem.dir }]),
                colunas: colunas.map((c) => c.coluna).join(","),
            };
            Object.entries(getFiltros()).forEach(([k, v]) => { if (v !== "" && v !== undefined) params[k] = v; });

            api_get("/acerto_estoque/", params)
                .then((response) => {
                    if (typeof response === "string") throw new Error(response);
                    const lista = response && Array.isArray(response.data) ? response.data : [];
                    const total = response && response.total ? parseInt(response.total, 10) : 0;
                    registros.clear();
                    lista.forEach((r) => registros.set(String(r.item), r));
                    callback({
                        draw: data.draw,
                        recordsTotal: total,
                        recordsFiltered: total,
                        data: lista.map((r) => [r.item, ...colunas.map((c) => desenharCelula(c, r)), colunaAcoes(r)]),
                    });
                })
                .catch((erro) => {
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    const status = erro && erro.message ? (erro.message.match(/HTTP error: (\d+)/) || [])[1] : "";
                    toastr["error"](status === "403"
                        ? "Você não tem permissão para consultar os acertos de estoque (049.01)."
                        : status === "422" ? "O filtro avançado tem uma condição inválida. Revise o filtro." : "Não foi possível carregar os acertos de estoque. Tente novamente.");
                });
        },
    });
    if (aoCarregar) tabela.on("draw", () => aoCarregar(tabela.page.info().recordsDisplay));
    return { tabela, ordenacao };
}

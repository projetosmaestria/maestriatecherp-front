import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";
import { botaoMaisAcoes } from "../../../helpers/acoes_registro.js";
import { menuAcoes } from "./acoes.js";

/*
 * Grid de Compras e Estoque > Lotes de montagem, com as colunas escolhidas pelo usuário
 * (GET /grid_preferencia/lotes_montagem). Os registros da página ficam em `registros` (nº -> linha da API), usados
 * pelo menu "Mais ações" e pela exclusão dos selecionados.
 */

export const registros = new Map();
export const escapar = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export const qtd = (v) => (Number(v) || 0).toLocaleString("pt-BR", { maximumFractionDigits: 4 });
export const dataBr = (d) => (d ? String(d).slice(0, 10).split("-").reverse().join("/") : "");
export const SITUACOES = { A: "Aberto", F: "Finalizado" };

/** Selo da situação (aberto azul, finalizado verde). */
export function seloSituacao(s) {
    return `<span class="badge badge-${s === "F" ? "success" : s === "A" ? "primary" : "light"}">${escapar(SITUACOES[s] || s || "")}</span>`;
}

/** Selo do lote gerado por rotina (cad_lote.AUTOMATICO): a tela só consulta e imprime. */
export function seloAutomatico(r) {
    if (!r || !r.automatico) return "";
    const origem = r.automatico_origem || "rotina automática";
    return ` <span class="badge badge-light border" title="Gerado automaticamente (${escapar(origem)}): só a rotina que o criou altera, finaliza ou exclui"><i class="fas fa-robot mr-1" aria-hidden="true"></i>automático</span>`;
}

/** Setor de origem com a empresa; sem setor = lote automático do faturamento. */
export function setorHtml(r) {
    if (!Number(r.origem)) return '<div class="grid-titulo text-muted">Sem setor</div><div class="grid-subtitulo">Automático do faturamento</div>';
    return `<div class="grid-titulo">${escapar(r.setor_nome || `Setor ${r.origem}`)}${r.setor_ativo === "N" ? ' <span class="badge badge-light border">inativo</span>' : ""}</div>
        <div class="grid-subtitulo">${r.filial ? `Empresa ${escapar(r.filial)}` : ""}</div>`;
}

/** Produto principal, "e mais N" e o produzido × total. */
export function produtosHtml(r) {
    const itens = Number(r.itens) || 0;
    if (!itens) return '<span class="grid-subtitulo">Sem produtos</span>';
    const total = Number(r.qtde_total) || 0;
    const feito = Number(r.qtde_produzida) || 0;
    const parcial = feito > 0 && feito < total;
    return `<div class="text-truncate" style="max-width:22rem" title="${escapar(r.produtos)}">${escapar(r.produtos)}${itens > 1 ? ` <span class="text-muted">e mais ${itens - 1}</span>` : ""}</div>
        <div class="grid-subtitulo">Produzido ${qtd(feito)} de ${qtd(total)}${parcial ? ' <span class="badge badge-warning">parcial</span>' : ""}</div>`;
}

const dataHora = (d, h) => (d ? `<span class="text-nowrap">${dataBr(d)}</span>${h ? `<div class="grid-subtitulo">${escapar(h)}</div>` : ""}` : '<span class="grid-subtitulo">—</span>');

function colunaAcoes(r) {
    return `
        <div class="btn-group">
            <button type="button" class="btn btn-sm btn-light border btn-ver-lote" data-codigo="${escapar(r.codigo)}">Ver</button>
            ${botaoMaisAcoes(menuAcoes(r))}
        </div>`;
}

// Desenho das colunas próprias da tela (pelo tipo do catálogo); as demais usam formatarValor()
const DESENHOS = {
    data_hora: (r, c) => (c.dado === "data_fechamento" ? dataHora(r.data_fechamento, r.hora_fechamento) : dataHora(r.data_abertura, r.hora_abertura)),
    situacao_lote: (r) => seloSituacao(r.situacao) + seloAutomatico(r),
    setor_lote: (r) => setorHtml(r),
    produtos_lote: (r) => produtosHtml(r),
};
const PRIORIDADE = { codigo: 1, situacao: 2, produtos: 3, abertura: 4, setor: 5 };
const DIREITA = new Set(["moeda", "quantidade", "numero"]);

function desenharCelula(c, r) {
    if (DESENHOS[c.tipo]) return DESENHOS[c.tipo](r, c);
    const valor = c.dado ? r[c.dado] : r[`col_${c.coluna}`];
    if (c.coluna === "perc_produzido") return valor === null || valor === undefined ? '<span class="grid-subtitulo">—</span>' : `${qtd(valor)}%`;
    if (c.coluna === "codigo") return `<span class="grid-numero">${escapar(valor)}</span>`;
    return formatarValor(c, valor);
}

function htmlTabela(colunas) {
    return `
        <table id="datatable-lotes-montagem" class="table grid-padrao">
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
 * Cria a grid com as colunas escolhidas. Devolve { tabela, ordenacao } — ordenacao: índice da coluna -> campo da API.
 * Ordem inicial: o nº do lote, do mais recente para o mais antigo (como a consulta do desktop).
 */
export function criarListagem({ getFiltros, aoCarregar, colunas }) {
    $("#grid-lista").html(htmlTabela(colunas));
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    const ultima = colunas.length + 1;
    const inicial = colunas.findIndex((c) => c.coluna === "codigo") + 1 || 1;

    const tabela = $("#datatable-lotes-montagem").DataTable({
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
                className: DIREITA.has(c.tipo) && c.coluna !== "codigo" ? "text-right text-nowrap" : "",
            })),
            { targets: ultima, orderable: false, responsivePriority: 2, className: "text-right text-nowrap" },
        ],
        select: { style: "multi", selector: "td:first-child" },
        ajax: (data, callback) => {
            const ordem = data.order && data.order[0] ? data.order[0] : { column: inicial, dir: "desc" };
            const params = {
                offset: data.start,
                limit: data.length,
                ordem: JSON.stringify([{ campo: ordenacao[ordem.column] || "codigo", ordem: ordem.dir }]),
                colunas: colunas.map((c) => c.coluna).join(","),
            };
            Object.entries(getFiltros()).forEach(([k, v]) => { if (v !== "" && v !== undefined) params[k] = v; });

            api_get("/lote_montagem/", params)
                .then((response) => {
                    if (typeof response === "string") throw new Error(response);
                    const lista = response && Array.isArray(response.data) ? response.data : [];
                    const total = response && response.total ? parseInt(response.total, 10) : 0;
                    registros.clear();
                    lista.forEach((r) => registros.set(String(r.codigo), r));
                    callback({
                        draw: data.draw,
                        recordsTotal: total,
                        recordsFiltered: total,
                        data: lista.map((r) => [r.codigo, ...colunas.map((c) => desenharCelula(c, r)), colunaAcoes(r)]),
                    });
                })
                .catch((erro) => {
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    const status = erro && erro.message ? (erro.message.match(/HTTP error: (\d+)/) || [])[1] : "";
                    toastr["error"](status === "403"
                        ? "Você não tem permissão para consultar os lotes de montagem (063.01)."
                        : status === "422" ? "O filtro avançado tem uma condição inválida. Revise o filtro." : "Não foi possível carregar os lotes de montagem. Tente novamente.");
                });
        },
    });
    if (aoCarregar) tabela.on("draw", () => aoCarregar(tabela.page.info().recordsDisplay));
    return { tabela, ordenacao };
}

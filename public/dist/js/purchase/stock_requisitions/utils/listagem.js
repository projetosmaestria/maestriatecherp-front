import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";
import { botaoMaisAcoes } from "../../../helpers/acoes_registro.js";
import { menuAcoes } from "./acoes.js";

/*
 * Grid de Compras e Estoque > Requisições, com as colunas escolhidas pelo usuário (GET /grid_preferencia/requisicoes). Os registros da página ficam em `registros` (nº -> linha da API),
 * usados pelo menu "Mais ações".
 */

export const registros = new Map();
export const escapar = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export const qtd = (v) => (Number(v) || 0).toLocaleString("pt-BR", { maximumFractionDigits: 4 });
export const dataBr = (d) => (d ? String(d).slice(0, 10).split("-").reverse().join("/") : "");

const CORES = { A: "primary", R: "danger", E: "success", C: "secondary", X: "warning" };
export const SITUACOES = { A: "Em aberto", R: "Aguardando entrada de saldo", E: "Efetuada", C: "Cancelada", X: "Estornada" };

/** Selo da situação (em aberto azul, aguardando laranja/vermelho como o desktop, efetuada verde, cancelada cinza, estornada amarela). */
export function seloSituacao(s) {
    return `<span class="badge badge-${CORES[s] || "light"}">${escapar(SITUACOES[s] || s || "")}</span>`;
}

/** Setor requisitante (com o selo de inativo); abaixo, o setor da baixa (depois de efetuada), o pedido e o centro de custo. */
export function setorHtml(r) {
    const nome = r.destino ? `${escapar(r.destino_nome || `Setor ${r.destino}`)}${r.destino_ativo === "N" ? ' <span class="badge badge-light border">inativo</span>' : ""}` : '<span class="text-muted">sem setor</span>';
    return `<div class="grid-titulo">${nome}</div>
        <div class="grid-subtitulo">${[r.origem ? `Baixa: ${escapar(r.origem_nome || r.origem)}` : "", r.pedido ? `Pedido ${escapar(r.pedido)}` : "", r.centro_custo_nome ? escapar(r.centro_custo_nome) : ""].filter(Boolean).join(" · ")}</div>`;
}

function colunaAcoes(r) {
    return `
        <div class="btn-group">
            <button type="button" class="btn btn-sm btn-light border btn-ver-requisicao" data-codigo="${escapar(r.codigo)}">Ver</button>
            ${botaoMaisAcoes(menuAcoes(r))}
        </div>`;
}

// Desenho das colunas próprias da tela (pelo tipo do catálogo); as demais usam formatarValor()
const DESENHOS = {
    setor_req: (r) => setorHtml(r),
    historico: (r) => (r.historico ? `<div class="text-truncate" style="max-width:22rem" title="${escapar(r.historico)}">${escapar(r.historico)}</div>` : '<span class="grid-subtitulo">—</span>'),
    situacao_req: (r) => `${seloSituacao(r.situacao)}${r.situacao === "R" && r.data_aguardando ? `<div class="grid-subtitulo">desde ${dataBr(r.data_aguardando)}</div>` : r.data_efetuacao && !["A", "R"].includes(r.situacao) ? `<div class="grid-subtitulo">${dataBr(r.data_efetuacao)}${r.responsavel_nome ? ` · ${escapar(r.responsavel_nome)}` : ""}</div>` : ""}`,
    produtos: (r) => (r.col_produtos ? `<div class="grid-subtitulo text-truncate" style="max-width:24rem" title="${escapar(r.col_produtos)}">${escapar(r.col_produtos)}</div>` : '<span class="grid-subtitulo">—</span>'),
};
const PRIORIDADE = { codigo: 1, setor: 2, situacao: 3, data_mov: 4, requerente: 5 };
const DIREITA = new Set(["moeda", "quantidade", "numero"]);

function desenharCelula(c, r) {
    if (DESENHOS[c.tipo]) return DESENHOS[c.tipo](r);
    const valor = c.dado ? r[c.dado] : r[`col_${c.coluna}`];
    if (c.coluna === "pedido") return Number(valor) ? `<span class="grid-numero">${escapar(valor)}</span>` : '<span class="grid-subtitulo">—</span>';
    return formatarValor(c, valor);
}

function htmlTabela(colunas) {
    return `
        <table id="datatable-requisicoes-lista" class="table grid-padrao">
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
 * Ordem inicial: o nº, do mais recente para o mais antigo (como a consulta do desktop).
 */
export function criarListagem({ getFiltros, aoCarregar, colunas }) {
    $("#grid-lista").html(htmlTabela(colunas));
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    const ultima = colunas.length + 1;
    const inicial = colunas.findIndex((c) => c.coluna === "codigo") + 1 || 1;

    const tabela = $("#datatable-requisicoes-lista").DataTable({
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
                className: DIREITA.has(c.tipo) && c.coluna !== "codigo" ? "text-right text-nowrap" : c.tipo === "data" ? "text-nowrap" : "",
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

            api_get("/requisicoes/", params)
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
                        ? "Você não tem permissão para consultar as requisições (053.01)."
                        : status === "422" ? "O filtro avançado tem uma condição inválida. Revise o filtro." : "Não foi possível carregar as requisições. Tente novamente.");
                });
        },
    });
    if (aoCarregar) tabela.on("draw", () => aoCarregar(tabela.page.info().recordsDisplay));
    return { tabela, ordenacao };
}

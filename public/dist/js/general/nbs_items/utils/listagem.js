import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";
import { botaoMaisAcoes, escapar } from "../../../helpers/acoes_registro.js";
import { menuAcoes } from "./acoes.js";

/*
 * Grid de Venda e Faturamento > Tributações > Itens da NBS, com as colunas escolhidas pelo usuário
 * (GET /grid_preferencia/itens_servico_nbs). Por padrão pela ordem do código NBS, como o desktop; os títulos da tabela
 * (códigos mais curtos) aparecem recuados e em negrito, e o código completo com o selo "Item".
 */

export const registros = new Map();
const MAX_DESCRICAO = 220;

/** Selo do nível: "Item" (o código completo, que vai na nota) em destaque; os títulos em cinza. */
export const seloNivel = (n) => (n && n.digitos
    ? `<span class="badge ${n.item ? "badge-success" : "badge-light border"}">${escapar(n.nome)}</span>`
    : '<span class="badge badge-warning">Fora do formato</span>');

function colunaAcoes(r) {
    const base = window.base_url || "";
    return `
        <div class="btn-group">
            <a href="${base}/general/nbs_items/view/${r.id}" class="btn btn-sm btn-light border">Ver</a>
            ${botaoMaisAcoes(menuAcoes(r))}
        </div>`;
}

const resumo = (t) => (t.length > MAX_DESCRICAO ? `${t.slice(0, MAX_DESCRICAO).replace(/\s+\S*$/, "")}…` : t);
// Recuo pelo nível (seção sem recuo, item com o maior), só no código: a descrição fica alinhada
const recuo = (n) => (n && n.digitos ? [0, 1, 2, 3, 4, 5, 6][[1, 3, 5, 6, 7, 8, 9].indexOf(n.digitos)] || 0 : 0);

const DESENHOS = {
    nbs: (r) => `<span class="item-lc" style="padding-left:${recuo(r.nivel) * 0.6}rem">${escapar(r.codigo_servico_nbs)}</span>`,
    regra: (r) => `<div class="grid-titulo${r.nivel.item ? "" : " font-weight-bold"}" title="${escapar(r.descricao)}">${escapar(resumo(r.descricao || "(sem descrição)"))}</div>`,
    nivel: (r) => seloNivel(r.nivel),
};
const VALORES = { id: (r) => `<span class="grid-numero">${escapar(r.id)}</span>` };
const PRIORIDADE = { codigo_nbs: 1, descricao: 2, nivel: 3, id: 4 };
const DIREITA = new Set(["numero"]);

function desenharCelula(c, r) {
    if (VALORES[c.coluna]) return VALORES[c.coluna](r);
    if (DESENHOS[c.tipo]) return DESENHOS[c.tipo](r, c);
    return formatarValor(c, c.dado ? r[c.dado] : r[`col_${c.coluna}`]);
}

function htmlTabela(colunas) {
    return `
        <table id="datatable-regras-lista" class="table grid-padrao">
            <thead><tr><th></th>${colunas.map((c) => `<th${DIREITA.has(c.tipo) && c.coluna !== "id" ? ' class="text-right"' : ""}>${escapar(c.rotulo)}</th>`).join("")}<th></th></tr></thead>
            <tbody></tbody>
        </table>`;
}

/** Cria a grid. Devolve { tabela, ordenacao }. */
export function criarListagem({ getFiltros, aoCarregar, colunas }) {
    $("#grid-lista").html(htmlTabela(colunas));
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    const inicial = colunas.findIndex((c) => c.coluna === "codigo_nbs") + 1 || 1;
    const tabela = $("#datatable-regras-lista").DataTable({
        responsive: true, autoWidth: false, processing: true, serverSide: true, searching: false, pageLength: 50,
        lengthMenu: [[25, 50, 100], [25, 50, 100]], order: [[inicial, "asc"]], language: IDIOMA_DATATABLE,
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: [
            { targets: 0, orderable: false, checkboxes: { selectRow: true }, responsivePriority: 3 },
            ...colunas.map((c, i) => ({
                targets: i + 1, orderable: !!c.ordem || !!c.sql, responsivePriority: prioridadeColuna(PRIORIDADE, c, i),
                className: ["nbs", "nivel"].includes(c.tipo) ? "text-nowrap" : DIREITA.has(c.tipo) && c.coluna !== "id" ? "text-right text-nowrap" : "",
            })),
            { targets: colunas.length + 1, orderable: false, responsivePriority: 2, className: "text-right text-nowrap" },
        ],
        select: { style: "multi", selector: "td:first-child" },
        ajax: (data, callback) => {
            const ordem = data.order && data.order[0] ? data.order[0] : { column: inicial, dir: "asc" };
            const coluna = colunas[ordem.column - 1];
            const params = {
                offset: data.start, limit: data.length, colunas: colunas.map((c) => c.coluna).join(","),
                ordem: JSON.stringify([{ campo: ordenacao[ordem.column] || (coluna && coluna.coluna) || "codigo_nbs", ordem: ordem.dir }]),
            };
            Object.entries(getFiltros()).forEach(([k, v]) => { if (v !== "" && v !== undefined) params[k] = v; });
            api_get("/item_servico_nbs/", params)
                .then((response) => {
                    if (typeof response === "string") throw new Error(response);
                    const itens = response && Array.isArray(response.data) ? response.data : [];
                    const total = response && response.total ? parseInt(response.total, 10) : 0;
                    registros.clear();
                    itens.forEach((r) => registros.set(String(r.id), r));
                    callback({ draw: data.draw, recordsTotal: total, recordsFiltered: total, data: itens.map((r) => [r.id, ...colunas.map((c) => desenharCelula(c, r)), colunaAcoes(r)]) });
                })
                .catch((erro) => {
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    const status = erro && erro.message ? (erro.message.match(/HTTP error: (\d+)/) || [])[1] : "";
                    toastr["error"](status === "403" ? "Você não tem permissão para consultar os itens da NBS (380.01)."
                        : status === "422" ? "O filtro avançado tem uma condição inválida ou este banco ainda não tem a tabela da NBS." : "Não foi possível carregar os itens da NBS. Tente novamente.");
                });
        },
    });
    if (aoCarregar) tabela.on("draw", () => aoCarregar(tabela.page.info().recordsDisplay));
    return { tabela, ordenacao };
}

import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { prioridadeColuna } from "../../../helpers/colunas_grid.js";
import { botaoMaisAcoes, escapar } from "../../../helpers/acoes_registro.js";
import { menuAcoes } from "./acoes.js";

/*
 * Grid de Venda e Faturamento > Cadastros > Localidades, com as colunas escolhidas pelo usuário
 * (GET /grid_preferencia/localidades). Em ordem de estado e nome, como no desktop.
 */

export const registros = new Map();
export const km = (v) => (v === null || v === undefined ? "" : Number(v).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
export const seloLocalidade = (l) => (l.exterior ? '<span class="badge badge-info">Exterior (NF-e)</span>'
    : l.localidade === "CAPITAL" ? '<span class="badge badge-primary">Capital</span>' : '<span class="badge badge-light border">Interior</span>');

function colunaAcoes(r) {
    return `
        <div class="btn-group">
            <a href="${window.base_url || ""}/general/localities/view/${r.id}" class="btn btn-sm btn-light border">Ver</a>
            ${botaoMaisAcoes(menuAcoes(r))}
        </div>`;
}

const DESENHOS = {
    nome: (r) => `<div class="grid-titulo">${escapar(r.nome)}</div>`,
    uf: (r) => escapar(r.uf),
    ibge: (r) => `<span class="grid-numero">${escapar(r.ibge)}</span>${r.ibge_valido ? "" : ' <i class="fas fa-exclamation-triangle text-warning" title="Código IBGE fora do formato"></i>'}`,
    localidade: seloLocalidade,
    distancia_km: (r) => `<span class="grid-numero">${km(r.distancia_km)}</span>`,
    id: (r) => `<span class="grid-numero">${r.id}</span>`,
};
const PRIORIDADE = { nome: 1, uf: 4, ibge: 5, localidade: 6, distancia_km: 7, id: 8 };
const DIREITA = new Set(["distancia_km", "id"]);

/** Cria a grid. Devolve { tabela, ordenacao }. */
export function criarListagem({ getFiltros, aoCarregar, colunas }) {
    $("#grid-lista").html(`
        <table id="datatable-localidades-lista" class="table grid-padrao">
            <thead><tr><th></th>${colunas.map((c) => `<th${DIREITA.has(c.coluna) ? ' class="text-right"' : ""}>${escapar(c.rotulo)}</th>`).join("")}<th></th></tr></thead>
            <tbody></tbody>
        </table>`);
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    const inicial = colunas.findIndex((c) => c.coluna === "nome") + 1 || 1;
    const tabela = $("#datatable-localidades-lista").DataTable({
        responsive: true, autoWidth: false, processing: true, serverSide: true, searching: false, pageLength: 50,
        lengthMenu: [[25, 50, 100, 250], [25, 50, 100, 250]], order: [[inicial, "asc"]], language: IDIOMA_DATATABLE,
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: [
            { targets: 0, orderable: false, checkboxes: { selectRow: true }, responsivePriority: 3 },
            ...colunas.map((c, i) => ({ targets: i + 1, orderable: !!c.ordem, responsivePriority: prioridadeColuna(PRIORIDADE, c, i), className: DIREITA.has(c.coluna) ? "text-right text-nowrap" : "" })),
            { targets: colunas.length + 1, orderable: false, responsivePriority: 2, className: "text-right text-nowrap" },
        ],
        select: { style: "multi", selector: "td:first-child" },
        ajax: (data, callback) => {
            const ordem = data.order && data.order[0] ? data.order[0] : { column: inicial, dir: "asc" };
            const coluna = colunas[ordem.column - 1];
            const params = { offset: data.start, limit: data.length, ordem: JSON.stringify([{ campo: ordenacao[ordem.column] || (coluna && coluna.coluna) || "nome", ordem: ordem.dir }]) };
            Object.entries(getFiltros()).forEach(([k, v]) => { if (v !== "" && v !== undefined) params[k] = v; });
            api_get("/localidade/", params)
                .then((response) => {
                    if (typeof response === "string") throw new Error(response);
                    const itens = response && Array.isArray(response.data) ? response.data : [];
                    const total = response && response.total ? parseInt(response.total, 10) : 0;
                    registros.clear();
                    itens.forEach((r) => registros.set(String(r.id), r));
                    callback({ draw: data.draw, recordsTotal: total, recordsFiltered: total, data: itens.map((r) => [r.id, ...colunas.map((c) => (DESENHOS[c.coluna] ? DESENHOS[c.coluna](r) : escapar(r[c.dado] ?? ""))), colunaAcoes(r)]) });
                })
                .catch((erro) => {
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    const status = erro && erro.message ? (erro.message.match(/HTTP error: (\d+)/) || [])[1] : "";
                    toastr["error"](status === "403" ? "Você não tem permissão para consultar as localidades (369.01)."
                        : status === "422" ? "O filtro avançado tem uma condição inválida. Revise o filtro." : "Não foi possível carregar as localidades. Tente novamente.");
                });
        },
    });
    if (aoCarregar) tabela.on("draw", () => aoCarregar(tabela.page.info().recordsDisplay));
    return { tabela, ordenacao };
}

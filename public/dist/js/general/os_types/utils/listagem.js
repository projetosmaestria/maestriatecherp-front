import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";
import { botaoMaisAcoes, escapar } from "../../../helpers/acoes_registro.js";
import { menuAcoes } from "./acoes.js";

/*
 * Grid de Venda e Faturamento > Cadastros > Tipos de OS, com as colunas escolhidas pelo usuário
 * (GET /grid_preferencia/tipos_os). Em ordem de descrição, como no desktop.
 */

export const registros = new Map();
export const selosExigencias = (t) => (t.exigencias && t.exigencias.length
    ? t.exigencias.map((e) => `<span class="badge badge-info mr-1">Exige ${e.toLowerCase()}</span>`).join("") : "");

function colunaAcoes(r) {
    return `
        <div class="btn-group">
            <a href="${window.base_url || ""}/general/os_types/view/${r.codigo}" class="btn btn-sm btn-light border">Ver</a>
            ${botaoMaisAcoes(menuAcoes(r))}
        </div>`;
}

const DESENHOS = {
    tipo_os: (r) => `<div class="grid-titulo">${escapar(r.descricao)}</div>`,
    exigencias: (r) => selosExigencias(r) || '<span class="grid-subtitulo">—</span>',
};
const PRIORIDADE = { descricao: 1, qtd_os: 4, exigencias: 5, codigo: 6 };
const DIREITA = new Set(["numero"]);

function desenharCelula(c, r) {
    if (c.coluna === "codigo") return `<span class="grid-numero">${escapar(r.codigo)}</span>`;
    if (DESENHOS[c.tipo]) return DESENHOS[c.tipo](r);
    return formatarValor(c, c.dado ? r[c.dado] : r[`col_${c.coluna}`]);
}

/** Cria a grid. Devolve { tabela, ordenacao }. */
export function criarListagem({ getFiltros, aoCarregar, colunas }) {
    $("#grid-lista").html(`
        <table id="datatable-tipos-os-lista" class="table grid-padrao">
            <thead><tr><th></th>${colunas.map((c) => `<th${DIREITA.has(c.tipo) && c.coluna !== "codigo" ? ' class="text-right"' : ""}>${escapar(c.rotulo)}</th>`).join("")}<th></th></tr></thead>
            <tbody></tbody>
        </table>`);
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    const inicial = colunas.findIndex((c) => c.coluna === "descricao") + 1 || 1;
    const tabela = $("#datatable-tipos-os-lista").DataTable({
        responsive: true, autoWidth: false, processing: true, serverSide: true, searching: false, pageLength: 25,
        lengthMenu: [[10, 25, 50, 100], [10, 25, 50, 100]], order: [[inicial, "asc"]], language: IDIOMA_DATATABLE,
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: [
            { targets: 0, orderable: false, checkboxes: { selectRow: true }, responsivePriority: 3 },
            ...colunas.map((c, i) => ({ targets: i + 1, orderable: !!c.ordem || !!c.sql, responsivePriority: prioridadeColuna(PRIORIDADE, c, i), className: DIREITA.has(c.tipo) && c.coluna !== "codigo" ? "text-right text-nowrap" : "" })),
            { targets: colunas.length + 1, orderable: false, responsivePriority: 2, className: "text-right text-nowrap" },
        ],
        select: { style: "multi", selector: "td:first-child" },
        ajax: (data, callback) => {
            const ordem = data.order && data.order[0] ? data.order[0] : { column: inicial, dir: "asc" };
            const coluna = colunas[ordem.column - 1];
            const params = {
                offset: data.start, limit: data.length, colunas: colunas.map((c) => c.coluna).join(","),
                ordem: JSON.stringify([{ campo: ordenacao[ordem.column] || (coluna && coluna.coluna) || "descricao", ordem: ordem.dir }]),
            };
            Object.entries(getFiltros()).forEach(([k, v]) => { if (v !== "" && v !== undefined) params[k] = v; });
            api_get("/tipo_os_cadastro/", params)
                .then((response) => {
                    if (typeof response === "string") throw new Error(response);
                    const itens = response && Array.isArray(response.data) ? response.data : [];
                    const total = response && response.total ? parseInt(response.total, 10) : 0;
                    registros.clear();
                    itens.forEach((r) => registros.set(String(r.codigo), r));
                    callback({ draw: data.draw, recordsTotal: total, recordsFiltered: total, data: itens.map((r) => [r.codigo, ...colunas.map((c) => desenharCelula(c, r)), colunaAcoes(r)]) });
                })
                .catch((erro) => {
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    const status = erro && erro.message ? (erro.message.match(/HTTP error: (\d+)/) || [])[1] : "";
                    toastr["error"](status === "403" ? "Você não tem permissão para consultar os tipos de OS (058.01)."
                        : status === "422" ? "O filtro avançado tem uma condição inválida. Revise o filtro." : "Não foi possível carregar os tipos de OS. Tente novamente.");
                });
        },
    });
    if (aoCarregar) tabela.on("draw", () => aoCarregar(tabela.page.info().recordsDisplay));
    return { tabela, ordenacao };
}

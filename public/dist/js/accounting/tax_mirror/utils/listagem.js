import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";
import { escapar } from "../../../helpers/acoes_registro.js";

/*
 * Grid de Contábil e Escrita > SPED > Espelho fiscal: colunas escolhidas pelo usuário
 * (GET /grid_preferencia/contabil_espelho_fiscal). O clique na linha (ou "Ver") abre a nota com a comparação com o
 * faturamento e os tributos dos itens.
 */

// Registros da página atual, pelo código da nota
export const registros = new Map();

const SELOS_ES = { E: '<span class="badge badge-success">Entrada</span>', S: '<span class="badge badge-info">Saída</span>' };
export const seloEntSai = (r) => SELOS_ES[r.ent_sai] || '<span class="badge badge-light border" title="Transação não encontrada">—</span>';
export const seloSituacao = (r) => (r.situacao === "C" ? '<span class="badge badge-danger">Cancelada</span>' : '<span class="badge badge-light border">Normal</span>');
export const seloFaturamento = (r) => ({
    D: '<span class="badge badge-warning" title="Algum valor mudou no faturamento depois da sincronização">Diferente</span>',
    X: '<span class="badge badge-danger" title="A nota não existe mais no faturamento">Excluída do faturamento</span>',
}[r.faturamento] || '<span class="badge badge-light border">Igual</span>');

const DESENHOS = {
    nota: (r) => `<div class="grid-titulo">Nota <span class="grid-numero">${escapar(r.numero)}</span></div>`
        + `<div class="grid-subtitulo">Série ${escapar(r.serie || "—")} · mod. ${escapar(r.modelo || "—")}${r.empresa ? ` · ${escapar(r.empresa_texto)}` : ""}</div>`,
    participante: (r) => `<div>${escapar(r.participante || "—")}</div>${r.documento ? `<div class="grid-subtitulo grid-numero">${escapar(r.documento)}</div>` : ""}`,
    ent_sai: (r) => seloEntSai(r),
    situacao: (r) => seloSituacao(r),
    faturamento: (r) => seloFaturamento(r),
};
const PRIORIDADE = { nota: 1, total_nf: 4, faturamento: 5, participante: 6, data_saida_entrada: 7 };
const DIREITA = new Set(["moeda", "quantidade", "numero"]);
const SEM_QUEBRA = new Set(["data", "ent_sai", "situacao", "faturamento", "moeda"]);

const desenharCelula = (c, r) => (DESENHOS[c.tipo] ? DESENHOS[c.tipo](r, c) : formatarValor(c, r[c.dado]));

const colunaAcoes = (r) => `<a href="#" class="btn btn-sm btn-light border" data-ver-nota="${escapar(r.codigo)}">Ver</a>`;

/** Cria a grid com as colunas escolhidas. Devolve { tabela, ordenacao } (índice da coluna -> campo de ordenação da API). */
export function criarListagem({ getFiltros, aoCarregar, colunas }) {
    $("#datatable-list-espelho").html(`
        <table id="datatable-espelho-lista" class="table grid-padrao">
            <thead><tr><th></th>${colunas.map((c) => `<th${DIREITA.has(c.tipo) ? ' class="text-right"' : ""}>${escapar(c.rotulo)}</th>`).join("")}<th></th></tr></thead>
            <tbody></tbody>
        </table>`);
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    const preferida = colunas.findIndex((c) => c.ordem === "data_saida_entrada");
    const colunaInicial = (preferida < 0 ? 0 : preferida) + 1;
    const ordemInicial = ordenacao[colunaInicial] || "data_saida_entrada";

    const tabela = $("#datatable-espelho-lista").DataTable({
        responsive: true,
        autoWidth: false,
        processing: true,
        serverSide: true,
        searching: false,
        pageLength: 25,
        lengthMenu: [[10, 25, 50, 100], [10, 25, 50, 100]],
        order: [[colunaInicial, "desc"]],
        language: IDIOMA_DATATABLE,
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: [
            { targets: 0, orderable: false, checkboxes: { selectRow: true }, responsivePriority: 3 },
            ...colunas.map((c, i) => ({
                targets: i + 1,
                orderable: !!c.ordem,
                responsivePriority: prioridadeColuna(PRIORIDADE, c, i),
                className: DIREITA.has(c.tipo) ? "text-right text-nowrap" : SEM_QUEBRA.has(c.tipo) ? "text-nowrap" : "",
            })),
            { targets: colunas.length + 1, orderable: false, responsivePriority: 2, className: "text-right text-nowrap" },
        ],
        select: { style: "multi", selector: "td:first-child" },
        ajax: (data, callback) => {
            const ordem = data.order && data.order[0] ? data.order[0] : { column: colunaInicial, dir: "desc" };
            api_get("/contabil_espelho_fiscal/", {
                offset: data.start,
                limit: data.length,
                ordem: JSON.stringify([{ campo: ordenacao[ordem.column] || ordemInicial, ordem: ordem.dir }]),
                colunas: colunas.map((c) => c.coluna).join(","),
                ...getFiltros(),
            })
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
                    if (aoCarregar) aoCarregar(total);
                })
                .catch(() => {
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    toastr["error"]("Não foi possível carregar as notas do espelho. Tente novamente.");
                });
        },
    });
    tabela.one("draw", () => {
        const fontes = document.fonts ? document.fonts.ready : Promise.resolve();
        fontes.then(() => requestAnimationFrame(() => tabela.columns.adjust().responsive.recalc()));
    });
    return { tabela, ordenacao };
}

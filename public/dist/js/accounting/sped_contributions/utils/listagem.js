import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";
import { escapar, moeda, dataBr, botaoMaisAcoes } from "../../../helpers/acoes_registro.js";
import { itensMenu } from "./acoes.js";
import { API, seloSituacao, seloFinalidade, tamanho } from "./formato.js";

/*
 * Grid de Contábil e Escrita > SPED > Gerar SPED PIS/COFINS (histórico das gerações): colunas escolhidas pelo usuário
 * (GET /grid_preferencia/contabil_sped_contribuicoes). O clique na linha abre a prévia; o ▾ tem as ações do arquivo.
 */

// Gerações da página atual, pelo código
export const registros = new Map();

const vazio = '<span class="grid-subtitulo">—</span>';
const DESENHOS = {
    periodo: (r) => `<div class="grid-titulo">${escapar(r.periodo)}</div>${r.regime_nome ? `<div class="grid-subtitulo">${escapar(r.regime_nome)}</div>` : ""}${r.pis === null ? "" : `<div class="grid-subtitulo d-md-none">PIS ${moeda(r.pis)} · COFINS ${moeda(r.cofins)}</div>`}`,
    finalidade: (r) => seloFinalidade(r),
    situacao: (r) => seloSituacao(r),
    data_hora: (r, c) => (r[c.dado] ? `<span class="text-nowrap">${dataBr(r[c.dado])}</span>` : vazio),
    tamanho: (r) => (r.tamanho ? `<span class="grid-numero">${tamanho(r.tamanho)}</span>` : vazio),
    codigo: (r) => `<span class="grid-numero">${escapar(r.id)}</span>`,
};
const PRIORIDADE = { periodo: 1, situacao: 4, pis: 5, cofins: 6, empresa: 7, finalidade: 8 };
const DIREITA = new Set(["moeda", "quantidade", "numero", "tamanho"]);
const SEM_QUEBRA = new Set(["situacao", "finalidade", "data", "data_hora", "codigo", "tamanho"]);

const desenharCelula = (c, r) => (DESENHOS[c.tipo] ? DESENHOS[c.tipo](r, c) : formatarValor(c, r[c.dado]));

const colunaAcoes = (r) => `
    <div class="btn-group">
        <a href="#" class="btn btn-sm btn-light border" data-ver-sped-pc="${escapar(r.id)}">Ver</a>
        ${botaoMaisAcoes(itensMenu(r))}
    </div>`;

/** Cria a grid com as colunas escolhidas. Devolve { tabela, ordenacao }. aoCarregar(total, lista) a cada página. */
export function criarListagem({ getFiltros, aoCarregar, colunas }) {
    $("#datatable-list-sped-contrib").html(`
        <table id="datatable-sped-contrib-lista" class="table grid-padrao">
            <thead><tr><th></th>${colunas.map((c) => `<th${DIREITA.has(c.tipo) ? ' class="text-right"' : ""}>${escapar(c.rotulo)}</th>`).join("")}<th></th></tr></thead>
            <tbody></tbody>
        </table>`);
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    const colunaInicial = Math.max(colunas.findIndex((c) => c.coluna === "periodo"), 0) + 1;

    const tabela = $("#datatable-sped-contrib-lista").DataTable({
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
            api_get(`${API}/`, {
                offset: data.start,
                limit: data.length,
                ordem: JSON.stringify([{ campo: ordenacao[ordem.column] || "periodo", ordem: ordem.dir }]),
                colunas: colunas.map((c) => c.coluna).join(","),
                ...getFiltros(),
            })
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
                    if (aoCarregar) aoCarregar(total, lista);
                })
                .catch(() => {
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    toastr["error"]("Não foi possível carregar os arquivos do SPED PIS/COFINS. Tente novamente.");
                });
        },
    });
    tabela.one("draw", () => {
        const fontes = document.fonts ? document.fonts.ready : Promise.resolve();
        fontes.then(() => requestAnimationFrame(() => tabela.columns.adjust().responsive.recalc()));
    });
    return { tabela, ordenacao };
}

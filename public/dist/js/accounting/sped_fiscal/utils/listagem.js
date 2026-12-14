import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";
import { escapar, botaoMaisAcoes } from "../../../helpers/acoes_registro.js";
import { itensMenu } from "./acoes.js";
import { seloSituacao, seloFinalidade, dataHora, tamanho } from "./formato.js";

/*
 * Grid de Contábil e Escrita > SPED > Gerar SPED Fiscal (histórico das gerações): colunas escolhidas pelo usuário
 * (GET /grid_preferencia/contabil_sped_fiscal). O clique na linha abre a prévia; o ▾ tem as ações do arquivo.
 */

// Gerações da página atual, pelo código
export const registros = new Map();

const vazio = '<span class="grid-subtitulo">—</span>';
const DESENHOS = {
    periodo: (r) => `<div class="grid-titulo">${escapar(r.periodo)}</div><div class="grid-subtitulo">${escapar(r.nome_arquivo ? `Leiaute ${r.versao_leiaute || "—"} · perfil ${r.perfil || "—"}` : `Leiaute ${r.versao_leiaute || "—"}`)}</div>`,
    finalidade: (r) => seloFinalidade(r),
    situacao: (r) => seloSituacao(r),
    data_hora: (r, c) => (r[c.dado] ? `<span class="text-nowrap">${dataHora(r[c.dado], c.coluna !== "data_transmissao")}</span>` : vazio),
    tamanho: (r) => (r.tamanho ? `<span class="grid-numero">${tamanho(r.tamanho)}</span>` : vazio),
    codigo: (r) => `<span class="grid-numero">${escapar(r.id)}</span>`,
};
const PRIORIDADE = { periodo: 1, situacao: 4, empresa: 5, finalidade: 6, data_inicio: 7 };
const DIREITA = new Set(["quantidade", "numero", "tamanho"]);
const SEM_QUEBRA = new Set(["situacao", "finalidade", "data_hora", "codigo", "tamanho"]);

const desenharCelula = (c, r) => (DESENHOS[c.tipo] ? DESENHOS[c.tipo](r, c) : formatarValor(c, r[c.dado]));

const colunaAcoes = (r) => `
    <div class="btn-group">
        <a href="#" class="btn btn-sm btn-light border" data-ver-sped="${escapar(r.id)}">Ver</a>
        ${botaoMaisAcoes(itensMenu(r))}
    </div>`;

/** Cria a grid com as colunas escolhidas. Devolve { tabela, ordenacao }. aoCarregar(total, lista) a cada página. */
export function criarListagem({ getFiltros, aoCarregar, colunas }) {
    $("#datatable-list-sped").html(`
        <table id="datatable-sped-lista" class="table grid-padrao">
            <thead><tr><th></th>${colunas.map((c) => `<th${DIREITA.has(c.tipo) ? ' class="text-right"' : ""}>${escapar(c.rotulo)}</th>`).join("")}<th></th></tr></thead>
            <tbody></tbody>
        </table>`);
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    const colunaInicial = Math.max(colunas.findIndex((c) => c.coluna === "periodo"), 0) + 1;

    const tabela = $("#datatable-sped-lista").DataTable({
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
            api_get("/contabil_sped_fiscal/", {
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
                    toastr["error"]("Não foi possível carregar as gerações do SPED Fiscal. Tente novamente.");
                });
        },
    });
    tabela.one("draw", () => {
        const fontes = document.fonts ? document.fonts.ready : Promise.resolve();
        fontes.then(() => requestAnimationFrame(() => tabela.columns.adjust().responsive.recalc()));
    });
    return { tabela, ordenacao };
}

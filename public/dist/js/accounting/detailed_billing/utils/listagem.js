import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";
import { escapar, botaoMaisAcoes } from "../../../helpers/acoes_registro.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { itensMenu, urlNota } from "./acoes.js";

/* Grid do Faturamento detalhado: colunas escolhidas pelo usuário (GET /grid_preferencia/contabil_faturamento_detalhado). */

export const registros = new Map(); // notas já carregadas, para o menu "Mais ações" e a prévia

export const seloSituacao = (r) => (r.cancelada === "S"
    ? '<span class="badge badge-danger" title="Aparece na lista e não entra nos totais">Cancelada</span>'
    : '<span class="badge badge-success">Válida</span>');
const reais = (v) => (Number(v) || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const seloDivergencia = (r) => (r.divergencias.length
    ? `<span class="badge badge-warning" title="${escapar(r.divergencias.map((d) => `${d.rotulo}: itens ${reais(d.itens)}, nota ${reais(d.nota)}`).join("\n"))}">${r.divergencias.map((d) => escapar(d.rotulo)).join(", ")}</span>`
    : '<span class="grid-subtitulo">—</span>');

// Desenho das colunas próprias da tela (tipos do catálogo da API); as demais usam formatarValor()
const DESENHOS = {
    nota: (r) => `<div class="grid-titulo grid-numero">${r.numero}${r.serie ? `-${escapar(r.serie)}` : ""}</div>`,
    operacao: (r) => `<div>${escapar(r.tipo_nome)}</div><div class="grid-subtitulo">${r.operacao === "E" ? "Entrada" : "Saída"}</div>`,
    pessoa: (r) => `<div>${escapar(r.nome || "—")}</div><div class="grid-subtitulo grid-numero">${escapar(r.documento)}</div>`,
    situacao: seloSituacao,
    divergencia: seloDivergencia,
};
const PRIORIDADE = { nota: 1, total: 3, pessoa: 4, situacao: 5, data: 6 };
const DIREITA = new Set(["moeda", "quantidade"]);
const SEM_QUEBRA = new Set(["situacao", "nota", "data"]);

const desenharCelula = (c, r) => (DESENHOS[c.tipo] ? DESENHOS[c.tipo](r, c) : formatarValor(c, r[c.dado]));

const colunaAcoes = (r) => `
    <div class="btn-group">
        <a ${linkPermitido(urlNota(r.codigo), "abrir")} class="btn btn-sm btn-light border">Ver</a>
        ${botaoMaisAcoes(itensMenu(r))}
    </div>`;

/** Cria a grid com as colunas escolhidas. Devolve { tabela, ordenacao } (índice da coluna -> campo de ordenação da API). */
export function criarListagem({ getFiltros, aoCarregar, colunas }) {
    $("#datatable-list-faturamento").html(`
        <table id="datatable-faturamento-lista" class="table grid-padrao">
            <thead><tr><th></th>${colunas.map((c) => `<th${DIREITA.has(c.tipo) ? ' class="text-right"' : ""}>${escapar(c.rotulo)}</th>`).join("")}<th></th></tr></thead>
            <tbody></tbody>
        </table>`);
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    // Ordem do relatório do desktop: a data (sem a coluna na grid, a da primeira)
    const daData = colunas.findIndex((c) => c.coluna === "data");
    const inicial = [Math.max(daData, 0) + 1, "asc"];

    const tabela = $("#datatable-faturamento-lista").DataTable({
        responsive: true,
        autoWidth: false,
        processing: true,
        serverSide: true,
        searching: false,
        pageLength: 25,
        lengthMenu: [[10, 25, 50, 100], [10, 25, 50, 100]],
        order: [inicial],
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
            const ordem = data.order && data.order[0] ? data.order[0] : { column: inicial[0], dir: inicial[1] };
            api_get("/contabil_faturamento_detalhado", {
                offset: data.start,
                limit: data.length,
                ordem: JSON.stringify([{ campo: ordenacao[ordem.column] || "data", ordem: ordem.dir }]),
                ...getFiltros(),
            })
                .then((response) => {
                    if (typeof response === "string") throw new Error(response);
                    const lista = response && Array.isArray(response.data) ? response.data : [];
                    const total = response && response.total ? parseInt(response.total, 10) : 0;
                    lista.forEach((r) => registros.set(String(r.codigo), r));
                    callback({
                        draw: data.draw,
                        recordsTotal: total,
                        recordsFiltered: total,
                        data: lista.map((r) => [r.codigo, ...colunas.map((c) => desenharCelula(c, r)), colunaAcoes(r)]),
                    });
                    if (aoCarregar) aoCarregar(total, (response && response.totais) || {});
                })
                .catch((erro) => {
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    if (aoCarregar) aoCarregar(0, null);
                    console.error(erro);
                    toastr["error"]("Não foi possível carregar as notas. Confira os filtros e tente de novo.");
                });
        },
    });
    tabela.one("draw", () => {
        const fontes = document.fonts ? document.fonts.ready : Promise.resolve();
        fontes.then(() => requestAnimationFrame(() => tabela.columns.adjust().responsive.recalc()));
    });
    return { tabela, ordenacao };
}

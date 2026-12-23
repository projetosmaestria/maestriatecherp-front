import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";
import { escapar, moeda, botaoMaisAcoes } from "../../../helpers/acoes_registro.js";
import { API, mesBr } from "../../sped_contributions/utils/formato.js";
import { itensMenu, ROTA } from "./acoes.js";

/* Grid dos lançamentos do PIS/COFINS: colunas escolhidas pelo usuário (GET /grid_preferencia/contabil_sped_contribuicoes_lancamentos). */

export const registros = new Map(); // lançamentos já carregados, para o menu "Mais ações" e a prévia

// Desenho das colunas próprias da tela (tipos do catálogo da API); as demais usam formatarValor()
const DESENHOS = {
    lancamento: (r) => `<div class="grid-titulo">${escapar(r.descricao)}</div><div class="grid-subtitulo">${escapar(r.tipo_nome)}${r.sinal ? (r.sinal === "REDUCAO" ? ", redução" : ", acréscimo") : ""}</div><div class="grid-subtitulo d-md-none">PIS ${moeda(r.valor_pis)} · COFINS ${moeda(r.valor_cofins)}</div>`,
    mes: (r, c) => `<span class="grid-numero">${escapar(mesBr(r[c.dado]) || "—")}</span>${c.coluna === "competencia" && r.competencia_fim ? `<div class="grid-subtitulo">até ${escapar(mesBr(r.competencia_fim))}</div>` : ""}`,
    codigo: (r) => `<span class="grid-numero">${escapar(r.codigo)}</span>`,
};
const PRIORIDADE = { descricao: 1, competencia: 3, pis: 4, cofins: 5, valor: 6 };
const DIREITA = new Set(["moeda", "quantidade"]);
const SEM_QUEBRA = new Set(["mes", "data", "codigo"]);

const desenharCelula = (c, r) => (DESENHOS[c.tipo] ? DESENHOS[c.tipo](r, c) : formatarValor(c, r[c.dado]));

const colunaAcoes = (r) => `
    <div class="btn-group">
        <a href="${window.base_url || ""}/${ROTA}/view/${encodeURIComponent(r.codigo)}" class="btn btn-sm btn-light border">Ver</a>
        ${botaoMaisAcoes(itensMenu(r))}
    </div>`;

/** Cria a grid com as colunas escolhidas. Devolve { tabela, ordenacao } (índice da coluna -> campo de ordenação da API). */
export function criarListagem({ getFiltros, aoCarregar, colunas }) {
    $("#datatable-list-lancamentos-pc").html(`
        <table id="datatable-lancamentos-pc-lista" class="table grid-padrao">
            <thead><tr><th></th>${colunas.map((c) => `<th${DIREITA.has(c.tipo) ? ' class="text-right"' : ""}>${escapar(c.rotulo)}</th>`).join("")}<th></th></tr></thead>
            <tbody></tbody>
        </table>`);
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    const doMes = colunas.findIndex((c) => c.coluna === "competencia");
    const inicial = [Math.max(doMes, 0) + 1, "desc"];

    const tabela = $("#datatable-lancamentos-pc-lista").DataTable({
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
            api_get(`${API}/lancamentos`, {
                offset: data.start,
                limit: data.length,
                ordem: JSON.stringify([{ campo: ordenacao[ordem.column] || "competencia", ordem: ordem.dir }]),
                colunas: colunas.map((c) => c.coluna).join(","),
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
                .catch(() => {
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    toastr["error"]("Não foi possível carregar os lançamentos. Tente novamente.");
                });
        },
    });
    tabela.one("draw", () => {
        const fontes = document.fonts ? document.fonts.ready : Promise.resolve();
        fontes.then(() => requestAnimationFrame(() => tabela.columns.adjust().responsive.recalc()));
    });
    return { tabela, ordenacao };
}

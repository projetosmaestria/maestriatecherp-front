import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";
import { escapar, moeda, qtd, botaoMaisAcoes } from "../../../helpers/acoes_registro.js";
import { API, itensMenu, seloSituacao } from "./acoes.js";

/* Grid dos itens do estoque de abertura da CBS: colunas escolhidas pelo usuário (GET /grid_preferencia/contabil_sped_estoque_abertura). */

export const registros = new Map(); // itens já carregados, para o menu "Mais ações" e a prévia

// Desenho das colunas próprias da tela (tipos do catálogo da API); as demais usam formatarValor()
const DESENHOS = {
    produto: (r) => `<div class="grid-titulo">${escapar(r.produto_nome)}</div><div class="grid-subtitulo">Cód. ${escapar(r.produto)}${r.ncm ? ` · NCM ${escapar(r.ncm)}` : ""} · empresa ${escapar(r.filial)}${r.origem_compra === "IMPORTACAO" ? " · importado" : ""}</div>
        <div class="grid-subtitulo d-md-none">${qtd(r.quantidade)} un. · base ${moeda(r.valor_base)}</div>`,
    direito: (r) => `<div>${escapar(r.descricao_nome)}</div>${r.motivo_nome ? `<div class="grid-subtitulo">${r.valor_base > 0 ? `${moeda(r.valor_sem_direito)} sem direito: ` : ""}${escapar(r.motivo_nome)}</div>` : ""}`,
    situacao_item: (r) => seloSituacao(r),
};
const PRIORIDADE = { produto: 1, situacao: 3, valor_base: 4, valor_estoque: 5, descricao_estoque: 6, quantidade: 7 };
const DIREITA = new Set(["moeda", "quantidade"]);
const desenharCelula = (c, r) => (DESENHOS[c.tipo] ? DESENHOS[c.tipo](r) : formatarValor(c, r[c.dado]));

const colunaAcoes = (r, fechado) => `
    <div class="btn-group">
        <button type="button" class="btn btn-sm btn-light border" data-ver-item="${escapar(r.codigo)}">Ver</button>
        ${botaoMaisAcoes(itensMenu(r, fechado))}
    </div>`;

/** Cria a grid com as colunas escolhidas. Devolve { tabela, ordenacao } (índice da coluna -> campo de ordenação da API). */
export function criarListagem({ getFiltros, aoCarregar, colunas, fechado }) {
    $("#datatable-list-estoque-abertura").html(`
        <table id="datatable-estoque-abertura-lista" class="table grid-padrao">
            <thead><tr><th></th>${colunas.map((c) => `<th${DIREITA.has(c.tipo) ? ' class="text-right"' : ""}>${escapar(c.rotulo)}</th>`).join("")}<th></th></tr></thead>
            <tbody></tbody>
        </table>`);
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    const inicial = [Math.max(colunas.findIndex((c) => c.coluna === "produto"), 0) + 1, "asc"];

    const tabela = $("#datatable-estoque-abertura-lista").DataTable({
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
            ...colunas.map((c, i) => ({ targets: i + 1, orderable: !!c.ordem, responsivePriority: prioridadeColuna(PRIORIDADE, c, i), className: DIREITA.has(c.tipo) ? "text-right text-nowrap" : c.tipo === "situacao_item" ? "text-nowrap" : "" })),
            { targets: colunas.length + 1, orderable: false, responsivePriority: 2, className: "text-right text-nowrap" },
        ],
        select: { style: "multi", selector: "td:first-child" },
        ajax: (data, callback) => {
            const vazio = { draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] };
            const filtros = getFiltros();
            if (!filtros.filial) { callback(vazio); if (aoCarregar) aoCarregar(0, {}); return; }
            const ordem = data.order && data.order[0] ? data.order[0] : { column: inicial[0], dir: inicial[1] };
            api_get(API, { offset: data.start, limit: data.length, ordem: JSON.stringify([{ campo: ordenacao[ordem.column] || "produto", ordem: ordem.dir }]), ...filtros })
                .then((response) => {
                    if (!response || !Array.isArray(response.data)) throw new Error("resposta inválida");
                    // Trocou de CNPJ enquanto a lista vinha: a carga nova já está a caminho
                    if (getFiltros().filial !== filtros.filial) return callback(vazio);
                    const total = Number(response.total) || 0;
                    response.data.forEach((r) => registros.set(String(r.codigo), r));
                    callback({ draw: data.draw, recordsTotal: total, recordsFiltered: total, data: response.data.map((r) => [r.codigo, ...colunas.map((c) => desenharCelula(c, r)), colunaAcoes(r, fechado())]) });
                    if (aoCarregar) aoCarregar(total, response.totais || {});
                })
                .catch(() => {
                    callback(vazio);
                    toastr["error"]("Não foi possível carregar os itens. Tente novamente.");
                });
        },
    });
    tabela.one("draw", () => {
        const fontes = document.fonts ? document.fonts.ready : Promise.resolve();
        fontes.then(() => requestAnimationFrame(() => tabela.columns.adjust().responsive.recalc()));
    });
    return { tabela, ordenacao };
}

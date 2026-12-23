import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";
import { escapar, botaoMaisAcoes } from "../../../helpers/acoes_registro.js";
import { itensMenu, mesBr } from "./acoes.js";

/* Grid de Contábil e Escrita > SPED > Ressarcimento de ST: colunas escolhidas pelo usuário (GET /grid_preferencia/contabil_ressarcimento_st). */

export const registros = new Map(); // apurações já carregadas, para o menu "Mais ações", a prévia e as ações em lote

const CORES = { DESATUALIZADA: "info", PENDENTE: "warning", PRONTA: "success", FECHADA: "dark" };
const TITULOS = {
    DESATUALIZADA: "Um mês anterior ou uma compra mudou depois do cálculo", PENDENTE: "Há itens sem o valor do ST ou sem quantidade nas compras",
    PRONTA: "Todos os itens calculados", FECHADA: "Valor travado",
};
export const seloSituacao = (r) => `<span class="badge badge-${CORES[r.situacao] || "secondary"}" title="${TITULOS[r.situacao] || ""}">${escapar(r.situacao_nome)}</span>`;

// Desenho das colunas próprias da tela (tipos do catálogo da API); as demais usam formatarValor()
const DESENHOS = {
    periodo: (r) => `<div class="grid-titulo">${escapar(mesBr(r.periodo))}</div><div class="grid-subtitulo d-md-none">${escapar(r.situacao_nome)}</div>`,
    situacao: seloSituacao,
    contagem: (r, c) => `<span class="grid-numero">${(Number(r[c.dado]) || 0).toLocaleString("pt-BR")}</span>`,
};
const PRIORIDADE = { periodo: 1, situacao: 3, valor_total: 4, pendentes: 5, empresa: 6 };
const DIREITA = new Set(["moeda", "quantidade", "contagem"]);
const SEM_QUEBRA = new Set(["situacao", "periodo", "data"]);

const desenharCelula = (c, r) => (DESENHOS[c.tipo] ? DESENHOS[c.tipo](r, c) : formatarValor(c, r[c.dado]));

const colunaAcoes = (r) => `
    <div class="btn-group">
        <a href="${window.base_url || ""}/accounting/ressarcimento_st/view/${encodeURIComponent(r.codigo)}" class="btn btn-sm btn-light border">Ver</a>
        ${botaoMaisAcoes(itensMenu(r))}
    </div>`;

/** Cria a grid com as colunas escolhidas. Devolve { tabela, ordenacao } (índice da coluna -> campo de ordenação da API). */
export function criarListagem({ getFiltros, aoCarregar, colunas }) {
    $("#datatable-list-ressarcimento").html(`
        <table id="datatable-ressarcimento-lista" class="table grid-padrao">
            <thead><tr><th></th>${colunas.map((c) => `<th${DIREITA.has(c.tipo) ? ' class="text-right"' : ""}>${escapar(c.rotulo)}</th>`).join("")}<th></th></tr></thead>
            <tbody></tbody>
        </table>`);
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    const doMes = colunas.findIndex((c) => c.coluna === "periodo");
    const inicial = [Math.max(doMes, 0) + 1, "desc"];

    const tabela = $("#datatable-ressarcimento-lista").DataTable({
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
            api_get("/contabil_ressarcimento_st/", {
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
                    toastr["error"]("Não foi possível carregar as apurações. Tente novamente.");
                });
        },
    });
    tabela.one("draw", () => {
        const fontes = document.fonts ? document.fonts.ready : Promise.resolve();
        fontes.then(() => requestAnimationFrame(() => tabela.columns.adjust().responsive.recalc()));
    });
    return { tabela, ordenacao };
}

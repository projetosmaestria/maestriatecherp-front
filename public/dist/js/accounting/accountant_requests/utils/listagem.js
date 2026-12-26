import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";
import { escapar, dataBr, botaoMaisAcoes } from "../../../helpers/acoes_registro.js";
import { API, ROTA, itensMenu, selo, aguardando, prazo, corPrazo } from "./acoes.js";

/* Grid das pendências: colunas escolhidas pelo usuário (GET /grid_preferencia/contador_pendencia). */

export const registros = new Map(); // pendências já carregadas, para o menu "Mais ações" e a prévia

// Desenho das colunas próprias da tela (tipos do catálogo da API); as demais usam formatarValor()
const DESENHOS = {
    pendencia: (r) => `<div class="grid-titulo">${escapar(r.titulo)}</div><div class="grid-subtitulo">${r.lado === "CONTADOR" ? "pedido do contador" : "pedido da empresa"}${r.mensagens > 1 ? ` · ${r.mensagens} mensagens` : ""}</div><div class="grid-subtitulo d-md-none ${corPrazo(r)}">${prazo(r)}</div>`,
    prazo: (r) => (r.prazo ? `<span class="grid-numero">${dataBr(r.prazo)}</span>${prazo(r) ? `<div class="grid-subtitulo ${corPrazo(r)}">${prazo(r)}</div>` : ""}` : "—"),
    vez: (r) => aguardando(r) || "—",
    situacao_pendencia: (r) => selo(r),
    codigo: (r) => `<span class="grid-numero">${escapar(r.codigo)}</span>`,
};
const PRIORIDADE = { titulo: 1, vez: 3, situacao: 4, prazo: 5, movimento: 6 };
const DIREITA = new Set(["quantidade"]);
const SEM_QUEBRA = new Set(["data", "prazo", "vez", "situacao_pendencia", "codigo"]);

const desenharCelula = (c, r) => (DESENHOS[c.tipo] ? DESENHOS[c.tipo](r, c) : formatarValor(c, r[c.dado]));

const colunaAcoes = (r) => `
    <div class="btn-group">
        <a href="${window.base_url || ""}/${ROTA}/view/${encodeURIComponent(r.codigo)}" class="btn btn-sm btn-light border">Ver</a>
        ${botaoMaisAcoes(itensMenu(r))}
    </div>`;

/** Cria a grid com as colunas escolhidas. Devolve { tabela, ordenacao } (índice da coluna -> campo de ordenação da API). */
export function criarListagem({ getFiltros, aoCarregar, colunas }) {
    $("#datatable-list-pendencias").html(`
        <table id="datatable-pendencias-lista" class="table grid-padrao">
            <thead><tr><th></th>${colunas.map((c) => `<th${DIREITA.has(c.tipo) ? ' class="text-right"' : ""}>${escapar(c.rotulo)}</th>`).join("")}<th></th></tr></thead>
            <tbody></tbody>
        </table>`);
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    const movimento = colunas.findIndex((c) => c.coluna === "movimento"); // fora da grid: a API já traz as últimas primeiro

    const tabela = $("#datatable-pendencias-lista").DataTable({
        responsive: true,
        autoWidth: false,
        processing: true,
        serverSide: true,
        searching: false,
        pageLength: 25,
        lengthMenu: [[10, 25, 50, 100], [10, 25, 50, 100]],
        order: movimento < 0 ? [] : [[movimento + 1, "desc"]],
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
            const ordem = data.order && data.order[0];
            api_get(API, {
                offset: data.start,
                limit: data.length,
                ordem: JSON.stringify([ordem ? { campo: ordenacao[ordem.column], ordem: ordem.dir } : { campo: "movimento", ordem: "desc" }]),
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
                    toastr["error"]("Não foi possível carregar as pendências. Tente novamente.");
                });
        },
    });
    tabela.one("draw", () => {
        const fontes = document.fonts ? document.fonts.ready : Promise.resolve();
        fontes.then(() => requestAnimationFrame(() => tabela.columns.adjust().responsive.recalc()));
    });
    return { tabela, ordenacao };
}

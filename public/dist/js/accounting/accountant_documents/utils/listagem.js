import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";
import { escapar, dataBr, botaoMaisAcoes } from "../../../helpers/acoes_registro.js";
import { mesBr } from "../../utils/mes.js";
import { API, ROTA, itensMenu, selo, vencimento, corValidade } from "./acoes.js";

/* Grid dos documentos: colunas escolhidas pelo usuário (GET /grid_preferencia/contador_documento). */

export const registros = new Map(); // documentos já carregados, para o menu "Mais ações" e a prévia

// Desenho das colunas próprias da tela (tipos do catálogo da API); as demais usam formatarValor()
const DESENHOS = {
    documento: (r) => `<div class="grid-titulo">${escapar(r.titulo)}</div><div class="grid-subtitulo">enviado ${r.lado === "CONTADOR" ? "pelo contador" : "pela empresa"}${r.arquivos > 1 ? ` · ${r.arquivos} arquivos` : ""}</div><div class="grid-subtitulo d-md-none ${corValidade(r)}">${vencimento(r)}</div>`,
    mes: (r) => (r.mes ? `<span class="grid-numero">${mesBr(r.mes)}</span>` : "—"),
    validade: (r) => (r.validade ? `<span class="grid-numero">${dataBr(r.validade)}</span>${vencimento(r) ? `<div class="grid-subtitulo ${corValidade(r)}">${vencimento(r)}</div>` : ""}` : "—"),
    situacao_validade: (r) => selo(r) || "—",
    codigo: (r) => `<span class="grid-numero">${escapar(r.codigo)}</span>`,
};
const PRIORIDADE = { titulo: 1, validade: 3, categoria: 4, mes: 5, envio: 6 };
const DIREITA = new Set(["quantidade"]);
const SEM_QUEBRA = new Set(["data", "mes", "validade", "situacao_validade", "codigo"]);

const desenharCelula = (c, r) => (DESENHOS[c.tipo] ? DESENHOS[c.tipo](r, c) : formatarValor(c, r[c.dado]));

const colunaAcoes = (r) => `
    <div class="btn-group">
        <a href="${window.base_url || ""}/${ROTA}/view/${encodeURIComponent(r.codigo)}" class="btn btn-sm btn-light border">Ver</a>
        ${botaoMaisAcoes(itensMenu(r))}
    </div>`;

/** Cria a grid com as colunas escolhidas. Devolve { tabela, ordenacao } (índice da coluna -> campo de ordenação da API). */
export function criarListagem({ getFiltros, aoCarregar, colunas }) {
    $("#datatable-list-documentos").html(`
        <table id="datatable-documentos-lista" class="table grid-padrao">
            <thead><tr><th></th>${colunas.map((c) => `<th${DIREITA.has(c.tipo) ? ' class="text-right"' : ""}>${escapar(c.rotulo)}</th>`).join("")}<th></th></tr></thead>
            <tbody></tbody>
        </table>`);
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    const envio = colunas.findIndex((c) => c.coluna === "envio"); // fora da grid: a API já traz os últimos primeiro

    const tabela = $("#datatable-documentos-lista").DataTable({
        responsive: true,
        autoWidth: false,
        processing: true,
        serverSide: true,
        searching: false,
        pageLength: 25,
        lengthMenu: [[10, 25, 50, 100], [10, 25, 50, 100]],
        order: envio < 0 ? [] : [[envio + 1, "desc"]],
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
                ordem: JSON.stringify([ordem ? { campo: ordenacao[ordem.column], ordem: ordem.dir } : { campo: "envio", ordem: "desc" }]),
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
                    toastr["error"]("Não foi possível carregar os documentos. Tente novamente.");
                });
        },
    });
    tabela.one("draw", () => {
        const fontes = document.fonts ? document.fonts.ready : Promise.resolve();
        fontes.then(() => requestAnimationFrame(() => tabela.columns.adjust().responsive.recalc()));
    });
    return { tabela, ordenacao };
}

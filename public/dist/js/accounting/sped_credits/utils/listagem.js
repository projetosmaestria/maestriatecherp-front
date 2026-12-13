import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";
import { escapar } from "../../../helpers/acoes_registro.js";
import { linkPermitido } from "../../../helpers/permissao.js";

/*
 * Grid de Contábil e Escrita > SPED > Créditos de ICMS, ICMS ST e IPI: colunas escolhidas pelo usuário
 * (GET /grid_preferencia/contabil_sped_creditos). O clique na linha abre a regra.
 */

const simNao = (v, titulo) => (v === "S"
    ? `<span class="badge badge-success" title="${escapar(titulo)}: credita">Sim</span>`
    : `<span class="badge badge-light border" title="${escapar(titulo)}: não credita">Não</span>`);

// Desenho das colunas próprias da tela (tipos do catálogo da API); as demais usam formatarValor()
const DESENHOS = {
    transacao: (r) => `<div class="grid-titulo">${escapar(r.transacao_nome)}</div><div class="grid-subtitulo">${escapar(r.empresa)}</div>`,
    serie: (r) => `<div>${escapar(r.serie_nome)}</div>${r.modelo ? `<div class="grid-subtitulo">Modelo ${escapar(r.modelo)}</div>` : ""}`,
    cfop: (r) => `<span class="grid-numero">${escapar(r.cfop)}</span>${r.cfop_descricao ? `<div class="grid-subtitulo">${escapar(r.cfop_descricao)}</div>` : ""}`,
    sn: (r, c) => (["creditar_icms", "creditar_icmsst", "creditar_ipi"].includes(c.coluna)
        ? simNao(r[c.dado], c.rotulo)
        : formatarValor(c, r[c.dado])),
    conferencia: (r) => (r.fora_da_transacao === "S"
        ? `<span class="badge badge-warning" title="${escapar([!r.serie_na_transacao ? "A série não está mais na transação." : "", !r.cfop_na_transacao ? "O CFOP não está mais na transação." : ""].filter(Boolean).join(" "))}">Conferir</span>`
        : '<span class="grid-subtitulo">Confere</span>'),
    contagem: (r, c) => ((Number(r[c.dado]) || 0) ? `<span class="grid-numero">${Number(r[c.dado]).toLocaleString("pt-BR")}</span>` : '<span class="grid-subtitulo">Nenhuma</span>'),
    codigo: (r) => `<span class="grid-numero">${escapar(r.numero)}</span>`,
};
const PRIORIDADE = { transacao: 1, cfop: 4, creditar_icms: 5, serie: 6 };
const DIREITA = new Set(["moeda", "quantidade", "contagem"]);
const SEM_QUEBRA = new Set(["sn", "conferencia", "codigo"]);

const desenharCelula = (c, r) => (DESENHOS[c.tipo] ? DESENHOS[c.tipo](r, c) : formatarValor(c, r[c.dado]));

function colunaAcoes(r) {
    const base = window.base_url || "";
    return `
        <div class="btn-group">
            <a href="${base}/accounting/sped_credits/view/${encodeURIComponent(r.codigo)}" class="btn btn-sm btn-light border">Ver</a>
            <a ${linkPermitido(`${base}/accounting/sped_credits/edit/${encodeURIComponent(r.codigo)}`, "alterar")} class="btn btn-sm btn-light border" title="Editar"><i class="fas fa-pen"></i></a>
        </div>`;
}

/** Cria a grid com as colunas escolhidas. Devolve { tabela, ordenacao } (índice da coluna -> campo de ordenação da API). */
export function criarListagem({ getFiltros, aoCarregar, colunas }) {
    $("#datatable-list-creditos").html(`
        <table id="datatable-creditos-lista" class="table grid-padrao">
            <thead><tr><th></th>${colunas.map((c) => `<th${DIREITA.has(c.tipo) ? ' class="text-right"' : ""}>${escapar(c.rotulo)}</th>`).join("")}<th></th></tr></thead>
            <tbody></tbody>
        </table>`);
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    const colunaInicial = Math.max(colunas.findIndex((c) => c.coluna === "transacao"), 0) + 1;

    const tabela = $("#datatable-creditos-lista").DataTable({
        responsive: true,
        autoWidth: false,
        processing: true,
        serverSide: true,
        searching: false,
        pageLength: 25,
        lengthMenu: [[10, 25, 50, 100], [10, 25, 50, 100]],
        order: [[colunaInicial, "asc"]],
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
            const ordem = data.order && data.order[0] ? data.order[0] : { column: colunaInicial, dir: "asc" };
            api_get("/contabil_sped_creditos/", {
                offset: data.start,
                limit: data.length,
                ordem: JSON.stringify([{ campo: ordenacao[ordem.column] || "transacao", ordem: ordem.dir }]),
                colunas: colunas.map((c) => c.coluna).join(","),
                ...getFiltros(),
            })
                .then((response) => {
                    if (typeof response === "string") throw new Error(response);
                    const lista = response && Array.isArray(response.data) ? response.data : [];
                    const total = response && response.total ? parseInt(response.total, 10) : 0;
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
                    toastr["error"]("Não foi possível carregar as regras de crédito. Tente novamente.");
                });
        },
    });
    tabela.one("draw", () => {
        const fontes = document.fonts ? document.fonts.ready : Promise.resolve();
        fontes.then(() => requestAnimationFrame(() => tabela.columns.adjust().responsive.recalc()));
    });
    return { tabela, ordenacao };
}

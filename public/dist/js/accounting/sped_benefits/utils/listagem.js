import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";
import { escapar } from "../../../helpers/acoes_registro.js";
import { linkPermitido } from "../../../helpers/permissao.js";

/*
 * Grid de Contábil e Escrita > SPED > Indicador de benefício: colunas escolhidas pelo usuário
 * (GET /grid_preferencia/contabil_sped_beneficio). O clique na linha abre o código de ajuste.
 */

const COR_INDICADOR = { 0: "badge-light border", 1: "badge-info", 2: "badge-info", 3: "badge-info", 9: "badge-warning" };
const dataHora = (v) => (/^\d{4}-\d{2}-\d{2}/.test(String(v || "")) ? `${String(v).slice(0, 10).split("-").reverse().join("/")} ${String(v).slice(11, 16)}` : "");

const DESENHOS = {
    ajuste: (r) => `<div class="grid-titulo grid-numero">${escapar(r.cod_aj)}</div>${r.descricao ? `<div class="grid-subtitulo">${escapar(r.descricao)}</div>` : ""}`,
    indicador: (r) => `<span class="badge ${COR_INDICADOR[r.indicador] || "badge-light border"}" title="${escapar(r.indicador_nome)}">${escapar(r.indicador)}</span>
        <span class="grid-subtitulo d-none d-xl-inline">${escapar(String(r.indicador_nome || "").replace(/^\d+ - /, ""))}</span>`,
    data: (r, c) => (r[c.dado] ? `<span class="text-nowrap">${dataHora(r[c.dado])}</span>` : '<span class="grid-subtitulo">—</span>'),
};
const PRIORIDADE = { cod_aj: 1, indicador: 4, uf: 5 };
const SEM_QUEBRA = new Set(["indicador", "data"]);

const desenharCelula = (c, r) => (DESENHOS[c.tipo] ? DESENHOS[c.tipo](r, c) : formatarValor(c, r[c.dado]));

function colunaAcoes(r) {
    const base = window.base_url || "";
    return `
        <div class="btn-group">
            <a href="${base}/accounting/sped_benefits/view/${encodeURIComponent(r.codigo)}" class="btn btn-sm btn-light border">Ver</a>
            <a ${linkPermitido(`${base}/accounting/sped_benefits/edit/${encodeURIComponent(r.codigo)}`, "alterar")} class="btn btn-sm btn-light border" title="Editar"><i class="fas fa-pen"></i></a>
        </div>`;
}

/**
 * Cria a grid com as colunas escolhidas. Devolve { tabela, ordenacao }. aoErro(mensagem) recebe o 409 da API quando o
 * banco ainda não tem a tabela do indicador (versão 4.4.0.9 do Maestria ERP).
 */
export function criarListagem({ getFiltros, aoCarregar, aoErro, colunas }) {
    $("#datatable-list-beneficio").html(`
        <table id="datatable-beneficio-lista" class="table grid-padrao">
            <thead><tr><th></th>${colunas.map((c) => `<th>${escapar(c.rotulo)}</th>`).join("")}<th></th></tr></thead>
            <tbody></tbody>
        </table>`);
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    const colunaInicial = Math.max(colunas.findIndex((c) => c.coluna === "cod_aj"), 0) + 1;

    const tabela = $("#datatable-beneficio-lista").DataTable({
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
                className: SEM_QUEBRA.has(c.tipo) ? "text-nowrap" : "",
            })),
            { targets: colunas.length + 1, orderable: false, responsivePriority: 2, className: "text-right text-nowrap" },
        ],
        select: { style: "multi", selector: "td:first-child" },
        ajax: (data, callback) => {
            const ordem = data.order && data.order[0] ? data.order[0] : { column: colunaInicial, dir: "asc" };
            const params = new URLSearchParams({
                offset: data.start,
                limit: data.length,
                ordem: JSON.stringify([{ campo: ordenacao[ordem.column] || "cod_aj", ordem: ordem.dir }]),
                colunas: colunas.map((c) => c.coluna).join(","),
                ...getFiltros(),
            });
            // api_requisicao (e não api_get) para receber a mensagem do 409 (tabela ainda não criada no banco)
            api_requisicao("GET", `/contabil_sped_beneficio/?${params}`).then((r) => {
                if (!r.ok) {
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    if (aoErro) aoErro(r);
                    return;
                }
                const lista = Array.isArray(r.dados && r.dados.data) ? r.dados.data : [];
                const total = Number(r.dados && r.dados.total) || 0;
                callback({
                    draw: data.draw,
                    recordsTotal: total,
                    recordsFiltered: total,
                    data: lista.map((x) => [x.codigo, ...colunas.map((c) => desenharCelula(c, x)), colunaAcoes(x)]),
                });
                if (aoCarregar) aoCarregar(total);
            });
        },
    });
    tabela.one("draw", () => {
        const fontes = document.fonts ? document.fonts.ready : Promise.resolve();
        fontes.then(() => requestAnimationFrame(() => tabela.columns.adjust().responsive.recalc()));
    });
    return { tabela, ordenacao };
}

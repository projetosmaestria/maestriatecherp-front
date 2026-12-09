import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";
import { botaoMaisAcoes } from "../../../helpers/acoes_registro.js";
import { itensMenu } from "./acoes.js";

function escapar(texto) {
    return String(texto ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

function quantidade(qtd) {
    const n = Number(qtd) || 0;
    return n ? `<span class="grid-numero">${n.toLocaleString("pt-BR")}</span>` : '<span class="grid-subtitulo">Nenhum</span>';
}

function colunaAcoes(r) {
    const base = window.base_url || "";
    // Competência encerrada não é alterada (estorne o encerramento antes): o lápis explica em vez de abrir
    const editar = r.situacao === "E"
        ? '<a href="#" class="btn btn-sm btn-light border" data-indisponivel="Competência encerrada não pode ser alterada. Estorne o encerramento antes (Mais ações)." title="Editar"><i class="fas fa-pen"></i></a>'
        : `<a href="${base}/accounting/competences/edit/${r.codigo}" class="btn btn-sm btn-light border" title="Editar"><i class="fas fa-pen"></i></a>`;
    return `
        <div class="btn-group">
            <a href="${base}/accounting/competences/view/${r.codigo}" class="btn btn-sm btn-light border">Ver</a>
            ${editar}
            ${botaoMaisAcoes(itensMenu(r))}
        </div>`;
}

// Desenho das colunas próprias da tela (pelo tipo do catálogo de GET /grid_preferencia/competencias_contabeis); as demais usam formatarValor()
const DESENHOS = {
    periodo: (r) => `<div class="grid-titulo">${escapar(r.mes_nome)} de ${escapar(r.exercicio)}</div><div class="grid-subtitulo grid-numero">${escapar(r.competencia)}</div>`,
    empresa: (r) => (r.filial
        ? `<div>${escapar(r.empresa_nome || "Empresa " + r.filial)}</div><div class="grid-subtitulo">Empresa ${escapar(r.filial)}</div>`
        : '<span class="badge badge-warning" title="Competência gravada sem empresa (rotinas antigas do desktop). Edite e escolha a empresa.">Sem empresa</span>'),
    situacao: (r) => (r.situacao === "E"
        ? '<span class="badge badge-success">Encerrada</span>'
        : `<span class="badge badge-light border">Aberta</span>${r.data_apuracao ? '<div class="grid-subtitulo">resultado apurado</div>' : ""}`),
    codigo: (r) => `<span class="grid-numero">${escapar(r.codigo)}</span>`,
    contagem: (r, c) => quantidade(r[c.dado]),
};
const PRIORIDADE = { periodo: 1, situacao: 4 };
const DIREITA = new Set(["moeda", "quantidade", "contagem"]);

function desenharCelula(c, r) {
    if (DESENHOS[c.tipo]) return DESENHOS[c.tipo](r, c);
    return formatarValor(c, r[c.dado]);
}

function htmlTabela(colunas) {
    return `
        <table id="datatable-competencias-lista" class="table grid-padrao">
            <thead>
                <tr>
                    <th></th>
                    ${colunas.map((c) => `<th${DIREITA.has(c.tipo) ? ' class="text-right"' : ""}>${escapar(c.rotulo)}</th>`).join("")}
                    <th></th>
                </tr>
            </thead>
            <tbody></tbody>
        </table>`;
}

/**
 * Cria a grid com as colunas escolhidas (metadados de GET /grid_preferencia/competencias_contabeis, na ordem).
 * Devolve { tabela, ordenacao } — ordenacao: índice da coluna -> campo de ordenação da API.
 */
function criarListagem({ getFiltros, aoCarregar, colunas }) {
    $("#datatable-list-competences").html(htmlTabela(colunas));
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    const ultima = colunas.length + 1;
    // Ordem inicial: o período mais recente primeiro
    const colunaInicial = Math.max(colunas.findIndex((c) => c.coluna === "periodo"), 0) + 1;

    const tabela = $("#datatable-competencias-lista").DataTable({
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
                className: DIREITA.has(c.tipo) ? "text-right text-nowrap" : ["codigo", "data", "periodo"].includes(c.tipo) ? "text-nowrap" : "",
            })),
            { targets: ultima, orderable: false, responsivePriority: 2, className: "text-right text-nowrap" },
        ],
        select: { style: "multi", selector: "td:first-child" },
        ajax: (data, callback) => {
            const ordem = data.order && data.order[0] ? data.order[0] : { column: colunaInicial, dir: "desc" };
            const params = {
                offset: data.start,
                limit: data.length,
                ordem: JSON.stringify([{ campo: ordenacao[ordem.column] || "periodo", ordem: ordem.dir }]),
                colunas: colunas.map((c) => c.coluna).join(","),
                ...getFiltros(),
            };

            api_get("/competencia/", params)
                .then((response) => {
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
                    toastr["error"]("Não foi possível carregar as competências. Tente novamente.");
                });
        },
    });
    // O Responsive mede as colunas no primeiro desenho, às vezes antes de a fonte da tela carregar; em ~820px a grid
    // passava da borda do card. Mede de novo depois do primeiro desenho com a fonte pronta.
    tabela.one("draw", () => {
        const fontes = document.fonts ? document.fonts.ready : Promise.resolve();
        fontes.then(() => requestAnimationFrame(() => tabela.columns.adjust().responsive.recalc()));
    });
    return { tabela, ordenacao };
}

export { criarListagem };

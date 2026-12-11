import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";
import { botaoMaisAcoes } from "../../../helpers/acoes_registro.js";
import { menuAcoes } from "./acoes.js";
import { escapar, qtd, dataHoraBr, seloSituacao, barraProgresso, textoAlcance } from "./comum.js";

/*
 * Grid de Compra e Estoque > Estoque > Balanços, com as colunas escolhidas pelo usuário (GET /grid_preferencia/balancos).
 * Os registros da página ficam em `registros` (nº do balanço -> linha da API), usados pela prévia e pelo "Mais ações".
 */

export const registros = new Map();

function colunaAcoes(r) {
    return `
        <div class="btn-group">
            <button type="button" class="btn btn-sm btn-light border btn-ver-balanco" data-codigo="${escapar(r.codigo)}">Ver</button>
            ${botaoMaisAcoes(menuAcoes(r))}
        </div>`;
}

// Desenho das colunas próprias da tela (pela chave ou pelo tipo do catálogo); as demais usam formatarValor()
const DESENHOS = {
    setor: (r) => `<div class="grid-titulo">${escapar(r.setor_nome || r.setor)}</div><div class="grid-subtitulo">${escapar(textoAlcance(r))}</div>`,
    abertura: (r) => `<span class="grid-numero">${dataHoraBr(r.abertura)}</span>`,
    encerramento: (r) => (r.encerramento ? `<span class="grid-numero">${dataHoraBr(r.encerramento)}</span>` : '<span class="grid-subtitulo">—</span>'),
    previsao: (r) => (r.previsao ? `<span class="grid-numero">${dataHoraBr(r.previsao)}</span>` : '<span class="grid-subtitulo">—</span>'),
    progresso: (r) => barraProgresso(r),
    divergentes: (r) => (Number(r.divergentes) ? `<span class="badge badge-warning">${qtd(r.divergentes, 0)}</span>` : '<span class="grid-subtitulo">—</span>'),
    situacao: (r) => seloSituacao(r),
    percentual: (r) => `<span class="grid-numero">${qtd(r.percentual, 1)}%</span>`,
};
const PRIORIDADE = { codigo: 1, setor: 2, situacao: 3, progresso: 4, abertura: 5 };
const DIREITA = new Set(["moeda", "quantidade", "numero"]);

function desenharCelula(c, r) {
    if (DESENHOS[c.coluna]) return DESENHOS[c.coluna](r);
    return formatarValor(c, r[c.dado]);
}

function htmlTabela(colunas) {
    return `
        <table id="datatable-balancos-lista" class="table grid-padrao">
            <thead>
                <tr>
                    <th></th>
                    ${colunas.map((c) => `<th${DIREITA.has(c.tipo) && c.coluna !== "codigo" ? ' class="text-right"' : ""}>${escapar(c.rotulo)}</th>`).join("")}
                    <th></th>
                </tr>
            </thead>
            <tbody></tbody>
        </table>`;
}

/**
 * Cria a grid com as colunas escolhidas. Devolve { tabela, ordenacao } — ordenacao: índice da coluna -> campo da API.
 * Ordem inicial: os abertos primeiro e, depois, do mais recente para o mais antigo (ordem padrão da API).
 */
export function criarListagem({ getFiltros, aoCarregar, colunas }) {
    $("#grid-lista").html(htmlTabela(colunas));
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    const ultima = colunas.length + 1;

    const tabela = $("#datatable-balancos-lista").DataTable({
        responsive: true,
        autoWidth: false,
        processing: true,
        serverSide: true,
        searching: false,
        pageLength: 25,
        lengthMenu: [[10, 25, 50, 100], [10, 25, 50, 100]],
        order: [],
        language: IDIOMA_DATATABLE,
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: [
            { targets: 0, orderable: false, checkboxes: { selectRow: true }, responsivePriority: 3 },
            ...colunas.map((c, i) => ({
                targets: i + 1,
                orderable: !!c.ordem,
                responsivePriority: prioridadeColuna(PRIORIDADE, c, i),
                className: DIREITA.has(c.tipo) && c.coluna !== "codigo" ? "text-right text-nowrap" : ["abertura", "encerramento", "previsao"].includes(c.coluna) ? "text-nowrap" : "",
            })),
            { targets: ultima, orderable: false, responsivePriority: 2, className: "text-right text-nowrap" },
        ],
        select: { style: "multi", selector: "td:first-child" },
        ajax: (data, callback) => {
            const params = { offset: data.start, limit: data.length, colunas: colunas.map((c) => c.coluna).join(",") };
            const ordem = data.order && data.order[0];
            if (ordem && ordenacao[ordem.column]) params.ordem = JSON.stringify([{ campo: ordenacao[ordem.column], ordem: ordem.dir }]);
            Object.entries(getFiltros()).forEach(([k, v]) => { if (v !== "" && v !== undefined) params[k] = v; });

            api_get("/balanco/", params)
                .then((response) => {
                    if (typeof response === "string") throw new Error(response);
                    const lista = response && Array.isArray(response.data) ? response.data : [];
                    const total = response && response.total ? parseInt(response.total, 10) : 0;
                    registros.clear();
                    lista.forEach((r) => registros.set(String(r.codigo), r));
                    callback({
                        draw: data.draw,
                        recordsTotal: total,
                        recordsFiltered: total,
                        data: lista.map((r) => [r.codigo, ...colunas.map((c) => desenharCelula(c, r)), colunaAcoes(r)]),
                    });
                })
                .catch((erro) => {
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    const status = erro && erro.message ? (erro.message.match(/HTTP error: (\d+)/) || [])[1] : "";
                    toastr["error"](status === "403"
                        ? "Você não tem permissão para consultar os balanços (088.01)."
                        : status === "422" ? "O filtro avançado tem uma condição inválida. Revise o filtro." : "Não foi possível carregar os balanços. Tente novamente.");
                });
        },
    });
    if (aoCarregar) tabela.on("draw", () => aoCarregar(tabela.page.info().recordsDisplay));
    return { tabela, ordenacao };
}

import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";
import { botaoMaisAcoes, escapar, base } from "../../../helpers/acoes_registro.js";
import { menuAcoes } from "./acoes.js";

/*
 * Grid de Financeiro > Cenários, com as colunas escolhidas pelo usuário (GET /grid_preferencia/cenarios).
 * Os registros da página ficam em `registros` (código -> linha da API).
 */

export const registros = new Map();
const valor = (v) => (Number(v) || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Selos do cenário: teto de gastos e "todas as empresas". */
export function selosCenario(r) {
    return [
        r.teto_gastos === "S" ? '<span class="badge badge-warning">Teto de gastos</span>' : "",
        Number(r.filial) === 0 ? '<span class="badge badge-info">Todas as empresas</span>' : "",
    ].filter(Boolean).join(" ");
}

function colunaAcoes(r) {
    return `
        <div class="btn-group">
            <a href="${base()}/financial/scenarios/view/${r.codigo}" class="btn btn-sm btn-light border">Ver</a>
            ${botaoMaisAcoes(menuAcoes(r))}
        </div>`;
}

const DESENHOS = {
    cenario: (r) => {
        const sub = [r.projeto_texto && `Projeto ${r.projeto_texto}`, r.atividade_texto && `Atividade ${r.atividade_texto}`].filter(Boolean).map(escapar).join(" · ");
        return `<div class="grid-titulo">${escapar(r.nome) || "—"} ${r.teto_gastos === "S" ? '<span class="badge badge-warning">Teto</span>' : ""}</div>${sub ? `<div class="grid-subtitulo">${sub}</div>` : ""}`;
    },
};
const VALORES = {
    codigo: (r) => `<span class="grid-numero">${escapar(r.codigo)}</span>`,
    ano: (r) => `<span class="grid-numero">${escapar(r.ano)}</span>`,
    empresa: (r) => (Number(r.filial) === 0 ? '<span class="badge badge-info">Todas as empresas</span>' : escapar(r.empresa)),
    centro: (r) => escapar(r.centro_texto) || '<span class="grid-subtitulo">—</span>',
    resultado: (r) => {
        const v = Number(r.col_resultado) || 0;
        return `<span class="grid-numero font-weight-bold ${v < 0 ? "text-danger" : ""}">${valor(v)}</span>`;
    },
};
const PRIORIDADE = { nome: 1, ano: 4, resultado: 5, empresa: 6, codigo: 7, centro: 8 };
const DIREITA = new Set(["moeda", "quantidade"]);

function desenharCelula(c, r) {
    if (VALORES[c.coluna]) return VALORES[c.coluna](r);
    if (DESENHOS[c.tipo]) return DESENHOS[c.tipo](r);
    const v = c.dado ? r[c.dado] : r[`col_${c.coluna}`];
    if (c.tipo === "data" && (!v || String(v).startsWith("0000"))) return '<span class="grid-subtitulo">—</span>';
    return formatarValor(c, v);
}

function htmlTabela(colunas) {
    return `
        <table id="datatable-cenarios-lista" class="table grid-padrao">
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
 * Cria a grid com as colunas escolhidas. aoCarregar(total, resumo) recebe o resumo da API (quantidade e de teto).
 * Devolve { tabela, campoOrdem } — campoOrdem: índice da coluna da grid -> campo de ordenação da API.
 */
export function criarListagem({ getFiltros, aoCarregar, colunas }) {
    $("#grid-lista").html(htmlTabela(colunas));
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    const campoOrdem = (i) => ordenacao[i] || (colunas[i - 1] && colunas[i - 1].coluna) || "ano";
    const ultima = colunas.length + 1;
    // Do ano mais recente para o mais antigo
    const inicial = colunas.findIndex((c) => c.coluna === "ano") + 1 || colunas.findIndex((c) => c.coluna === "codigo") + 1 || 1;
    let ultimoResumo = null;

    const tabela = $("#datatable-cenarios-lista").DataTable({
        responsive: true,
        autoWidth: false,
        processing: true,
        serverSide: true,
        searching: false,
        pageLength: 25,
        lengthMenu: [[10, 25, 50, 100], [10, 25, 50, 100]],
        order: [[inicial, "desc"]],
        language: IDIOMA_DATATABLE,
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: [
            { targets: 0, orderable: false, checkboxes: { selectRow: true }, responsivePriority: 3 },
            ...colunas.map((c, i) => ({
                targets: i + 1,
                orderable: !!c.ordem || !!c.sql,
                responsivePriority: prioridadeColuna(PRIORIDADE, c, i),
                className: DIREITA.has(c.tipo) ? "text-right text-nowrap" : c.tipo === "data" ? "text-nowrap" : "",
            })),
            { targets: ultima, orderable: false, responsivePriority: 2, className: "text-right text-nowrap" },
        ],
        select: { style: "multi", selector: "td:first-child" },
        ajax: (data, callback) => {
            const ordem = data.order && data.order[0] ? data.order[0] : { column: inicial, dir: "desc" };
            const params = {
                offset: data.start,
                limit: data.length,
                ordem: JSON.stringify([{ campo: campoOrdem(ordem.column), ordem: ordem.dir }]),
                colunas: colunas.map((c) => c.coluna).join(","),
            };
            Object.entries(getFiltros()).forEach(([k, v]) => { if (v !== "" && v !== undefined) params[k] = v; });

            api_get("/cenario/", params)
                .then((response) => {
                    if (typeof response === "string") throw new Error(response);
                    const lista = response && Array.isArray(response.data) ? response.data : [];
                    const total = response && response.total ? parseInt(response.total, 10) : 0;
                    ultimoResumo = response && response.resumo ? response.resumo : null;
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
                    ultimoResumo = null;
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    const status = erro && erro.message ? (erro.message.match(/HTTP error: (\d+)/) || [])[1] : "";
                    toastr["error"](status === "403"
                        ? "Você não tem permissão para consultar os cenários (168.01)."
                        : status === "422" ? "O filtro avançado tem uma condição inválida. Revise o filtro." : "Não foi possível carregar os cenários. Tente novamente.");
                });
        },
    });
    if (aoCarregar) tabela.on("draw", () => aoCarregar(tabela.page.info().recordsDisplay, ultimoResumo));
    return { tabela, campoOrdem };
}

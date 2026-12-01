import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";
import { botaoMaisAcoes, escapar, dataBr } from "../../../helpers/acoes_registro.js";
import { itensMenu } from "./acoes.js";

/*
 * Grid da Consulta imposto de renda (uma ordem IRPF por linha), com as colunas escolhidas pelo usuário (catálogo de
 * GET /grid_preferencia/imposto_renda). Clique na linha abre a prévia (index.js); duplo clique ou Enter abre a ordem.
 * Como o desktop: o ano-calendário a partir do ano passado em destaque e os anteriores em cinza.
 */

const anoRecente = (ano) => Number(ano) >= new Date().getFullYear() - 1;

/** Data da última geração ou "Sem movimento". */
export function celulaGeracao(r) {
    if (!Number(r.qtd_linhas)) return '<span class="badge badge-light border">Sem movimento</span>';
    return `<div class="text-nowrap">${dataBr(r.ultima_geracao) || "—"}</div><div class="grid-subtitulo">${escapar(Number(r.qtd_linhas).toLocaleString("pt-BR"))} linha(s)</div>`;
}

function colunaAcoes(r) {
    return `
        <div class="btn-group">
            <button type="button" class="btn btn-sm btn-light border btn-ver-irpf" data-id="${escapar(r.id)}" title="Ver a prévia">Ver</button>
            ${botaoMaisAcoes(itensMenu(r))}
        </div>`;
}

// Desenho das colunas próprias da tela (pelo tipo do catálogo); as demais usam formatarValor()
const DESENHOS = {
    ordem: (r) => `<div class="grid-titulo grid-numero">${escapar(r.id)}</div><div class="grid-subtitulo">Exercício ${escapar(r.exercicio_ir)}</div>`,
    ano: (r) => (anoRecente(r.ano)
        ? `<span class="grid-titulo grid-numero text-danger">${escapar(r.ano)}</span>`
        : `<span class="grid-numero text-muted">${escapar(r.ano)}</span>`),
    empresa: (r) => `<div class="grid-titulo">${escapar(r.empresa_nome)}</div><div class="grid-subtitulo">Empresa ${escapar(r.filial)}</div>`,
    geracao: (r) => celulaGeracao(r),
};
// Colunas principais (1 a 3) são as últimas a ir para o "+"
const PRIORIDADE = { ordem: 1, ano: 2, empresa: 3 };
const DIREITA = new Set(["moeda", "quantidade", "numero"]);

function desenharCelula(c, r) {
    const desenho = DESENHOS[c.tipo];
    if (desenho) return desenho(r, c);
    return formatarValor(c, r[c.dado]);
}

function htmlTabela(colunas) {
    return `
        <table id="datatable-irpf-lista" class="table grid-padrao">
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
 * Cria a grid com as colunas escolhidas. Devolve { tabela, ordenacao } — ordenacao: índice da coluna -> campo da API.
 * aoCarregar({ total, totais }) recebe a quantidade e os totais; aoLinha(registro), cada linha.
 */
export function criarListagem({ getFiltros, aoCarregar, colunas, aoLinha }) {
    $("#datatable-list-irpf").html(htmlTabela(colunas));
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    const ultima = colunas.length + 1;
    // Como o desktop: o ano mais recente primeiro
    const colunaInicial = Math.max(colunas.findIndex((c) => c.coluna === "ano"), 0) + 1;

    const tabela = $("#datatable-irpf-lista").DataTable({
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
                orderable: !!c.ordem || !!c.sql,
                responsivePriority: prioridadeColuna(PRIORIDADE, c, i),
                className: DIREITA.has(c.tipo) ? "text-right text-nowrap" : ["data", "sn", "ordem", "ano"].includes(c.tipo) ? "text-nowrap" : "",
            })),
            { targets: ultima, orderable: false, responsivePriority: 2, className: "text-right text-nowrap" },
        ],
        select: { style: "multi", selector: "td:first-child" },
        createdRow: (row, data) => {
            const r = (tabela.__linhas || []).find((x) => String(x.id) === String(data[0]));
            if (r && !anoRecente(r.ano)) $(row).addClass("text-muted");
        },
        ajax: (data, callback) => {
            const ordem = data.order && data.order[0] ? data.order[0] : { column: colunaInicial, dir: "desc" };
            const coluna = colunas[ordem.column - 1];
            const params = {
                offset: data.start,
                limit: data.length,
                ordem: JSON.stringify([{ campo: ordenacao[ordem.column] || (coluna && coluna.coluna) || "ano", ordem: ordem.dir }]),
                colunas: colunas.map((c) => c.coluna).join(","),
                ...getFiltros(),
            };

            api_get("/imposto_renda/", params)
                .then((response) => {
                    const lista = response && Array.isArray(response.data) ? response.data : [];
                    const total = response && response.total ? parseInt(response.total, 10) : 0;
                    if (aoLinha) lista.forEach(aoLinha);
                    tabela.__linhas = lista;
                    callback({
                        draw: data.draw,
                        recordsTotal: total,
                        recordsFiltered: total,
                        data: lista.map((r) => [r.id, ...colunas.map((c) => desenharCelula(c, r)), colunaAcoes(r)]),
                    });
                    if (aoCarregar) aoCarregar({ total, totais: (response && response.totais) || {} });
                })
                .catch(() => {
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    toastr["error"]("Não foi possível carregar as ordens IRPF. Tente novamente.");
                });
        },
    });
    return { tabela, ordenacao };
}

import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";
import { botaoMaisAcoes, escapar, qtd, base } from "../../../helpers/acoes_registro.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { itensMenu, lembrar } from "./acoes.js";

/*
 * Grid da visão "Lista" de Operações/Apontamentos (GET /operacoes/painel/lista), como a consulta de operações do Maestria ERP
 * desktop, com as colunas escolhidas pelo usuário (catálogo em GET /grid_preferencia/ppcp_operacoes). A primeira coluna
 * tem a caixa de seleção (apontar selecionadas); a chave da linha é o código da operação (operacao_producao.ID).
 */

export const SITUACOES = {
    "NAO INICIADA": ["Não iniciada", "badge-secondary"],
    "EM ANDAMENTO": ["Em andamento", "badge-primary"],
    PAUSADA: ["Pausada", "badge-warning"],
    FINALIZADO: ["Finalizada", "badge-success"],
};

export const seloSituacao = (situacao) => {
    const [texto, classe] = SITUACOES[situacao] || [situacao || "—", "badge-light border"];
    return `<span class="badge ${classe}">${escapar(texto)}</span>`;
};

export const dataHora = (d) => (/^\d{4}-\d{2}-\d{2}/.test(String(d || "")) && String(d) > "1900"
    ? `${String(d).slice(0, 10).split("-").reverse().join("/")}${String(d).length > 10 ? ` ${String(d).slice(11, 16)}` : ""}` : "");

function colunaAcoes(r) {
    return `
        <div class="btn-group">
            <a ${linkPermitido(`${base()}/ppcp/operation_appointment?cod_barras=${encodeURIComponent(r.cod_barras || "")}`, "apontamento")} class="btn btn-sm btn-light border" title="Abrir o apontamento direto desta operação">Apontar</a>
            ${botaoMaisAcoes(itensMenu(r))}
        </div>`;
}

// Desenho das colunas próprias da tela; as demais usam formatarValor() pelo tipo do catálogo
const DESENHOS = {
    ordem: (r) => `<div class="grid-titulo grid-numero">${escapar(r.producao)}</div>${r.cod_producao && String(r.cod_producao) !== String(r.producao) ? `<div class="grid-subtitulo">Prod. ${escapar(r.cod_producao)}</div>` : ""}`,
    produto_op: (r) => `<div class="grid-titulo">${escapar(r.produto_descricao || `Produto ${r.produto}`)}</div>${r.referencia ? `<div class="grid-subtitulo">Ref. ${escapar(r.referencia)}</div>` : ""}`,
    situacao_operacao: (r) => seloSituacao(r.situacao),
    situacao_op: (r) => (r.situacao_op === "E" ? '<span class="badge badge-light border">Encerrada</span>' : '<span class="badge badge-light border border-primary text-primary">Aberta</span>'),
    data: (r, c) => `<span class="grid-numero">${dataHora(r[c.dado]) || "—"}</span>`,
};
const POR_COLUNA = {
    cod_barras: (r) => `<span class="grid-numero">${escapar(r.cod_barras || "")}</span>`,
    operacao_descricao: (r) => `<div class="grid-titulo">${escapar(r.operacao || "")}</div>`,
    celula: (r) => (r.celula ? `${escapar(r.celula)}${r.celula_tipo === "E" ? ' <span class="badge badge-info">Externa</span>' : ""}` : '<span class="grid-subtitulo">—</span>'),
    tempo_previsto: (r) => `<span class="grid-numero">${escapar(r.tempo_previsto || "—")}</span>`,
    tempo_gasto: (r) => `<span class="grid-numero">${escapar(r.tempo_gasto || "—")}</span>`,
    perdido: (r) => (Number(r.perdido) ? `<span class="grid-numero text-danger">${qtd(r.perdido)}</span>` : '<span class="grid-numero">0</span>'),
};
// Prioridade no celular (menor aparece primeiro)
const PRIORIDADE = { producao: 1, operacao_descricao: 1, situacao: 2, produto_descricao: 4, cod_barras: 5 };
const DIREITA = new Set(["moeda", "quantidade", "numero"]);

const desenhar = (c, r) => (POR_COLUNA[c.coluna] ? POR_COLUNA[c.coluna](r) : DESENHOS[c.tipo] ? DESENHOS[c.tipo](r, c) : formatarValor(c, r[c.dado]));

function htmlTabela(colunas) {
    return `
        <table id="datatable-operacoes" class="table grid-padrao">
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

/** Cria a grid com as colunas escolhidas. Devolve { tabela, ordenacao } (índice da coluna -> campo de ordem da API). */
export function criarListagem({ getFiltros, aoCarregar, colunas }) {
    $("#grid-lista").html(htmlTabela(colunas));
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    const ultima = colunas.length + 1;

    const tabela = $("#datatable-operacoes").DataTable({
        responsive: true,
        autoWidth: false,
        processing: true,
        serverSide: true,
        searching: false,
        pageLength: 25,
        lengthMenu: [[10, 25, 50, 100], [10, 25, 50, 100]],
        order: [[1, "desc"]],
        language: IDIOMA_DATATABLE,
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: [
            { targets: 0, orderable: false, checkboxes: { selectRow: true }, responsivePriority: 1 },
            ...colunas.map((c, i) => ({
                targets: i + 1,
                orderable: !!c.ordem,
                responsivePriority: prioridadeColuna(PRIORIDADE, c, i),
                className: DIREITA.has(c.tipo) ? "text-right" : c.tipo === "data" ? "text-nowrap" : "",
            })),
            { targets: ultima, orderable: false, responsivePriority: 2, className: "text-right text-nowrap" },
        ],
        select: { style: "multi", selector: "td:first-child" },
        ajax: (data, callback) => {
            const ordem = data.order && data.order[0] ? data.order[0] : { column: 1, dir: "desc" };
            const params = {
                offset: data.start,
                limit: data.length,
                ordem: JSON.stringify([{ campo: ordenacao[ordem.column] || "producao", ordem: ordem.dir }]),
                colunas: colunas.map((c) => c.coluna).join(","),
                ...getFiltros(),
            };
            api_get("/operacoes/painel/lista", params)
                .then((response) => {
                    if (typeof response === "string") throw new Error(response);
                    const lista = response && Array.isArray(response.data) ? response.data : [];
                    const total = response && response.total ? parseInt(response.total, 10) : 0;
                    lista.forEach(lembrar);
                    callback({
                        draw: data.draw,
                        recordsTotal: total,
                        recordsFiltered: total,
                        data: lista.map((r) => [r.id, ...colunas.map((c) => desenhar(c, r)), colunaAcoes(r)]),
                    });
                    if (aoCarregar) aoCarregar(total);
                })
                .catch(() => {
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    toastr["error"]("Não foi possível carregar as operações. Tente novamente.");
                });
        },
    });
    return { tabela, ordenacao };
}

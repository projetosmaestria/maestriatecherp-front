import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";
import { botaoMaisAcoes, escapar } from "../../../helpers/acoes_registro.js";
import { menuAcoes } from "./acoes.js";

/*
 * Grid de Financeiro > Descontos de cheques, com as colunas escolhidas pelo usuário (GET /grid_preferencia/descontos_cheques).
 * Os registros da página ficam em `registros` (código -> linha da API).
 */

export const registros = new Map();
export const SITUACOES = {
    A: { texto: "Aberto", cor: "warning" },
    D: { texto: "Descontado", cor: "success" },
};
const moeda = (v) => (Number(v) || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function seloSituacao(r) {
    const s = SITUACOES[r.situacao] || { texto: r.situacao, cor: "secondary" };
    const cancelados = Number(r.cancelados) || 0;
    return `<span class="badge badge-${s.cor}">${s.texto}</span>${cancelados ? ` <span class="badge badge-danger" title="Cheques devolvidos com o desconto cancelado">${cancelados} devolvido(s)</span>` : ""}`;
}

function colunaAcoes(r) {
    return `
        <div class="btn-group">
            <a href="${window.base_url || ""}/financial/check_discounts/view/${r.codigo}" class="btn btn-sm btn-light border">Ver</a>
            ${botaoMaisAcoes(menuAcoes(r))}
        </div>`;
}

const DESENHOS = {
    situacao: (r) => seloSituacao(r),
    conta: (r) => `<div class="grid-titulo">${escapar(r.conta_nome || "—")}</div><div class="grid-subtitulo">${[r.conta_banco && `Banco ${r.conta_banco}`, r.conta_agencia && `Ag. ${r.conta_agencia}`, r.conta_numero && `C/C ${r.conta_numero}`].filter(Boolean).map(escapar).join(" · ") || `Conta ${escapar(r.conta)}`}</div>`,
    fornecedor: (r) => (r.fornecedor ? `<div class="grid-titulo">${escapar(r.fornecedor_nome || `Fornecedor ${r.fornecedor}`)}</div>${r.fornecedor_razao && r.fornecedor_razao !== r.fornecedor_nome ? `<div class="grid-subtitulo">${escapar(r.fornecedor_razao)}</div>` : ""}` : '<span class="grid-subtitulo">—</span>'),
    historico: (r) => `<span class="grid-subtitulo" title="${escapar(r.historico)}">${escapar(r.historico.length > 90 ? r.historico.slice(0, 90) + "…" : r.historico) || "—"}</span>`,
};
const VALORES = {
    total_cheques: (r) => `<span class="grid-numero font-weight-bold">${moeda(r.total_cheques)}</span><div class="grid-subtitulo">${escapar(r.cheques)} cheque(s)</div>`,
    total_entrada: (r) => `<span class="grid-numero">${moeda(r.total_entrada)}</span>`,
    codigo: (r) => `<span class="grid-numero">${escapar(r.codigo)}</span>`,
};
const PRIORIDADE = { codigo: 1, total_cheques: 4, situacao: 5, fornecedor: 6, conta: 7, data_desconto: 8, total_entrada: 9 };
const DIREITA = new Set(["moeda", "quantidade", "numero"]);

function desenharCelula(c, r) {
    if (VALORES[c.coluna]) return VALORES[c.coluna](r);
    if (DESENHOS[c.tipo]) return DESENHOS[c.tipo](r);
    const valor = c.dado ? r[c.dado] : r[`col_${c.coluna}`];
    if (c.tipo === "data" && (!valor || String(valor).startsWith("0000"))) return '<span class="grid-subtitulo">—</span>';
    return formatarValor(c, valor);
}

function htmlTabela(colunas) {
    return `
        <table id="datatable-descontos-lista" class="table grid-padrao">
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
 * Cria a grid com as colunas escolhidas. aoCarregar(total, resumo) recebe o resumo da API (quantidade, valor e a
 * contagem por situação). Devolve { tabela, ordenacao, campoOrdem } — ordenacao: índice da coluna -> campo de ordenação da API.
 */
export function criarListagem({ getFiltros, aoCarregar, colunas }) {
    $("#grid-lista").html(htmlTabela(colunas));
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    // Campo de ordenação da API para a coluna da grid (o mesmo na grid e na exportação)
    const campoOrdem = (i) => ordenacao[i] || (colunas[i - 1] && colunas[i - 1].coluna) || "codigo";
    const ultima = colunas.length + 1;
    // Do mais novo para o mais antigo, como o desktop
    const inicial = colunas.findIndex((c) => c.coluna === "codigo") + 1 || 1;
    let ultimoResumo = null;

    const tabela = $("#datatable-descontos-lista").DataTable({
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
                className: DIREITA.has(c.tipo) && c.coluna !== "codigo" ? "text-right text-nowrap" : c.tipo === "data" ? "text-nowrap" : "",
            })),
            { targets: ultima, orderable: false, responsivePriority: 2, className: "text-right text-nowrap" },
        ],
        select: { style: "multi", selector: "td:first-child" },
        ajax: (data, callback) => {
            const ordem = data.order && data.order[0] ? data.order[0] : { column: inicial, dir: "desc" };
            const coluna = colunas[ordem.column - 1];
            const params = {
                offset: data.start,
                limit: data.length,
                ordem: JSON.stringify([{ campo: campoOrdem(ordem.column), ordem: ordem.dir }]),
                colunas: colunas.map((c) => c.coluna).join(","),
            };
            Object.entries(getFiltros()).forEach(([k, v]) => { if (v !== "" && v !== undefined) params[k] = v; });

            api_get("/desconto_cheque/", params)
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
                        ? "Você não tem permissão para consultar os descontos de cheques (128.01)."
                        : status === "422" ? "O filtro avançado tem uma condição inválida. Revise o filtro." : "Não foi possível carregar os descontos de cheques. Tente novamente.");
                });
        },
    });
    if (aoCarregar) tabela.on("draw", () => aoCarregar(tabela.page.info().recordsDisplay, ultimoResumo));
    return { tabela, ordenacao, campoOrdem };
}

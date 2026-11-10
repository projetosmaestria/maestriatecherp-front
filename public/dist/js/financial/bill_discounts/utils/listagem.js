import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";
import { botaoMaisAcoes, escapar, base } from "../../../helpers/acoes_registro.js";
import { menuAcoes } from "./acoes.js";

/*
 * Grid de Financeiro > Descontos de duplicatas, com as colunas escolhidas pelo usuário (GET /grid_preferencia/descontos_duplicatas).
 * Os registros da página ficam em `registros` (código -> linha da API), usados pelo menu "Mais ações".
 */

export const registros = new Map();
export const SITUACOES = { A: { texto: "Aberto", cor: "warning" }, D: { texto: "Descontado", cor: "success" } };
const moeda = (v) => (Number(v) || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const seloSituacao = (r) => { const s = SITUACOES[r.situacao] || { texto: r.situacao, cor: "secondary" }; return `<span class="badge badge-${s.cor}">${s.texto}</span>`; };

function colunaAcoes(r) {
    return `<div class="btn-group"><a href="${base()}/financial/bill_discounts/view/${r.codigo}" class="btn btn-sm btn-light border">Ver</a>${botaoMaisAcoes(menuAcoes(r))}</div>`;
}

const DESENHOS = {
    situacao: (r) => seloSituacao(r),
    conta: (r) => `<div class="grid-titulo">${escapar(r.conta_nome || `Conta ${r.conta}`)}</div><div class="grid-subtitulo">${escapar(r.historico || "")}</div>`,
    fornecedor: (r) => (r.fornecedor ? `<div>${escapar(r.fornecedor_nome || "")}</div><div class="grid-subtitulo">Cód. ${r.fornecedor}</div>` : '<span class="grid-subtitulo">—</span>'),
};
const VALORES = {
    valor_dinheiro: (r) => `<span class="grid-numero font-weight-bold">${moeda(r.valor_dinheiro)}</span>`,
    codigo: (r) => `<span class="grid-numero">${r.codigo}</span>`,
};
const PRIORIDADE = { codigo: 1, conta: 2, situacao: 4, valor_dinheiro: 5, data_desconto: 6, valor_duplicatas: 7 };
const DIREITA = new Set(["moeda", "quantidade", "numero"]);

function desenharCelula(c, r) {
    if (VALORES[c.coluna]) return VALORES[c.coluna](r);
    if (DESENHOS[c.tipo]) return DESENHOS[c.tipo](r);
    const valor = c.dado ? r[c.dado] : r[`col_${c.coluna}`];
    if (c.tipo === "data" && !valor) return '<span class="grid-subtitulo">—</span>';
    return formatarValor(c, valor);
}

export function criarListagem({ getFiltros, aoCarregar, colunas }) {
    $("#grid-lista").html(`<table id="datatable-descontos-lista" class="table grid-padrao"><thead><tr><th></th>${colunas.map((c) => `<th${DIREITA.has(c.tipo) ? ' class="text-right"' : ""}>${escapar(c.rotulo)}</th>`).join("")}<th></th></tr></thead><tbody></tbody></table>`);
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    const inicial = colunas.findIndex((c) => c.coluna === "codigo") + 1 || 1;
    let contagem = null;
    const tabela = $("#datatable-descontos-lista").DataTable({
        responsive: true, autoWidth: false, processing: true, serverSide: true, searching: false, pageLength: 25,
        lengthMenu: [[10, 25, 50, 100], [10, 25, 50, 100]], order: [[inicial, "desc"]], language: IDIOMA_DATATABLE,
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: [
            { targets: 0, orderable: false, checkboxes: { selectRow: true }, responsivePriority: 3 },
            ...colunas.map((c, i) => ({ targets: i + 1, orderable: !!c.ordem || !!c.sql, responsivePriority: prioridadeColuna(PRIORIDADE, c, i), className: DIREITA.has(c.tipo) ? "text-right text-nowrap" : c.tipo === "data" ? "text-nowrap" : "" })),
            { targets: colunas.length + 1, orderable: false, responsivePriority: 2, className: "text-right text-nowrap" },
        ],
        select: { style: "multi", selector: "td:first-child" },
        ajax: (data, callback) => {
            const ordem = data.order && data.order[0] ? data.order[0] : { column: inicial, dir: "desc" };
            const coluna = colunas[ordem.column - 1];
            const params = { offset: data.start, limit: data.length, colunas: colunas.map((c) => c.coluna).join(","),
                ordem: JSON.stringify([{ campo: ordenacao[ordem.column] || (coluna && coluna.coluna) || "codigo", ordem: ordem.dir }]) };
            Object.entries(getFiltros()).forEach(([k, v]) => { if (v !== "" && v !== undefined) params[k] = v; });
            api_get("/desconto_duplicata/", params).then((resp) => {
                if (typeof resp === "string") throw new Error(resp);
                const lista = resp && Array.isArray(resp.data) ? resp.data : [];
                contagem = resp && resp.contagem ? resp.contagem : null;
                registros.clear();
                lista.forEach((r) => registros.set(String(r.codigo), r));
                callback({ draw: data.draw, recordsTotal: resp.total || 0, recordsFiltered: resp.total || 0, data: lista.map((r) => [r.codigo, ...colunas.map((c) => desenharCelula(c, r)), colunaAcoes(r)]) });
            }).catch((erro) => {
                contagem = null;
                callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                const status = erro && erro.message ? (erro.message.match(/HTTP error: (\d+)/) || [])[1] : "";
                toastr["error"](status === "403" ? "Você não tem permissão para consultar os descontos de duplicatas (129.01)." : status === "422" ? "O filtro avançado tem uma condição inválida." : "Não foi possível carregar os descontos de duplicatas.");
            });
        },
    });
    if (aoCarregar) tabela.on("draw", () => aoCarregar(tabela.page.info().recordsDisplay, contagem));
    return { tabela, ordenacao };
}

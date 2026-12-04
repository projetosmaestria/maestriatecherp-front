import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";
import { botaoMaisAcoes, dataBr, escapar } from "../../../helpers/acoes_registro.js";
import { menu } from "./extrato.js";

/*
 * Aba "Lançamentos da conta" (mv_conta), como a conciliação do desktop (MOVCONTAS.pas): conciliar/desconciliar em lote na
 * data escolhida e o menu "Mais ações" (detalhes da baixa, origem, alterar documento, alterar plano, excluir lançamento
 * direto, desconciliar e abrir o título filtrado). Colunas escolhidas em GET /grid_preferencia/conciliacao_lancamentos.
 */

const ORIGEM = { R: "Recebimento", P: "Pagamento", D: "Lançamento direto" };

export function itensLancamento(l) {
    const titulo = l.origem === "R" || l.origem === "P";
    return [
        ["Conciliação", l.conciliado === "S"
            ? [["desconciliar_lanc", "fa-undo", "Desconciliar", "desconciliar"]]
            : [["conciliar_lanc", "fa-check", "Conciliar", "conciliar"]]],
        ["Lançamento", [
            ["detalhes", "fa-receipt", "Detalhes da baixa", "detalhes"],
            ["origem", "fa-sitemap", "Origem do lançamento", "origem"],
            ...(titulo ? [["documento", "fa-file-alt", "Alterar documento do título", "documento"]] : []),
            ["plano", "fa-tags", "Alterar plano e histórico", "alterar"],
            ...(l.conciliado !== "S" && !titulo ? [["excluir_lanc", "fa-trash-alt", "Excluir lançamento direto", "excluir"]] : []),
            ["historico_lanc", "fa-history", "Histórico do lançamento"],
        ]],
        ...(titulo && l.titulo ? [["Atalhos", [["abrir_titulo", "fa-external-link-alt", l.origem === "R" ? "Abrir o título no contas a receber" : "Abrir o título no contas a pagar", l.origem === "R" ? "recebimentos" : "pagar"]]]] : []),
    ];
}

const DESENHOS = {
    lanc_historico: (l) => `<div class="grid-titulo">${escapar(l.historico)}</div><div class="grid-subtitulo">${[l.pessoa ? escapar(l.pessoa) : "", l.qtd_titulos > 1 ? `${l.qtd_titulos} títulos` : ""].filter(Boolean).join(" · ")}</div>`,
    lanc_origem: (l) => escapar(ORIGEM[l.origem] || "Lançamento direto"),
    lanc_conciliacao: (l) => (l.conciliado === "S" ? `<span class="badge badge-success">Conciliado</span><div class="grid-subtitulo">${dataBr(l.data_conciliacao)}</div>` : '<span class="badge badge-light border">Não conciliado</span>'),
};
const PRIORIDADE = { historico: 1, entrada: 2, saida: 3, saldo: 4, conciliacao: 4 };
const DIREITA = new Set(["moeda", "numero"]);

function celula(c, l) {
    if (DESENHOS[c.tipo]) return DESENHOS[c.tipo](l);
    if ((c.coluna === "entrada" || c.coluna === "saida") && !Number(l[c.dado])) return '<span class="grid-subtitulo">—</span>';
    // saldo acumulado da conta: a API só devolve com a situação "Conciliados"
    if (c.coluna === "saldo") return l.saldo === null || l.saldo === undefined ? '<span class="grid-subtitulo" title="O saldo aparece com a situação Conciliados">—</span>' : `<span class="grid-numero${Number(l.saldo) < 0 ? " text-danger" : ""}">${Number(l.saldo).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>`;
    if (c.coluna === "codigo") return `<span class="grid-numero">${escapar(l.codigo)}</span>`;
    return formatarValor(c, l[c.dado]);
}

export function criarGradeLancamentos({ container, colunas, getFiltros, aoCarregar }) {
    $(container).html(`<table id="tabela_lancamentos" class="table grid-padrao"><thead><tr><th></th>${colunas.map((c) => `<th${DIREITA.has(c.tipo) ? ' class="text-right"' : ""}>${escapar(c.rotulo)}</th>`).join("")}<th></th></tr></thead><tbody></tbody></table>`);
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    const inicial = colunas.findIndex((c) => c.coluna === "data_mvto") + 1 || 1;
    const tabela = $("#tabela_lancamentos").DataTable({
        responsive: true, autoWidth: false, processing: true, serverSide: true, searching: false, deferLoading: 0,
        pageLength: 50, lengthMenu: [[25, 50, 100, 200], [25, 50, 100, 200]], order: [[inicial, "asc"]], language: IDIOMA_DATATABLE,
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: [
            { targets: 0, orderable: false, checkboxes: { selectRow: true }, responsivePriority: 5 },
            ...colunas.map((c, i) => ({ targets: i + 1, orderable: !!c.ordem, responsivePriority: prioridadeColuna(PRIORIDADE, c, i), className: DIREITA.has(c.tipo) ? "text-right text-nowrap" : c.tipo === "data" ? "text-nowrap" : ["texto", "lanc_origem"].includes(c.tipo) ? "grid-quebra" : "" })),
            { targets: colunas.length + 1, orderable: false, responsivePriority: 2, className: "text-right text-nowrap" },
        ],
        select: { style: "multi", selector: "td:first-child" },
        ajax: (dt, callback) => {
            const f = getFiltros();
            const ordem = dt.order && dt.order[0] ? dt.order[0] : { column: inicial, dir: "asc" };
            const p = { offset: dt.start, limit: dt.length, ordem: JSON.stringify([{ campo: ordenacao[ordem.column] || "data_mvto", ordem: ordem.dir }]) };
            Object.entries(f).forEach(([k, v]) => { if (v !== "" && v !== undefined && v !== null) p[k] = v; });
            if (!p.conta) { aoCarregar({}); return callback({ draw: dt.draw, recordsTotal: 0, recordsFiltered: 0, data: [] }); }
            api_get("/conciliacao_bancaria/lancamentos", p).then((r) => {
                const lista = (r && r.data) || [];
                aoCarregar(r || {});
                callback({
                    draw: dt.draw, recordsTotal: r.total || 0, recordsFiltered: r.total || 0,
                    data: lista.map((l) => [l.codigo, ...colunas.map((c) => celula(c, l)), `<div class="btn-group"><button type="button" class="btn btn-sm btn-light border" data-conc="detalhes" data-codigo="${l.codigo}">Ver</button>${botaoMaisAcoes(menu(itensLancamento(l), l.codigo))}</div>`]),
                });
            }).catch((e) => {
                callback({ draw: dt.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                toastr.error(e && /403/.test(e.message) ? "Você não tem permissão para esta conta ou para a conciliação bancária." : "Não foi possível carregar os lançamentos. Tente novamente.");
            });
        },
    });
    return { tabela, ordenacao };
}

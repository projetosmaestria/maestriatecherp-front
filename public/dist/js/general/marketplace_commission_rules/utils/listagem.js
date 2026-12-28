import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";
import { escapar, dataBr } from "../../../helpers/acoes_registro.js";
import { consultarApi } from "../../../helpers/api/consulta.js";

/*
 * Grid das Regras de Comissão Marketplace (GET /regra_comissao_marketplace), com as colunas escolhidas pelo usuário
 * (GET /grid_preferencia/regra_comissao_marketplace). A 1ª coluna (escondida) é o código, que abre a prévia. Ordem
 * padrão do desktop: a mais nova primeiro. A regra inativa, vencida ou fora do cálculo aparece esmaecida.
 */

export const registros = new Map();
const num = (v) => (Number(v) || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const TITULO_PRIORIDADE = { 1: "Específica por produto", 2: "Condicional por produto", 3: "Geral", 4: "Produtos não aplicável: fora do cálculo" };

export const seloPrioridade = (p) => `<span class="prioridade-rcm p${Number(p) || 4}" title="${escapar(TITULO_PRIORIDADE[p] || "")}">${Number(p) < 4 ? p : "–"}</span>`;
export const seloSituacao = (r) => `<span class="selo-situacao ${escapar(r.situacao)}">${escapar(r.situacao_nome)}</span>`;
export const validade = (r) => `${dataBr(r.data_inicio) || "?"} a ${dataBr(r.data_fim) || "?"}`;

/** Comissão como o cálculo usa: o % da regra, o rateio do frete ou "frete da empresa" (sem comissão). */
export function textoComissao(r) {
    if (r.tipo_regra === "FRETE" && r.frete_por_conta === "E") return "Frete da empresa";
    if (r.tipo_regra === "FRETE" && r.frete_por_conta === "R") return `Rateio ${num(r.perc_rateio_frete)}%`;
    return `${num(r.perc_comissao)}%`;
}

const aplic = (a) => (a ? `<span class="${a.tipo === "E" ? "aplic-especifica" : ""}">${escapar(a.texto)}</span>` : "");
const OUTRAS = [["empresas", "Empresas"], ["regioes", "Regiões"], ["formas_pagamento", "Formas de pagamento"]];
const textoOutras = (r) => OUTRAS.filter(([k]) => r.aplicacao[k] && r.aplicacao[k].tipo !== "G").map(([k, t]) => `${t}: ${r.aplicacao[k].texto}`);

const DESENHOS = {
    prioridade: (c, r) => seloPrioridade(r.prioridade),
    descricao: (c, r) => `<div class="grid-titulo">${escapar(r.descricao)}</div><div class="grid-subtitulo">Código ${r.id} · ${seloSituacao(r)}</div>`,
    comissao: (c, r) => escapar(textoComissao(r)),
    validade: (c, r) => `<span class="text-nowrap">${escapar(validade(r))}</span>`,
    aplicacao: (c, r) => aplic(r.aplicacao[c.dado]),
    outras: (c, r) => { const o = textoOutras(r); return o.length ? o.map((t) => `<div class="small">${escapar(t)}</div>`).join("") : '<span class="text-muted small">Gerais</span>'; },
    frete: (c, r) => (r.tipo_regra === "FRETE" ? escapar(r.frete_por_conta_nome) : ""),
    percentual: (c, r) => `${num(r[c.dado])}%`,
    sn: (c, r) => (r[c.dado] ? "Sim" : "Não"),
    data: (c, r) => (r[c.dado] ? dataBr(r[c.dado]) : ""),
};
const PRIORIDADE = { descricao: 1, perc_comissao: 2, validade: 3, vendedores: 4, produtos: 5, prioridade: 6 };

export function criarListagem({ getFiltros, aoCarregar, colunas }) {
    const numerica = (c) => ["numero", "comissao", "percentual"].includes(c.tipo);
    $("#grid-lista").html(`
        <table id="datatable-rcm" class="table grid-padrao">
            <thead><tr><th></th>${colunas.map((c) => `<th${numerica(c) ? ' class="text-right"' : ""}>${escapar(c.rotulo)}</th>`).join("")}</tr></thead>
            <tbody></tbody>
        </table>`);
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    let ultimoPedido = 0;
    const tabela = $("#datatable-rcm").DataTable({
        responsive: true, autoWidth: false, processing: true, serverSide: true, searching: false, pageLength: 50,
        lengthMenu: [[25, 50, 100, 300], [25, 50, 100, 300]], order: [], language: IDIOMA_DATATABLE,
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: [
            { targets: 0, orderable: false, checkboxes: { selectRow: true, selectAllPages: false }, responsivePriority: 1 },
            ...colunas.map((c, i) => ({
                targets: i + 1, orderable: !!c.ordem, responsivePriority: prioridadeColuna(PRIORIDADE, c, i),
                className: numerica(c) ? "text-right text-nowrap" : c.tipo === "prioridade" ? "text-center" : "",
            })),
        ],
        select: { style: "multi", selector: "td:first-child" },
        createdRow: (linha, dados) => {
            const r = registros.get(String(dados[0]));
            if (r && (r.situacao !== "vigente" || r.prioridade === 4)) linha.classList.add("regra-fora");
        },
        ajax: (data, callback) => {
            const ordem = data.order && data.order[0];
            const params = { ...getFiltros(), offset: data.start, limit: data.length };
            if (ordem && ordenacao[ordem.column]) params.ordem = JSON.stringify([{ campo: ordenacao[ordem.column], ordem: ordem.dir }]);
            const pedido = ++ultimoPedido;
            consultarApi("/regra_comissao_marketplace", params).then((r) => {
                if (pedido !== ultimoPedido) return;
                if (!r.ok) {
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    toastr["error"](r.mensagem || "Não foi possível carregar as regras de comissão marketplace.");
                    return;
                }
                const itens = r.dados.data || [];
                itens.forEach((x) => registros.set(String(x.id), x));
                callback({
                    draw: data.draw, recordsTotal: r.dados.total, recordsFiltered: r.dados.total,
                    data: itens.map((x) => [x.id, ...colunas.map((c) => (DESENHOS[c.tipo] ? DESENHOS[c.tipo](c, x) : formatarValor(c, x[c.dado])))]),
                });
                aoCarregar(r.dados);
            });
        },
    });
    return { tabela, ordenacao };
}

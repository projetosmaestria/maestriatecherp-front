import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";
import { botaoMaisAcoes, escapar } from "../../../helpers/acoes_registro.js";
import { menuAcoes } from "./acoes.js";

/*
 * Grid de Venda e Faturamento > Tributações > Regras de IBS e CBS, com as colunas escolhidas pelo usuário
 * (GET /grid_preferencia/regras_ibscbs). Por padrão na ordem em que o cálculo confere as regras (CT-e no fim).
 */

export const registros = new Map();
const ROTULO_PRIORIDADE = { 0: "Regra de CT-e", 1: "Específica por produtos", 2: "Condicional por produtos", 3: "Geral", 4: "Não vale para produtos" };

export const seloPrioridade = (p) => `<span class="prioridade-regra prioridade-${Number(p) || 0}" title="${Number(p) ? `Prioridade ${p}: ` : ""}${ROTULO_PRIORIDADE[p] || ""}">${Number(p) ? escapar(p) : "CT"}</span>`;
const aplicacao = (a) => (a ? `<span class="${a.tipo === "E" ? "aplicacao-especifica" : ["N", "X"].includes(a.tipo) ? "text-muted" : ""}">${escapar(a.texto)}</span>` : "");

function colunaAcoes(r) {
    const base = window.base_url || "";
    return `
        <div class="btn-group">
            <a href="${base}/general/ibs_cbs_rules/view/${r.codigo}" class="btn btn-sm btn-light border">Ver</a>
            ${botaoMaisAcoes(menuAcoes(r))}
        </div>`;
}

const DESENHOS = {
    prioridade: (r) => seloPrioridade(r.prioridade),
    regra: (r) => `<div class="grid-titulo">${escapar(r.descricao || "(sem descrição)")}</div>`,
    operacao: (r) => escapar(r.operacao),
    tributacao: (r) => {
        const t = r.tributacao;
        const extras = [t.reducao && "com redução", t.diferimento && "com diferimento"].filter(Boolean).join(" · ");
        return `<span class="grid-numero text-nowrap">CST ${escapar(t.cst)}${t.classificacao ? ` · ${escapar(t.classificacao)}` : ""}</span><div class="grid-subtitulo">${escapar(t.texto)}${extras ? ` · ${escapar(extras)}` : ""}</div>`;
    },
    aplicacao: (r, c) => aplicacao(r[c.dado]),
};
const VALORES = { codigo: (r) => `<span class="grid-numero">${escapar(r.codigo)}</span>`, empresa: (r) => escapar(r.texto_empresa) };
const PRIORIDADE = { descricao: 1, tributacao: 4, operacao: 5, produtos: 6, servicos: 7, destino: 8, prioridade: 9, codigo: 10, transacoes: 11, empresa: 12 };
const DIREITA = new Set(["numero"]);

function desenharCelula(c, r) {
    if (VALORES[c.coluna]) return VALORES[c.coluna](r);
    if (DESENHOS[c.tipo]) return DESENHOS[c.tipo](r, c);
    return formatarValor(c, c.dado ? r[c.dado] : r[`col_${c.coluna}`]);
}

function htmlTabela(colunas) {
    return `
        <table id="datatable-regras-lista" class="table grid-padrao">
            <thead><tr><th></th>${colunas.map((c) => `<th${DIREITA.has(c.tipo) && c.coluna !== "codigo" ? ' class="text-right"' : ""}>${escapar(c.rotulo)}</th>`).join("")}<th></th></tr></thead>
            <tbody></tbody>
        </table>`;
}

/** Cria a grid. Devolve { tabela, ordenacao }. */
export function criarListagem({ getFiltros, aoCarregar, colunas }) {
    $("#grid-lista").html(htmlTabela(colunas));
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    const inicial = colunas.findIndex((c) => c.coluna === "prioridade") + 1 || colunas.findIndex((c) => c.coluna === "descricao") + 1 || 1;
    const tabela = $("#datatable-regras-lista").DataTable({
        responsive: true, autoWidth: false, processing: true, serverSide: true, searching: false, pageLength: 25,
        lengthMenu: [[10, 25, 50, 100], [10, 25, 50, 100]], order: [[inicial, "asc"]], language: IDIOMA_DATATABLE,
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: [
            { targets: 0, orderable: false, checkboxes: { selectRow: true }, responsivePriority: 3 },
            ...colunas.map((c, i) => ({
                targets: i + 1, orderable: !!c.ordem || !!c.sql, responsivePriority: prioridadeColuna(PRIORIDADE, c, i),
                className: DIREITA.has(c.tipo) && c.coluna !== "codigo" ? "text-right text-nowrap" : c.tipo === "prioridade" ? "text-center" : "",
            })),
            { targets: colunas.length + 1, orderable: false, responsivePriority: 2, className: "text-right text-nowrap" },
        ],
        select: { style: "multi", selector: "td:first-child" },
        ajax: (data, callback) => {
            const ordem = data.order && data.order[0] ? data.order[0] : { column: inicial, dir: "asc" };
            const coluna = colunas[ordem.column - 1];
            const params = {
                offset: data.start, limit: data.length, colunas: colunas.map((c) => c.coluna).join(","),
                ordem: JSON.stringify([{ campo: ordenacao[ordem.column] || (coluna && coluna.coluna) || "prioridade", ordem: ordem.dir }]),
            };
            Object.entries(getFiltros()).forEach(([k, v]) => { if (v !== "" && v !== undefined) params[k] = v; });
            api_get("/regra_ibscbs/", params)
                .then((response) => {
                    if (typeof response === "string") throw new Error(response);
                    const itens = response && Array.isArray(response.data) ? response.data : [];
                    const total = response && response.total ? parseInt(response.total, 10) : 0;
                    registros.clear();
                    itens.forEach((r) => registros.set(String(r.codigo), r));
                    callback({ draw: data.draw, recordsTotal: total, recordsFiltered: total, data: itens.map((r) => [r.codigo, ...colunas.map((c) => desenharCelula(c, r)), colunaAcoes(r)]) });
                })
                .catch((erro) => {
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    const status = erro && erro.message ? (erro.message.match(/HTTP error: (\d+)/) || [])[1] : "";
                    toastr["error"](status === "403" ? "Você não tem permissão para consultar as regras de IBS e CBS (716.01)."
                        : status === "422" ? "O filtro avançado tem uma condição inválida ou este banco ainda não tem as tabelas das regras de IBS e CBS." : "Não foi possível carregar as regras de IBS e CBS. Tente novamente.");
                });
        },
    });
    if (aoCarregar) tabela.on("draw", () => aoCarregar(tabela.page.info().recordsDisplay));
    return { tabela, ordenacao };
}

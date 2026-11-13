import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";
import { botaoMaisAcoes, escapar } from "../../../helpers/acoes_registro.js";
import { menuAcoes } from "./acoes.js";

/*
 * Grid de Venda e Faturamento > Cadastros > Metas de vendas, com as colunas escolhidas pelo usuário
 * (GET /grid_preferencia/metas_vendas). Por padrão das mais recentes para as mais antigas, como no desktop.
 */

export const registros = new Map();
export const moeda = (v) => `R$ ${(Number(v) || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const ROTULO_PERIODO = { A: "Vigente hoje", F: "Futura", E: "Encerrada" };
export const textoCalculo = (c) => [c.impostos && "impostos", c.devolucoes && "devoluções", c.fretes && "fretes"].filter(Boolean).join(", ") || "só as vendas";

function colunaAcoes(r) {
    const base = window.base_url || "";
    return `
        <div class="btn-group">
            <a href="${base}/general/sales_goals/view/${r.codigo}" class="btn btn-sm btn-light border">Ver</a>
            ${botaoMaisAcoes(menuAcoes(r))}
        </div>`;
}

const DESENHOS = {
    meta: (r) => `<div class="grid-titulo">${escapar(r.descricao || "(sem descrição)")}</div>${r.ativo === "N" ? '<div class="grid-subtitulo text-warning">Inativa</div>' : ""}`,
    periodo: (r) => `<span class="text-nowrap">${escapar(r.periodo.texto)}</span><div class="grid-subtitulo periodo-${escapar(r.periodo.situacao)}">${ROTULO_PERIODO[r.periodo.situacao] || ""}</div>`,
    metas: (r) => {
        const m = r.metas;
        const partes = [m.vendedores && `${m.vendedores} vendedor(es)`, m.departamentos && `${m.departamentos} depto(s)`].filter(Boolean).join(" · ");
        return `<span class="grid-numero">${escapar(moeda(m.total_vendedores + m.total_departamentos))}</span><div class="grid-subtitulo">${escapar(partes)}${m.transacoes ? ` · ${m.transacoes} transação(ões)` : ""}</div>`;
    },
    calculo: (r) => `<span class="small">${escapar(textoCalculo(r.calculo))}</span>`,
};
const VALORES = { codigo: (r) => `<span class="grid-numero">${escapar(r.codigo)}</span>`, empresa: (r) => escapar(r.texto_empresa) };
const PRIORIDADE = { descricao: 1, periodo: 4, metas: 5, empresa: 6, calculo: 7, codigo: 8 };
const DIREITA = new Set(["numero", "metas"]);

function desenharCelula(c, r) {
    if (VALORES[c.coluna]) return VALORES[c.coluna](r);
    if (DESENHOS[c.tipo]) return DESENHOS[c.tipo](r, c);
    return formatarValor(c, c.dado ? r[c.dado] : r[`col_${c.coluna}`]);
}

function htmlTabela(colunas) {
    return `
        <table id="datatable-metas-lista" class="table grid-padrao">
            <thead><tr><th></th>${colunas.map((c) => `<th${DIREITA.has(c.tipo) && c.coluna !== "codigo" ? ' class="text-right"' : ""}>${escapar(c.rotulo)}</th>`).join("")}<th></th></tr></thead>
            <tbody></tbody>
        </table>`;
}

/** Cria a grid. Devolve { tabela, ordenacao }. */
export function criarListagem({ getFiltros, aoCarregar, colunas }) {
    $("#grid-lista").html(htmlTabela(colunas));
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    const inicial = colunas.findIndex((c) => c.coluna === "codigo") + 1 || 1;
    const tabela = $("#datatable-metas-lista").DataTable({
        responsive: true, autoWidth: false, processing: true, serverSide: true, searching: false, pageLength: 25,
        lengthMenu: [[10, 25, 50, 100], [10, 25, 50, 100]], order: [[inicial, "desc"]], language: IDIOMA_DATATABLE,
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: [
            { targets: 0, orderable: false, checkboxes: { selectRow: true }, responsivePriority: 3 },
            ...colunas.map((c, i) => ({
                targets: i + 1, orderable: !!c.ordem || !!c.sql, responsivePriority: prioridadeColuna(PRIORIDADE, c, i),
                className: DIREITA.has(c.tipo) && c.coluna !== "codigo" ? "text-right text-nowrap" : "",
            })),
            { targets: colunas.length + 1, orderable: false, responsivePriority: 2, className: "text-right text-nowrap" },
        ],
        select: { style: "multi", selector: "td:first-child" },
        // Meta inativa: a linha fica apagada
        createdRow: (tr, dados) => {
            const r = registros.get(String(dados[0]));
            if (r && r.ativo === "N") $(tr).addClass("text-muted");
        },
        ajax: (data, callback) => {
            const ordem = data.order && data.order[0] ? data.order[0] : { column: inicial, dir: "desc" };
            const coluna = colunas[ordem.column - 1];
            const params = {
                offset: data.start, limit: data.length, colunas: colunas.map((c) => c.coluna).join(","),
                ordem: JSON.stringify([{ campo: ordenacao[ordem.column] || (coluna && coluna.coluna) || "codigo", ordem: ordem.dir }]),
            };
            Object.entries(getFiltros()).forEach(([k, v]) => { if (v !== "" && v !== undefined) params[k] = v; });
            api_get("/meta_venda/", params)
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
                    toastr["error"](status === "403" ? "Você não tem permissão para consultar as metas de vendas (393.01)."
                        : status === "422" ? "O filtro avançado tem uma condição inválida. Revise o filtro." : "Não foi possível carregar as metas de vendas. Tente novamente.");
                });
        },
    });
    if (aoCarregar) tabela.on("draw", () => aoCarregar(tabela.page.info().recordsDisplay));
    return { tabela, ordenacao };
}

import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";
import { botaoMaisAcoes, escapar } from "../../../helpers/acoes_registro.js";
import { menuAcoes } from "./acoes.js";

/*
 * Grid de Venda e Faturamento > Cadastros > Regras de comissão, com as colunas escolhidas pelo usuário
 * (GET /grid_preferencia/regras_comissao). Por padrão na ordem de prioridade do desktop (as mais específicas primeiro).
 */

export const registros = new Map();
const pct = (v) => `${(Number(v) || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%`;
const ROTULO_PRIORIDADE = { 1: "Específica por produto ou serviço", 2: "Condicional por produto", 3: "Geral" };

export const seloPrioridade = (p) => `<span class="prioridade-regra prioridade-${Number(p) || 3}" title="Prioridade ${p}: ${ROTULO_PRIORIDADE[p] || ""}">${escapar(p)}</span>`;
export const textoComissao = (r) => (r.faixa_valor === "S" ? "Por faixa de valor" : `${pct(r.comissao)}${r.tipo_percentual === "V" ? " variável" : ""}`);
const aplicacao = (a) => (a ? `<span class="${a.tipo === "E" ? "aplicacao-especifica" : a.tipo === "N" ? "text-muted" : ""}">${escapar(a.texto)}</span>` : "");
const lista = (itens, vazio = "") => (itens && itens.length ? `<ul class="lista-curta">${itens.map((t) => `<li>${escapar(t)}</li>`).join("")}</ul>` : vazio);

function colunaAcoes(r) {
    const base = window.base_url || "";
    return `
        <div class="btn-group">
            <a href="${base}/general/commission_rules/view/${r.codigo}" class="btn btn-sm btn-light border">Ver</a>
            ${botaoMaisAcoes(menuAcoes(r))}
        </div>`;
}

const DESENHOS = {
    prioridade: (r) => seloPrioridade(r.prioridade),
    regra: (r) => `<div class="grid-titulo">${escapar(r.descricao || "(sem descrição)")}</div>${r.venda_compartilhada === "S" ? '<div class="grid-subtitulo">Venda compartilhada</div>' : ""}`,
    comissao: (r) => `<span class="grid-numero">${escapar(textoComissao(r))}</span>`,
    aplicacao: (r, c) => aplicacao(r[c.dado]),
    outras: (r) => lista(r.outras, '<span class="grid-subtitulo">Demais gerais</span>'),
    condicoes: (r) => lista(r.condicoes, '<span class="grid-subtitulo">—</span>'),
};
const VALORES = { codigo: (r) => `<span class="grid-numero">${escapar(r.codigo)}</span>` };
const PRIORIDADE = { descricao: 1, comissao: 4, produtos: 5, vendedores: 6, prioridade: 7, codigo: 8 };
const DIREITA = new Set(["numero", "comissao"]);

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
            api_get("/regra_comissao/", params)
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
                    toastr["error"](status === "403" ? "Você não tem permissão para consultar as regras de comissão (360.01)."
                        : status === "422" ? "O filtro avançado tem uma condição inválida. Revise o filtro." : "Não foi possível carregar as regras de comissão. Tente novamente.");
                });
        },
    });
    if (aoCarregar) tabela.on("draw", () => aoCarregar(tabela.page.info().recordsDisplay));
    return { tabela, ordenacao };
}

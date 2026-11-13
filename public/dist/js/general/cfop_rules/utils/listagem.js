import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";
import { botaoMaisAcoes, escapar } from "../../../helpers/acoes_registro.js";
import { menuAcoes } from "./acoes.js";

/*
 * Grid de Venda e Faturamento > Tributações > Regras de CFOP, com as colunas escolhidas pelo usuário
 * (GET /grid_preferencia/regras_cfop). Por padrão na ordem da consulta do desktop.
 */

export const registros = new Map();
const ROTULO_PRIORIDADE = { 1: "Específica por produtos", 2: "Condicional por produtos", 3: "Geral para produtos", 4: "Não se aplica a produtos" };

export const seloPrioridade = (p) => `<span class="prioridade-regra prioridade-${Number(p) || 3}" title="Prioridade ${p}: ${ROTULO_PRIORIDADE[p] || ""}">${escapar(p)}</span>`;
const aplicacao = (a) => (a ? `<span class="${a.tipo === "E" ? "aplicacao-especifica" : a.tipo === "N" ? "text-muted" : ""}">${escapar(a.texto)}</span>` : "");
export const seloSituacao = (s) => (s && s.ativo ? '<span class="badge badge-success">Ativa</span>' : '<span class="badge badge-secondary">Inativa</span>');
/** CFOP: o sufixo com o sentido e os CFOPs de 4 dígitos que a regra gera. */
export const textoCfop = (c) => `<span class="cfop-sufixo">${escapar(c.sufixo)}</span> <span class="small text-muted">${escapar(c.rotulo)}</span>
    <div class="grid-subtitulo text-nowrap">${escapar((c.gerados || []).join(" · "))}</div>`;

function colunaAcoes(r) {
    const base = window.base_url || "";
    return `
        <div class="btn-group">
            <a href="${base}/general/cfop_rules/view/${r.codigo}" class="btn btn-sm btn-light border">Ver</a>
            ${botaoMaisAcoes(menuAcoes(r))}
        </div>`;
}

const DESENHOS = {
    prioridade: (r) => seloPrioridade(r.prioridade),
    cfop: (r) => textoCfop(r.cfop),
    // Inativa e fora do inventário aparecem junto da descrição (a coluna "Situação" é opcional)
    regra: (r) => {
        const s = r.situacao || {};
        const selos = [!s.ativo && '<span class="badge badge-secondary">Inativa</span>', s.inventario === false && '<span class="grid-subtitulo">Fora do inventário</span>'].filter(Boolean);
        return `<div class="grid-titulo">${escapar(r.descricao || "(sem descrição)")}</div>${selos.length ? `<div>${selos.join(" ")}</div>` : ""}`;
    },
    condicoes: (r) => `<span class="${r.condicoes === "Indiferentes" ? "text-muted" : ""}">${escapar(r.condicoes)}</span>`,
    aplicacao: (r, c) => aplicacao(r[c.dado]),
    situacao: (r) => `${seloSituacao(r.situacao)}${r.situacao && !r.situacao.inventario ? '<div class="grid-subtitulo">Fora do inventário</div>' : ""}`,
};
const VALORES = { codigo: (r) => `<span class="grid-numero">${escapar(r.codigo)}</span>` };
const PRIORIDADE = { descricao: 1, cfop: 2, produtos: 4, situacao: 5, condicoes: 6, servicos: 7, transacoes: 8, prioridade: 9, codigo: 10 };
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
        createdRow: (linha, dados) => {
            const r = registros.get(String(dados[0]));
            if (r && r.situacao && !r.situacao.ativo) $(linha).addClass("regra-inativa");
        },
        ajax: (data, callback) => {
            const ordem = data.order && data.order[0] ? data.order[0] : { column: inicial, dir: "asc" };
            const coluna = colunas[ordem.column - 1];
            const params = {
                offset: data.start, limit: data.length, colunas: colunas.map((c) => c.coluna).join(","),
                ordem: JSON.stringify([{ campo: ordenacao[ordem.column] || (coluna && coluna.coluna) || "prioridade", ordem: ordem.dir }]),
            };
            Object.entries(getFiltros()).forEach(([k, v]) => { if (v !== "" && v !== undefined) params[k] = v; });
            api_get("/regra_cfop/", params)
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
                    toastr["error"](status === "403" ? "Você não tem permissão para consultar as regras de CFOP (036.01)."
                        : status === "422" ? "O filtro avançado tem uma condição inválida ou este banco ainda não tem as tabelas das regras de CFOP." : "Não foi possível carregar as regras de CFOP. Tente novamente.");
                });
        },
    });
    if (aoCarregar) tabela.on("draw", () => aoCarregar(tabela.page.info().recordsDisplay));
    return { tabela, ordenacao };
}

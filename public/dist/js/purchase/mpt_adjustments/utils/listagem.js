import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";
import { botaoMaisAcoes, base } from "../../../helpers/acoes_registro.js";
import { menuAcoes } from "./acoes.js";

/*
 * Grids de Compras > Estoque > Acertos MPT:
 *   - "Movimentos": colunas escolhidas pelo usuário (GET /grid_preferencia/acertos_mpt), caixa de seleção na 1ª coluna;
 *     os registros da página ficam em `registros` (nº do movimento -> linha da API), usados pelo menu "Mais ações";
 *   - "Saldos" e os resumos por cliente/fornecedor e por produto (GET /acerto_mpt/saldos?agrupar=), com o total no rodapé;
 *   - "Extrato": blocos por cliente/fornecedor + produto com saldo anterior, saldo corrido e final (GET /acerto_mpt/extrato).
 * As visões de saldo são o relatório 325 do desktop (Movimentação de saldo/R.M.A., RelAcertosSaldos.pas).
 */

export const registros = new Map();
export const escapar = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export const qtd = (v) => (Number(v) || 0).toLocaleString("pt-BR", { maximumFractionDigits: 4 });
export const dataBr = (d) => (d ? String(d).slice(0, 10).split("-").reverse().join("/") : "");

/** Selo de entrada (verde) ou saída (vermelho). */
export const seloEntSai = (es) => (es === "S"
    ? '<span class="badge badge-danger">Saída</span>'
    : '<span class="badge badge-success">Entrada</span>');

/** Origem: acerto manual ou a nota (com o link para o faturamento). */
export function origemHtml(r) {
    if (r.origem !== "nota") return '<span class="badge badge-light border">Acerto manual</span>';
    return `<a href="${base()}/financial/billings/view/${escapar(r.nota_codigo)}" class="grid-numero" title="Abrir a nota">NF ${escapar(r.nota || r.nota_codigo)}</a>`;
}

/** Selo da situação: estornado, estorno de outro acerto ou nada. */
export function seloSituacao(r) {
    if (r.estornado_por) return `<span class="badge badge-secondary" title="Desfeito pelo acerto ${escapar(r.estornado_por)}">Estornado (${escapar(r.estornado_por)})</span>`;
    if (r.estorno_de) return `<span class="badge badge-warning" title="Este acerto desfez o acerto ${escapar(r.estorno_de)}">Estorno do ${escapar(r.estorno_de)}</span>`;
    return '<span class="grid-subtitulo">—</span>';
}

export function quantidadeHtml(r) {
    const sinal = r.ent_sai === "S" ? "−" : "+";
    return `<span class="grid-numero ${r.ent_sai === "S" ? "text-danger" : "text-success"}">${sinal} ${qtd(r.quantidade)}</span> <small class="text-muted">${escapar(r.unidade)}</small>`;
}

function colunaAcoes(r) {
    return `
        <div class="btn-group">
            <button type="button" class="btn btn-sm btn-light border btn-ver-movimento" data-codigo="${escapar(r.codigo)}">Ver</button>
            ${botaoMaisAcoes(menuAcoes(r))}
        </div>`;
}

// Desenho das colunas próprias da tela (pelo tipo do catálogo); as demais usam formatarValor()
const DESENHOS = {
    data_hora: (r) => `<div class="grid-numero">${dataBr(r.data)}</div><div class="grid-subtitulo">${escapar(r.hora || "")}</div>`,
    terceiro: (r) => `<div class="grid-titulo">${escapar(r.terceiro_nome)}</div><div class="grid-subtitulo">${r.cli_for === "F" ? "Fornecedor" : "Cliente"} ${escapar(r.cod_cli_for)}</div>`,
    produto: (r) => `<div class="grid-titulo">${escapar(r.produto_descricao)}</div><div class="grid-subtitulo">${escapar(r.produto)}${r.produto_referencia ? ` · Ref. ${escapar(r.produto_referencia)}` : ""}${r.produto_ativo === "N" ? " · inativo" : ""}</div>`,
    ent_sai: (r) => seloEntSai(r.ent_sai),
    quantidade_unidade: (r) => quantidadeHtml(r),
    origem_mpt: (r) => origemHtml(r),
    historico: (r) => (r.historico ? `<div class="text-truncate" style="max-width:22rem" title="${escapar(r.historico)}">${escapar(r.historico)}</div>` : '<span class="grid-subtitulo">—</span>'),
    situacao_mpt: (r) => seloSituacao(r),
};
const PRIORIDADE = { codigo: 1, terceiro: 2, produto: 3, quantidade: 4, ent_sai: 5, data: 6 };
const DIREITA = new Set(["moeda", "quantidade", "numero", "quantidade_unidade"]);

const desenharCelula = (c, r) => (DESENHOS[c.tipo] ? DESENHOS[c.tipo](r) : formatarValor(c, r[c.dado]));

function avisarFalha(erro, contexto) {
    const status = erro && erro.message ? (erro.message.match(/HTTP error: (\d+)/) || [])[1] : "";
    toastr["error"](status === "403"
        ? "Você não tem permissão para consultar os acertos MPT (324.01) nem a movimentação de saldo/R.M.A. (325.01)."
        : status === "422" ? "O filtro avançado tem uma condição inválida. Revise o filtro." : `Não foi possível carregar ${contexto}. Tente novamente.`);
}

/**
 * Grid dos movimentos com as colunas escolhidas. Devolve { tabela, ordenacao } — ordenacao: índice da coluna -> campo da API.
 * Ordem inicial: data e hora, dos mais recentes para os mais antigos (como a consulta do desktop).
 */
export function criarListagem({ getFiltros, aoCarregar, colunas }) {
    $("#grid-lista").html(`
        <table id="datatable-mpt-lista" class="table grid-padrao">
            <thead><tr><th></th>${colunas.map((c) => `<th${DIREITA.has(c.tipo) && c.coluna !== "codigo" ? ' class="text-right"' : ""}>${escapar(c.rotulo)}</th>`).join("")}<th></th></tr></thead>
            <tbody></tbody>
        </table>`);
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    const ultima = colunas.length + 1;
    const inicial = colunas.findIndex((c) => c.coluna === "data") + 1 || 1;

    const tabela = $("#datatable-mpt-lista").DataTable({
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
                orderable: !!c.ordem,
                responsivePriority: prioridadeColuna(PRIORIDADE, c, i),
                className: DIREITA.has(c.tipo) && c.coluna !== "codigo" ? "text-right text-nowrap" : c.tipo === "data_hora" ? "text-nowrap" : "",
            })),
            { targets: ultima, orderable: false, responsivePriority: 2, className: "text-right text-nowrap" },
        ],
        select: { style: "multi", selector: "td:first-child" },
        ajax: (data, callback) => {
            const ordem = data.order && data.order[0] ? data.order[0] : { column: inicial, dir: "desc" };
            const params = {
                offset: data.start,
                limit: data.length,
                ordem: JSON.stringify([{ campo: ordenacao[ordem.column] || "data", ordem: ordem.dir }]),
                colunas: colunas.map((c) => c.coluna).join(","),
            };
            Object.entries(getFiltros()).forEach(([k, v]) => { if (v !== "" && v !== undefined) params[k] = v; });
            api_get("/acerto_mpt/", params)
                .then((response) => {
                    if (typeof response === "string") throw new Error(response);
                    const lista = response && Array.isArray(response.data) ? response.data : [];
                    const total = response && response.total ? parseInt(response.total, 10) : 0;
                    registros.clear();
                    lista.forEach((r) => registros.set(String(r.codigo), r));
                    callback({
                        draw: data.draw, recordsTotal: total, recordsFiltered: total,
                        data: lista.map((r) => [r.codigo, ...colunas.map((c) => desenharCelula(c, r)), colunaAcoes(r)]),
                    });
                })
                .catch((erro) => {
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    avisarFalha(erro, "os movimentos MPT");
                });
        },
    });
    if (aoCarregar) tabela.on("draw", () => aoCarregar(tabela.page.info().recordsDisplay));
    return { tabela, ordenacao };
}

/* ------------------------------------------------------------------ relatório 325: saldos, resumos e extrato */

const moeda = (v) => (Number(v) || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const ROTULO_VALOR = { custo: "Valor (custo médio)", unitario: "Valor (unitário)" };
const CAMPO_VALOR = { custo: "valor_custo", unitario: "valor_unitario" };
const saldoHtml = (v, unidade = "") => `<b class="grid-numero ${Number(v) < 0 ? "text-danger" : ""}">${qtd(v)}</b>${unidade ? ` <small class="text-muted">${escapar(unidade)}</small>` : ""}`;
const terceiroCelula = (r) => `<div class="grid-titulo">${escapar(r.terceiro_nome)}</div><div class="grid-subtitulo">${r.cli_for === "F" ? "Fornecedor" : "Cliente"} ${escapar(r.cod_cli_for)}${r.terceiro_doc ? ` · ${escapar(r.terceiro_doc)}` : ""}</div>`;
const produtoCelula = (r) => `<div class="grid-titulo">${escapar(r.produto_descricao)}</div><div class="grid-subtitulo">${escapar(r.produto)}${r.produto_referencia ? ` · Ref. ${escapar(r.produto_referencia)}` : ""}${r.controla_lote === "S" ? " · lote/série" : ""}</div>`;

/**
 * Colunas das visões de saldo pelo agrupamento: par (cliente/fornecedor e produto), terceiro ou produto.
 * Cada coluna: { campo (ordenação na API), rotulo, direita, desenho(r), total(totais) }.
 */
function colunasSaldos({ agrupar, valor, comAnterior }) {
    const c = [];
    if (agrupar !== "produto") c.push({ campo: "terceiro", rotulo: "Cliente/fornecedor", desenho: terceiroCelula, total: () => "<b>Total</b>", prioridade: 1 });
    if (agrupar !== "terceiro") c.push({ campo: "produto", rotulo: "Produto", desenho: produtoCelula, total: () => (agrupar === "produto" ? "<b>Total</b>" : ""), prioridade: agrupar === "produto" ? 1 : 2 });
    if (agrupar === "terceiro") c.push({ campo: "produtos", rotulo: "Produtos", direita: true, desenho: (r) => `<span class="grid-numero">${r.produtos}</span>`, total: () => "", prioridade: 6 });
    if (agrupar === "produto") c.push({ campo: "terceiros", rotulo: "Clientes/fornec.", direita: true, desenho: (r) => `<span class="grid-numero">${r.terceiros}</span>`, total: () => "", prioridade: 6 });
    if (comAnterior) c.push({ campo: "anterior", rotulo: "Saldo anterior", direita: true, desenho: (r) => `<span class="grid-numero">${qtd(r.anterior)}</span>`, total: (t) => `<b class="grid-numero">${qtd(t.anterior)}</b>`, prioridade: 5 });
    c.push({ campo: "entradas", rotulo: "Entradas", direita: true, desenho: (r) => `<span class="grid-numero text-success">${qtd(r.entradas)}</span>`, total: (t) => `<b class="grid-numero">${qtd(t.entradas)}</b>`, prioridade: 5 });
    c.push({ campo: "saidas", rotulo: "Saídas", direita: true, desenho: (r) => `<span class="grid-numero text-danger">${qtd(r.saidas)}</span>`, total: (t) => `<b class="grid-numero">${qtd(t.saidas)}</b>`, prioridade: 5 });
    c.push({ campo: "saldo", rotulo: comAnterior ? "Saldo final" : "Saldo", direita: true, desenho: (r) => saldoHtml(r.saldo, agrupar === "terceiro" ? "" : r.unidade), total: (t) => saldoHtml(t.saldo), prioridade: 3 });
    if (valor) c.push({ campo: CAMPO_VALOR[valor], rotulo: ROTULO_VALOR[valor], direita: true, desenho: (r) => `<span class="grid-numero">${moeda(r[CAMPO_VALOR[valor]])}</span>`, total: (t) => `<b class="grid-numero">${moeda(t[CAMPO_VALOR[valor]])}</b>`, prioridade: 4 });
    c.push({ campo: "ultimo", rotulo: "Último movimento", desenho: (r) => `<span class="grid-numero">${dataBr(r.ultimo)}</span><div class="grid-subtitulo">${r.movimentos} ${r.movimentos === 1 ? "movimento" : "movimentos"}${comAnterior ? " no período" : ""}</div>`, total: (t) => `<span class="grid-subtitulo">${(t.movimentos || 0).toLocaleString("pt-BR")} movimentos</span>`, prioridade: 7 });
    return c;
}

/**
 * Grid das visões "Saldos" (par), "Resumo por cliente/fornecedor" (terceiro) e "Resumo por produto" (produto), com o
 * total de todos os registros no rodapé (GET /acerto_mpt/saldos?agrupar=). Devolve { tabela, ordenacao }.
 */
export function criarResumo({ getFiltros, aoCarregar, agrupar, valor }) {
    const filtros = getFiltros();
    const colunas = colunasSaldos({ agrupar, valor, comAnterior: !!filtros.data_inicial });
    const comAcoes = agrupar === "par";
    $("#grid-lista").html(`
        <table id="datatable-mpt-saldos" class="table grid-padrao">
            <thead><tr>${colunas.map((c) => `<th${c.direita ? ' class="text-right"' : ""}>${c.rotulo}</th>`).join("")}${comAcoes ? "<th></th>" : ""}</tr></thead>
            <tbody></tbody>
            <tfoot><tr class="mpt-total font-weight-bold">${colunas.map((c) => `<td${c.direita ? ' class="text-right text-nowrap"' : ""}></td>`).join("")}${comAcoes ? "<td></td>" : ""}</tr></tfoot>
        </table>`);
    const ordenacao = Object.fromEntries(colunas.map((c, i) => [i, c.campo]));
    const desenharTotal = (t) => $("#datatable-mpt-saldos tfoot td").each((i, td) => { if (colunas[i]) $(td).html(t ? colunas[i].total(t) : ""); });
    const tabela = $("#datatable-mpt-saldos").DataTable({
        responsive: true,
        autoWidth: false,
        processing: true,
        serverSide: true,
        searching: false,
        pageLength: 25,
        lengthMenu: [[10, 25, 50, 100], [10, 25, 50, 100]],
        order: [[0, "asc"]],
        language: IDIOMA_DATATABLE,
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: [
            ...colunas.map((c, i) => ({ targets: i, className: c.direita ? "text-right text-nowrap" : "", responsivePriority: c.prioridade })),
            ...(comAcoes ? [{ targets: colunas.length, orderable: false, responsivePriority: 4, className: "text-right text-nowrap" }] : []),
        ],
        ajax: (data, callback) => {
            const ordem = data.order && data.order[0] ? data.order[0] : { column: 0, dir: "asc" };
            const params = { agrupar, offset: data.start, limit: data.length, ordem: JSON.stringify([{ campo: ordenacao[ordem.column] || "terceiro", ordem: ordem.dir }]) };
            Object.entries(getFiltros()).forEach(([k, v]) => { if (v !== "" && v !== undefined) params[k] = v; });
            api_get("/acerto_mpt/saldos", params)
                .then((response) => {
                    if (typeof response === "string") throw new Error(response);
                    const lista = response && Array.isArray(response.data) ? response.data : [];
                    desenharTotal(lista.length ? response.totais : null);
                    callback({
                        draw: data.draw, recordsTotal: Number(response.total) || 0, recordsFiltered: Number(response.total) || 0,
                        data: lista.map((r) => [
                            ...colunas.map((c) => c.desenho(r)),
                            ...(comAcoes ? [`<button type="button" class="btn btn-sm btn-light border btn-ver-movimentos" data-cli-for="${escapar(r.cli_for)}" data-terceiro="${escapar(r.cod_cli_for)}" data-terceiro-nome="${escapar(r.terceiro_nome)}" data-produto="${escapar(r.produto)}" data-produto-nome="${escapar(r.produto_descricao)}">Movimentos</button>`] : []),
                        ]),
                    });
                })
                .catch((erro) => {
                    desenharTotal(null);
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    avisarFalha(erro, "os saldos MPT");
                });
        },
    });
    if (aoCarregar) tabela.on("draw", () => aoCarregar(tabela.page.info().recordsDisplay));
    return { tabela, ordenacao };
}

const GRUPOS_POR_PAGINA = 20;

/** Bloco de um cliente/fornecedor + produto do extrato: saldo anterior, movimentos com o saldo corrido e saldo final. */
function blocoExtrato(g, valor) {
    const comValor = !!valor;
    const colunas = 7 + (comValor ? 1 : 0);
    const linhas = g.movimentos_lista.map((m) => `
        <tr class="linha-movimento" data-codigo="${escapar(m.codigo)}" tabindex="0" title="Abrir o movimento ${escapar(m.codigo)}">
            <td class="text-nowrap"><span class="grid-numero">${dataBr(m.data)}</span><div class="grid-subtitulo">${escapar(m.hora || "")} · nº ${escapar(m.codigo)}</div></td>
            <td>${seloEntSai(m.ent_sai)}</td>
            <td class="text-right text-nowrap">${quantidadeHtml(m)}</td>
            <td class="text-right text-nowrap">${saldoHtml(m.saldo)}</td>
            <td>${origemHtml(m)}</td>
            <td>${m.historico ? `<div class="text-truncate" style="max-width:20rem" title="${escapar(m.historico)}">${escapar(m.historico)}</div>` : '<span class="grid-subtitulo">—</span>'}
                ${m.lotes ? `<div class="grid-subtitulo"><i class="fas fa-tags mr-1" aria-hidden="true"></i>${escapar(m.lotes)}</div>` : ""}</td>
            <td class="grid-subtitulo">${escapar(m.responsavel_nome || "")}</td>
            ${comValor ? `<td class="text-right text-nowrap"><span class="grid-numero">${moeda(m[CAMPO_VALOR[valor]])}</span><div class="grid-subtitulo">${moeda(valor === "custo" ? m.custo : m.unitario)} / ${escapar(m.unidade || "")}</div></td>` : ""}
        </tr>`).join("");
    const mais = g.mais_movimentos ? `<tr><td colspan="${colunas}" class="text-center grid-subtitulo">Mais ${g.mais_movimentos.toLocaleString("pt-BR")} movimentos neste período: use Exportar para ver todos.</td></tr>` : "";
    return `
        <div class="card mpt-extrato-grupo mb-3">
            <div class="card-header d-flex flex-wrap justify-content-between align-items-start" style="gap:.5rem">
                <div>${terceiroCelula(g)}</div>
                <div class="text-md-right">${produtoCelula(g)}</div>
            </div>
            <div class="card-body p-0 table-responsive">
                <table class="table grid-padrao mb-0">
                    <thead><tr><th>Data</th><th>E/S</th><th class="text-right">Quantidade</th><th class="text-right">Saldo</th><th>Origem</th><th>Histórico</th><th>Responsável</th>${comValor ? `<th class="text-right">${ROTULO_VALOR[valor]}</th>` : ""}</tr></thead>
                    <tbody>
                        <tr class="mpt-saldo-linha table-light"><td colspan="3"><b>Saldo anterior</b></td><td class="text-right text-nowrap">${saldoHtml(g.anterior, g.unidade)}</td><td colspan="${colunas - 4}"></td></tr>
                        ${linhas}${mais}
                        <tr class="mpt-saldo-linha table-light"><td colspan="3"><b>Saldo final</b> <span class="grid-subtitulo">· entradas ${qtd(g.entradas)} · saídas ${qtd(g.saidas)}</span></td>
                            <td class="text-right text-nowrap">${saldoHtml(g.saldo_final, g.unidade)}</td><td colspan="${colunas - 4 - (comValor ? 1 : 0)}"></td>
                            ${comValor ? `<td class="text-right text-nowrap"><b class="grid-numero">${moeda(g[CAMPO_VALOR[valor]])}</b></td>` : ""}</tr>
                    </tbody>
                </table>
            </div>
        </div>`;
}

/**
 * Visão "Extrato" (GET /acerto_mpt/extrato): blocos por cliente/fornecedor + produto, 20 por vez ("Mostrar mais").
 * Devolve { tabela: null, ordenacao: {}, recarregar, total } — total = movimentos do período (para a exportação).
 */
export function criarExtrato({ getFiltros, aoCarregar, valor }) {
    $("#grid-lista").html(`
        <div class="d-flex flex-wrap justify-content-between align-items-center px-3 pt-3 mb-2" style="gap:.5rem">
            <div id="extrato_totais" class="grid-subtitulo" aria-live="polite"></div>
            <div class="form-inline">
                <label for="extrato_ordem" class="mr-2 mb-0">Ordenar por</label>
                <select id="extrato_ordem" class="form-control form-control-sm">
                    <option value="terceiro">Cliente/fornecedor</option>
                    <option value="produto">Produto</option>
                </select>
            </div>
        </div>
        <div id="extrato_grupos" class="px-3"></div>
        <div class="text-center pb-3"><button type="button" id="extrato_mais" class="btn btn-outline-secondary d-none">Mostrar mais</button></div>`);
    let offset = 0;
    let total = 0;
    let movimentos = 0;
    let carregando = null;
    const $grupos = $("#extrato_grupos");

    const carregar = (doInicio) => {
        if (doInicio) offset = 0;
        const params = { offset, limit: GRUPOS_POR_PAGINA, ordem: JSON.stringify([{ campo: $("#extrato_ordem").val() || "terceiro", ordem: "asc" }]) };
        Object.entries(getFiltros()).forEach(([k, v]) => { if (v !== "" && v !== undefined) params[k] = v; });
        if (doInicio) $grupos.html('<div class="text-center text-muted py-4"><i class="fas fa-spinner fa-spin mr-1"></i> Carregando o extrato...</div>');
        $("#extrato_mais").prop("disabled", true);
        const pedido = api_get("/acerto_mpt/extrato", params);
        carregando = pedido;
        return pedido
            .then((r) => {
                if (carregando !== pedido) return;
                if (typeof r === "string") throw new Error(r);
                const lista = r && Array.isArray(r.data) ? r.data : [];
                total = Number(r.total) || 0;
                movimentos = Number(r.totais && r.totais.movimentos) || 0;
                const html = lista.map((g) => blocoExtrato(g, valor)).join("");
                if (doInicio) $grupos.html(html || '<div class="text-center text-muted py-4">Nenhum movimento encontrado com os filtros aplicados.</div>');
                else $grupos.append(html);
                offset += lista.length;
                const t = r.totais || {};
                $("#extrato_totais").html(total
                    ? `Mostrando ${offset.toLocaleString("pt-BR")} de ${total.toLocaleString("pt-BR")} · saldo anterior <b>${qtd(t.anterior)}</b> · entradas <b>${qtd(t.entradas)}</b> · saídas <b>${qtd(t.saidas)}</b> · saldo final <b>${qtd(t.saldo)}</b>${valor ? ` · ${ROTULO_VALOR[valor].toLowerCase()} <b>${moeda(t[CAMPO_VALOR[valor]])}</b>` : ""}`
                    : "");
                $("#extrato_mais").toggleClass("d-none", offset >= total).prop("disabled", false);
                if (aoCarregar) aoCarregar(total);
            })
            .catch((erro) => {
                if (carregando !== pedido) return;
                $grupos.html("");
                $("#extrato_totais").html("");
                $("#extrato_mais").addClass("d-none");
                if (aoCarregar) aoCarregar(0);
                avisarFalha(erro, "o extrato MPT");
            });
    };
    $("#extrato_mais").on("click", () => carregar(false));
    $("#extrato_ordem").on("change", () => carregar(true));
    carregar(true);
    return { tabela: null, ordenacao: {}, recarregar: () => carregar(true), total: () => movimentos, ordem: () => $("#extrato_ordem").val() || "terceiro" };
}

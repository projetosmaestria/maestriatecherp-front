import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { botaoMaisAcoes, escapar, qtd, dataBr } from "../../../helpers/acoes_registro.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";
import { quantidadeMontar, editado } from "./montar.js";
import { itensMenu, lembrar, selosProduto, selosPedido } from "./lote.js";

/*
 * Grid das Necessidades de montagem (API /necessidade_montagem): um item de pedido por linha. A coluna 0 (caixa de
 * seleção e chave da prévia) leva "pedido:sequencia". "Montar" é editável na própria linha: o valor digitado fica no
 * sessionStorage (utils/montar.js) e vale para gerar o lote e para a exportação. As colunas e a ordem são as escolhidas
 * pelo usuário (GET /grid_preferencia/necessidade_montagem).
 */

const vazio = '<span class="grid-subtitulo">—</span>';
const numero = (v, o, destaque = false) => (v === null || v === undefined ? vazio
    : `<span class="grid-numero${destaque && v > 0 ? " font-weight-bold" : ""}${Number(v) < 0 ? " text-danger" : ""}">${qtd(v, Math.min(o.casas ?? 4, 4))}</span>`);

const SITUACAO = { AI: "badge-info", AP: "badge-info", FP: "badge-warning", EA: "badge-light border" };

function colunaPedido(o) {
    const selos = [`<span class="badge ${SITUACAO[o.situacao] || "badge-light border"}">${escapar(o.situacao_texto)}</span>`];
    selos.push(...selosPedido(o));
    return `<div class="grid-titulo"><span class="grid-numero">${escapar(o.pedido)}</span><span class="grid-subtitulo"> · item ${escapar(o.sequencia)}</span>${o.id_interna ? ` <span class="grid-subtitulo">(${escapar(o.id_interna)})</span>` : ""}</div>
        <div class="grid-subtitulo">${escapar(o.cliente_nome || `Cliente ${o.cliente}`)}</div><div class="mt-1">${selos.join(" ")}</div>`;
}

function colunaProduto(o) {
    const sub = [`<span class="grid-numero">${escapar(o.produto)}</span>`];
    if (o.referencia) sub.push(`ref. ${escapar(o.referencia)}`);
    if (o.setor_nome) sub.push(escapar(o.setor_nome));
    return `<div class="grid-titulo">${escapar(o.descricao)}</div>${o.complemento ? `<div class="small">${escapar(o.complemento)}</div>` : ""}<div class="grid-subtitulo">${sub.join(" · ")}</div>${selosProduto(o).length ? `<div class="mt-1">${selosProduto(o).join(" ")}</div>` : ""}`;
}

const colunaPrevisao = (o) => (o.previsao ? `<span class="text-nowrap">${dataBr(o.previsao)}</span>` : '<span class="grid-subtitulo">sem previsão</span>')
    + (o.data_pedido ? `<div class="grid-subtitulo text-nowrap">pedido ${dataBr(o.data_pedido)}</div>` : "");

/** "Montar" editável: o valor da grid (ou o digitado), o sugerido quando alterado e "voltar ao sugerido". */
export function colunaMontar(o) {
    const valor = quantidadeMontar(o);
    const mudou = editado(o.chave);
    const passo = o.fracionavel === "N" ? "1" : "any";
    return `<div class="nm-montar${mudou ? " nm-alterado" : ""}">
        <div class="input-group input-group-sm">
            <input type="number" class="form-control text-right nm-montar-campo" min="0" step="${passo}" value="${valor}" data-chave="${escapar(o.chave)}"
                aria-label="Quantidade a montar de ${escapar(o.descricao)} no pedido ${escapar(o.pedido)}" title="Quantidade a montar (${escapar(o.unidade)})">
            <div class="input-group-append"><span class="input-group-text">${escapar(o.unidade)}</span></div>
        </div>
        ${mudou ? `<div class="grid-subtitulo text-nowrap">sugerido ${qtd(o.montar, 4)} <a href="#" class="nm-voltar-sugerido" data-chave="${escapar(o.chave)}" title="Voltar ao sugerido"><i class="fas fa-undo"></i></a></div>` : ""}
    </div>`;
}

const colunaNecessidade = (o) => numero(o.necessidade, o, true)
    + (o.disponivel !== null && o.disponivel !== undefined ? `<div class="grid-subtitulo text-nowrap" title="Estoque disponível para este item">disp. ${qtd(o.disponivel, 4)}</div>` : "");

// Tipos próprios das colunas (catálogo em api/controllers/compra/necessidade_montagem_filtros.js)
const DESENHOS = {
    pedido_montagem: colunaPedido, previsao_montagem: colunaPrevisao, produto_montagem: colunaProduto,
    necessidade_montagem: colunaNecessidade, montar_editavel: colunaMontar,
};
const PRIORIDADE = { produto: 1, pedido: 2, montar: 3, necessidade: 4, nao_faturado: 5, previsao: 6 };
const DIREITA = new Set(["quantidade", "necessidade_montagem", "montar_editavel"]);
const DICAS = {
    estoque_real: "Estoque real do produto no setor do pedido, pela fórmula de Parâmetros",
    montando: "A produzir nos lotes de montagem abertos do setor",
    em_lote: "A produzir nos lotes abertos deste pedido e item",
    falta: "Não faturado menos o que já está em lote para o item",
    disponivel: "O que sobra do estoque para este item, depois dos pedidos com previsão anterior",
};
// Textos curtos não quebram: com o min-width de .grid-quebra a coluna empurrava outras para o "+"
const CURTAS = new Set(["unidade", "codigo", "id_interna", "data_pedido", "data_cadastro"]);

function classeColuna(c) {
    if (c.tipo === "montar_editavel") return "text-right nm-celula-montar";
    if (DIREITA.has(c.tipo)) return "text-right";
    if (CURTAS.has(c.coluna)) return "text-nowrap";
    return ["texto", "pedido_montagem", "produto_montagem"].includes(c.tipo) ? "grid-quebra" : "";
}

function desenharCelula(c, o) {
    if (DESENHOS[c.tipo]) return DESENHOS[c.tipo](o);
    if (c.tipo === "quantidade") return numero(o[c.dado], o);
    return formatarValor(c, o[c.dado]);
}

function htmlTabela(colunas) {
    return `
        <table id="datatable-necessidade-montagem" class="table grid-padrao">
            <thead><tr><th></th>${colunas.map((c) => `<th${DIREITA.has(c.tipo) ? ' class="text-right"' : ""}${DICAS[c.coluna] ? ` title="${escapar(DICAS[c.coluna])}"` : ""}>${escapar(c.rotulo)}</th>`).join("")}<th></th></tr></thead>
            <tbody></tbody>
        </table>`;
}

function reorganizarGrid() {
    if ($.fn.dataTable.isDataTable("#datatable-necessidade-montagem")) $("#datatable-necessidade-montagem").DataTable().columns.adjust().responsive.recalc();
}
let temporizadorGrid = null;
const reorganizarDepois = () => { clearTimeout(temporizadorGrid); temporizadorGrid = setTimeout(reorganizarGrid, 400); };
$(window).on("resize.necessidadeMontagem", reorganizarDepois);
$(document).on("collapsed.lte.pushmenu.necessidadeMontagem shown.lte.pushmenu.necessidadeMontagem", reorganizarDepois);

/** Cria a grid com as colunas escolhidas (na ordem). Devolve { tabela, ordenacao, resposta } — resposta(): a última da API (total, totais, contexto). */
export function criarListagem({ getFiltros, aoCarregar, colunas }) {
    $("#datatable-list-necessidade-montagem").html(htmlTabela(colunas));
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    const ultima = colunas.length + 1;
    // Ordem de início: a previsão (a ordem em que o estoque é consumido); sem a coluna na grid, a API usa a mesma
    const previsao = colunas.findIndex((c) => c.coluna === "previsao") + 1;
    let ultima_resposta = null;
    // A primeira carga (ao abrir ou voltar do lote) refaz a conta sem o cache de 60 s da API
    let recalcular = true;

    const tabela = $("#datatable-necessidade-montagem").DataTable({
        responsive: true,
        autoWidth: false,
        processing: true,
        serverSide: true,
        searching: false,
        pageLength: 25,
        lengthMenu: [[10, 25, 50, 100], [10, 25, 50, 100]],
        order: previsao ? [[previsao, "asc"]] : [],
        language: { ...IDIOMA_DATATABLE, processing: "Calculando as necessidades…" },
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: [
            { targets: 0, orderable: false, checkboxes: { selectRow: true }, responsivePriority: 1, className: "all" },
            ...colunas.map((c, i) => ({ targets: i + 1, orderable: !!c.ordem, responsivePriority: prioridadeColuna(PRIORIDADE, c, i), className: classeColuna(c) })),
            { targets: ultima, orderable: false, responsivePriority: 5, className: "text-right text-nowrap" },
        ],
        select: { style: "multi", selector: "td:first-child" },
        createdRow: (linha, dados) => $(linha).attr("data-codigo", dados.chave),
        ajax: (data, callback) => {
            const ordem = data.order && data.order[0] ? data.order[0] : { column: previsao, dir: "asc" };
            const params = {
                ...getFiltros(),
                offset: data.start,
                limit: data.length,
                ordem: JSON.stringify([{ campo: ordenacao[ordem.column] || "previsao", ordem: ordem.dir }]),
                colunas: colunas.map((c) => c.coluna).join(","),
                recalcular: recalcular ? "1" : "",
            };
            recalcular = false;
            Object.keys(params).forEach((k) => { if (params[k] === "" || params[k] === undefined) delete params[k]; });
            api_get("/necessidade_montagem/", params)
                .then((r) => {
                    ultima_resposta = r || null;
                    const lista = r && Array.isArray(r.data) ? r.data : [];
                    const total = r && r.total ? parseInt(r.total, 10) : 0;
                    callback({
                        draw: data.draw, recordsTotal: total, recordsFiltered: total,
                        data: lista.map((o) => {
                            lembrar(o);
                            const linha = { chave: o.chave, 0: o.chave };
                            colunas.forEach((c, i) => { linha[i + 1] = desenharCelula(c, o); });
                            linha[ultima] = `<div class="btn-group"><button type="button" class="btn btn-sm btn-light border nm-ver-previa" data-chave="${escapar(o.chave)}" title="Ver a conta, a composição e os lotes">Ver</button>${botaoMaisAcoes(itensMenu(o))}</div>`;
                            return linha;
                        }),
                    });
                })
                .catch((erro) => {
                    console.error("Necessidades de montagem:", erro);
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    toastr["error"]("Não foi possível calcular as necessidades de montagem agora. Revise o filtro avançado ou tente novamente.");
                });
        },
    });
    if (aoCarregar) tabela.on("draw", () => aoCarregar(ultima_resposta));
    tabela.one("draw", () => {
        reorganizarGrid();
        if (document.fonts && document.fonts.ready) document.fonts.ready.then(reorganizarGrid);
    });
    return { tabela, ordenacao, resposta: () => ultima_resposta, recalcularNaProxima: () => { recalcular = true; } };
}

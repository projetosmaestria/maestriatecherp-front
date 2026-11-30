import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";
import { botaoMaisAcoes, escapar, qtd, moeda, dataBr } from "../../../helpers/acoes_registro.js";
import { itensMenu, lembrar } from "./acoes.js";

/*
 * Grid de Vendas > Relatórios gerenciais > Produtos pendentes (API /produtos_pendentes), com as colunas escolhidas
 * pelo usuário. A coluna 0 (caixas de seleção) leva a chave do item (pedido:produto:referência; na visão consolidada,
 * o código do produto). Nas visões agrupadas, cada grupo ganha uma linha de cabeçalho com o subtotal do grupo inteiro
 * (devolvido pela API em `grupos`), repetida no alto da página quando o grupo continua de uma página para outra.
 */

const ATENDIMENTO = {
    atende: ['badge-success', "Atende", "O estoque atende o item inteiro"],
    parcial: ["badge-warning", "Parcial", "O estoque atende só parte do item"],
    sem: ["badge-danger", "Sem estoque", "O estoque já foi para pedidos mais antigos (ou está zerado)"],
};

let casas = { quantidade: 3, unitario: 2 };
export const definirCasas = (c) => { if (c) casas = c; };
const q = (v) => qtd(v, casas.quantidade);

function colunaProduto(o) {
    const codigos = [`<span class="grid-numero">${escapar(o.produto)}</span>`];
    if (o.identificacao_1) codigos.push(escapar(o.identificacao_1));
    if (o.referencia) codigos.push(`ref. ${escapar(o.referencia)}`);
    const complemento = o.complemento ? `<div class="grid-subtitulo">${escapar(o.complemento)}</div>` : "";
    return `<div class="grid-titulo">${escapar(o.descricao)}</div><div class="grid-subtitulo">${codigos.join(" · ")}</div>${complemento}`;
}

function colunaPedido(o) {
    if (!o.pedido) return `<span class="grid-subtitulo">${escapar(o.pedidos_qtd)} pedidos</span>`;
    const selos = [];
    if (o.destacado === "S") selos.push('<span class="badge badge-info" title="Pedido destacado">destacado</span>');
    const qtdPedidos = o.pedidos_qtd > 1 ? ` <span class="grid-subtitulo">+${o.pedidos_qtd - 1}</span>` : "";
    return `<a href="${window.base_url || ""}/sales/details_view/${encodeURIComponent(o.pedido)}" class="grid-numero pp-abrir-pedido" title="Abrir o pedido">${escapar(o.pedido)}</a>${qtdPedidos}`
        + (o.situacao_nome ? `<div class="grid-subtitulo">${escapar(o.situacao_nome)}</div>` : "") + (selos.length ? `<div>${selos.join(" ")}</div>` : "");
}

function colunaCliente(o) {
    if (!o.cliente_nome) return '<span class="grid-subtitulo">—</span>';
    const sub = [o.cliente_razao, o.cliente_local].filter(Boolean).map(escapar).join(" · ");
    return `<div class="grid-titulo">${escapar(o.cliente_nome)}</div>${sub ? `<div class="grid-subtitulo">${sub}</div>` : ""}`;
}

export function colunaAtendimento(o) {
    const [classe, texto, dica] = ATENDIMENTO[o.atendimento] || ATENDIMENTO.sem;
    const detalhe = o.atendimento === "parcial" ? `<div class="grid-subtitulo">atende ${q(o.atendivel)}</div>` : "";
    const completo = o.pedido_completo === "S" && o.pedido ? '<div class="grid-subtitulo" title="Todos os itens do pedido são atendidos pelo estoque">pedido completo</div>' : "";
    return `<span class="badge ${classe}" title="${escapar(dica)}">${texto}</span>${detalhe}${completo}`;
}

function colunaQuantidade(c, o) {
    const v = o[c.dado];
    if (v === null || v === undefined) return '<span class="grid-subtitulo">—</span>';
    const destaque = c.coluna === "pendente" ? " font-weight-bold" : "";
    const negativo = Number(v) < 0 ? " text-danger" : "";
    const unidade = c.coluna === "pendente" && o.unidade ? ` <span class="grid-subtitulo">${escapar(o.unidade)}</span>` : "";
    return `<span class="grid-numero${destaque}${negativo}">${q(v)}</span>${unidade}`;
}

const DESENHOS = {
    produto_pendente: colunaProduto,
    pedido_pendente: colunaPedido,
    cliente_pendente: colunaCliente,
    atendimento: colunaAtendimento,
};
const PRIORIDADE = { produto: 1, pendente: 2, atendimento: 3, pedido: 4 };
const DIREITA = new Set(["moeda", "quantidade"]);
const CURTAS = new Set(["unidade"]);

function classeColuna(c) {
    if (DIREITA.has(c.tipo)) return "text-right text-nowrap";
    if (CURTAS.has(c.coluna) || ["data", "atendimento", "pedido_pendente"].includes(c.tipo)) return "text-nowrap";
    return ["texto", "produto_pendente", "cliente_pendente"].includes(c.tipo) ? "grid-quebra" : "";
}

function desenharCelula(c, o) {
    if (DESENHOS[c.tipo]) return DESENHOS[c.tipo](o);
    if (c.tipo === "quantidade") return colunaQuantidade(c, o);
    if (c.tipo === "moeda") return o[c.dado] === null || o[c.dado] === undefined ? '<span class="grid-subtitulo">—</span>' : `<span class="grid-numero">${c.coluna === "ult_custo" ? qtd(o[c.dado], casas.unitario) : moeda(o[c.dado])}</span>`;
    return formatarValor(c, o[c.dado]);
}

function htmlTabela(colunas) {
    return `
        <table id="datatable-pendentes-lista" class="table grid-padrao">
            <thead>
                <tr>
                    <th></th>
                    ${colunas.map((c) => `<th${DIREITA.has(c.tipo) ? ' class="text-right"' : ""}>${escapar(c.rotulo)}</th>`).join("")}
                    <th></th>
                </tr>
            </thead>
            <tbody></tbody>
        </table>`;
}

/** Texto do subtotal de um grupo (cabeçalho do grupo na grid). */
function textoTotais(t, verCustos) {
    if (!t) return "";
    const partes = [`${t.linhas.toLocaleString("pt-BR")} ${t.linhas === 1 ? "item" : "itens"}`, `pendente ${q(t.pendente)}`, `estoque atende ${q(t.atendivel)}`];
    if (verCustos && t.custo_total !== null && t.custo_total !== undefined) partes.push(`custo ${moeda(t.custo_total)}`);
    return partes.join(" · ");
}

/** Recalcula larguras e colunas no "+" da grid atual. */
function reorganizarGrid() {
    if ($.fn.dataTable.isDataTable("#datatable-pendentes-lista")) $("#datatable-pendentes-lista").DataTable().columns.adjust().responsive.recalc();
}
let temporizadorGrid = null;
const reorganizarDepois = () => { clearTimeout(temporizadorGrid); temporizadorGrid = setTimeout(reorganizarGrid, 400); };
$(window).on("resize.pendentesGrid", reorganizarDepois);
$(document).on("collapsed.lte.pushmenu.pendentesGrid shown.lte.pushmenu.pendentesGrid", reorganizarDepois);

/**
 * Cria a grid com as colunas escolhidas (GET /grid_preferencia/produtos_pendentes, na ordem).
 * Devolve { tabela, ordenacao, resposta } — resposta(): a última resposta da API (totais, grupos, contexto).
 */
export function criarListagem({ getFiltros, aoCarregar, colunas }) {
    $("#datatable-list-pendentes").html(htmlTabela(colunas));
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    const ultima = colunas.length + 1;
    let resposta = null;
    let grupoDaLinha = [];

    const tabela = $("#datatable-pendentes-lista").DataTable({
        responsive: true,
        autoWidth: false,
        processing: true,
        serverSide: true,
        searching: false,
        pageLength: 50,
        lengthMenu: [[25, 50, 100, 200], [25, 50, 100, 200]],
        order: [[1, "asc"]],
        language: { ...IDIOMA_DATATABLE, processing: "Montando o relatório…" },
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: [
            { targets: 0, orderable: false, checkboxes: { selectRow: true }, responsivePriority: 1, className: "all" },
            ...colunas.map((c, i) => ({
                targets: i + 1,
                orderable: !!c.ordem,
                responsivePriority: prioridadeColuna(PRIORIDADE, c, i),
                className: classeColuna(c),
            })),
            { targets: ultima, orderable: false, responsivePriority: 5, className: "text-right text-nowrap" },
        ],
        select: { style: "multi", selector: "td:first-child" },
        createdRow: (linha, dados) => $(linha).attr("data-codigo", dados.codigo),
        ajax: (data, callback) => {
            const ordem = data.order && data.order[0] ? data.order[0] : { column: 1, dir: "asc" };
            const params = {
                ...getFiltros(),
                offset: data.start,
                limit: data.length,
                ordem: JSON.stringify([{ campo: ordenacao[ordem.column] || "descricao", ordem: ordem.dir }]),
                colunas: colunas.map((c) => c.coluna).join(","),
            };
            Object.keys(params).forEach((k) => { if (params[k] === "" || params[k] === undefined) delete params[k]; });

            api_get("/produtos_pendentes/", params)
                .then((r) => {
                    resposta = r || null;
                    const lista = r && Array.isArray(r.data) ? r.data : [];
                    const total = r && r.total ? parseInt(r.total, 10) : 0;
                    grupoDaLinha = lista.map((o) => o.agrupamento || "");
                    callback({
                        draw: data.draw,
                        recordsTotal: total,
                        recordsFiltered: total,
                        data: lista.map((o) => {
                            lembrar(o);
                            const linha = { codigo: o.chave, 0: o.chave };
                            colunas.forEach((c, i) => { linha[i + 1] = desenharCelula(c, o); });
                            linha[ultima] = botaoMaisAcoes(itensMenu(o));
                            return linha;
                        }),
                    });
                })
                .catch((erro) => {
                    console.error("Produtos pendentes:", erro);
                    resposta = null;
                    grupoDaLinha = [];
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    toastr["error"]("Não foi possível montar o relatório. Revise o filtro avançado ou tente novamente.");
                });
        },
        // Cabeçalho de cada grupo (com o subtotal do grupo inteiro) antes da primeira linha dele na página
        drawCallback: function () {
            const $corpo = $(this).find("tbody");
            $corpo.find("tr.pp-grupo").remove();
            if (!resposta || !resposta.grupos) return;
            const verCustos = resposta.contexto && resposta.contexto.ver_custos;
            const colspan = $(this).find("thead th:visible").length || colunas.length + 2;
            let anterior = null;
            $corpo.children("tr").not(".child").each(function () {
                const indice = tabela.row(this).index();
                const chave = indice === undefined ? null : grupoDaLinha[indice];
                if (!chave || chave === anterior) return;
                anterior = chave;
                const g = resposta.grupos[chave];
                if (!g) return;
                $(this).before(`<tr class="pp-grupo dtrg-group"><td colspan="${colspan}">${escapar(g.nome)}<span class="pp-grupo-totais">${escapar(textoTotais(g, verCustos))}</span></td></tr>`);
            });
        },
    });
    if (aoCarregar) tabela.on("draw", () => aoCarregar(tabela.page.info().recordsDisplay, resposta));
    tabela.one("draw", () => {
        reorganizarGrid();
        if (document.fonts && document.fonts.ready) document.fonts.ready.then(reorganizarGrid);
    });
    return { tabela, ordenacao, resposta: () => resposta };
}

export { dataBr };

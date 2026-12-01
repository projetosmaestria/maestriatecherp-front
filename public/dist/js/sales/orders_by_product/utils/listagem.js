import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";
import { botaoMaisAcoes, itensMenu, escapar } from "../../../helpers/acoes_registro.js";

/*
 * Grid de Vendas > Relatórios gerenciais > Pedidos por produto, nas duas visões:
 *   itens    uma linha por item do pedido (GET /grid_preferencia/pedidos_produto), clique na linha abre o pedido;
 *   produto  uma linha por produto ou por produto e agrupamento (GET /grid_preferencia/pedidos_produto_resumo); a
 *            coluna do agrupamento (empresa, vendedor, transportadora, cliente) vem antes das escolhidas, e o clique
 *            na linha mostra os itens daquele produto.
 * Coluna 0: caixa de seleção (padrão das listagens). A API responde 403 com o caminho da permissão sem 026.01: o aviso
 * aparece no lugar da grid. Quantidades com as casas decimais da empresa (parâmetro DECIMAL_PROD_QTDE_VENDAS).
 */

export const ID_GRID = "datatable-pedidos-produto";

const SELOS = { EA: "badge-info", RE: "badge-secondary", AI: "badge-primary", AP: "badge-primary", FP: "badge-warning", FI: "badge-success", BM: "badge-secondary", CA: "badge-danger" };
const vazio = '<span class="grid-subtitulo">—</span>';

export const qtdTexto = (v, casas) => (Number(v) || 0).toLocaleString("pt-BR", { maximumFractionDigits: casas });
export const moedaTexto = (v) => (Number(v) || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function desenharCelula(c, r, casas) {
    switch (c.tipo) {
        case "pedido":
            return `<div class="grid-numero font-weight-bold">${escapar(r.pedido)}</div><div class="grid-subtitulo">${r.fase === "O" ? "Orçamento" : "Pedido"}${r.tipo && !["1", "2"].includes(String(r.tipo)) ? ` · ${escapar(r.tipo_texto)}` : ""}</div>`;
        case "situacao_pedido":
            return `<span class="badge ${SELOS[r.situacao] || "badge-light border"}">${escapar(r.situacao_texto || r.situacao)}</span>`;
        case "produto": {
            const codigos = [r.num_fabricante, r.num_original].filter(Boolean).join(" · ");
            return `<div class="grid-titulo">${escapar(r.produto_descricao)}</div><div class="grid-subtitulo"><span class="grid-numero">${escapar(r.produto)}</span>${codigos ? ` · ${escapar(codigos)}` : ""}${r.unidade && c.visao === "itens" ? ` · ${escapar(r.unidade)}` : ""}</div>`;
        }
        case "quantidade":
            return r[c.dado] === null || r[c.dado] === undefined ? vazio : `<span class="grid-numero${Number(r[c.dado]) < 0 ? " text-danger" : ""}">${qtdTexto(r[c.dado], casas)}</span>`;
        default:
            if (c.coluna === "cliente" && r.cliente_nome) return `<div class="grid-titulo">${escapar(r.cliente_nome)}</div>${r.cidade_uf ? `<div class="grid-subtitulo">${escapar(r.cidade_uf)}</div>` : ""}`;
            if (["vendedor", "transportadora", "ult_fornecedor"].includes(c.coluna) && !r[c.dado]) return vazio;
            return formatarValor(c, r[c.dado]);
    }
}

export function menuDaLinha(r, visao) {
    const consultar = [];
    if (visao === "itens") {
        consultar.push(["abrir-pedido", "fa-shopping-cart", r.fase === "O" ? "Abrir o orçamento" : "Abrir o pedido"]);
        if (r.cliente) consultar.push(["abrir-cliente", "fa-user", "Abrir o cliente"]);
    }
    consultar.push(["abrir-produto", "fa-box", "Abrir o produto"]);
    const filtrar = [["itens-produto", "fa-list", "Ver só os itens deste produto"]];
    if (visao === "itens") filtrar.push(["resumo-produto", "fa-layer-group", "Ver este produto somado"]);
    return itensMenu([["Consultar", consultar], ["Filtrar o relatório", filtrar]], { atributo: "acao-pp", codigo: r.id });
}

function colunaAcoes(r, visao) {
    const base = window.base_url || "";
    const ver = visao === "itens"
        ? `<a href="${base}/sales/details_view/${encodeURIComponent(r.pedido)}" class="btn btn-sm btn-light border" title="${r.fase === "O" ? "Abrir o orçamento" : "Abrir o pedido"}">Ver</a>`
        : `<button type="button" class="btn btn-sm btn-light border" data-acao-pp="itens-produto" data-codigo="${escapar(r.id)}" title="Ver os itens deste produto">Itens</button>`;
    return `<div class="btn-group">${ver}${botaoMaisAcoes(menuDaLinha(r, visao))}</div>`;
}

const ehNumero = (c) => ["numero", "quantidade", "moeda"].includes(c.tipo);

function htmlTabela(colunas) {
    return `
        <table id="${ID_GRID}" class="table grid-padrao">
            <thead>
                <tr>
                    <th></th>
                    ${colunas.map((c) => `<th${ehNumero(c) ? ' class="text-right"' : ""}>${escapar(c.rotulo)}</th>`).join("")}
                    <th></th>
                </tr>
            </thead>
            <tbody></tbody>
        </table>`;
}

// Ordem em que as colunas ficam quando falta espaço (celular): produto, quantidade, pedido/agrupamento, total...
const PRIORIDADE = { produto: 1, quantidade: 4, pedido: 5, agrupamento: 5, total: 6, situacao: 7, saldo: 8, cliente: 9, pedidos: 9, data: 10 };

/**
 * Cria a grid da visão. Devolve { tabela, ordenacao } (índice da coluna -> campo de ordenação da API) e lembra as
 * linhas da página em `registros` (id -> linha) para as ações.
 */
export function criarListagem({ visao, agruparRotulo, getFiltros, aoCarregar, colunas: escolhidas, registros, casas }) {
    // Na visão por produto com agrupamento, a coluna do agrupamento vem primeiro (ordena pelo nome do grupo)
    const colunas = [
        ...(visao === "produto" && agruparRotulo ? [{ coluna: "agrupamento", rotulo: agruparRotulo, tipo: "texto", dado: "agrupamento_nome", ordem: "agrupamento_nome" }] : []),
        ...escolhidas.map((c) => ({ ...c, visao })),
    ];
    $("#grid-lista").html(htmlTabela(colunas));
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    const indiceProduto = colunas.findIndex((c) => c.coluna === "produto");
    const ultima = colunas.length + 1;

    const tabela = $(`#${ID_GRID}`).DataTable({
        responsive: true,
        autoWidth: false,
        processing: true,
        serverSide: true,
        searching: false,
        pageLength: 25,
        lengthMenu: [[10, 25, 50, 100], [10, 25, 50, 100]],
        // Somado com agrupamento: começa pela coluna do grupo (empresa, vendedor...); senão, pelo produto
        order: [[colunas[0] && colunas[0].coluna === "agrupamento" ? 1 : indiceProduto >= 0 ? indiceProduto + 1 : 1, "asc"]],
        language: IDIOMA_DATATABLE,
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: [
            { targets: 0, orderable: false, checkboxes: { selectRow: true }, responsivePriority: 3 },
            ...colunas.map((c, i) => ({
                targets: i + 1,
                orderable: !!c.ordem,
                responsivePriority: prioridadeColuna(PRIORIDADE, c, i),
                className: ehNumero(c) ? "text-right text-nowrap" : ["produto", "cliente", "agrupamento", "vendedor", "transportadora"].includes(c.coluna) ? "grid-quebra" : "",
            })),
            { targets: ultima, orderable: false, responsivePriority: 2, className: "text-right text-nowrap" },
        ],
        select: { style: "multi", selector: "td:first-child" },
        ajax: async (data, callback) => {
            const ordem = data.order && data.order[0] ? data.order[0] : { column: 1, dir: "asc" };
            const params = new URLSearchParams({
                offset: data.start,
                limit: data.length,
                ordem: JSON.stringify([{ campo: ordenacao[ordem.column] || "produto_descricao", ordem: ordem.dir }]),
                colunas: escolhidas.map((c) => c.coluna).join(","),
            });
            for (const [k, v] of Object.entries(getFiltros())) if (v !== "" && v !== undefined && v !== null) params.set(k, v);
            const r = await api_requisicao("GET", `/pedidos_produto/?${params}`);
            if (!r.ok) {
                callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                // Sem 026.01: o aviso da API com o caminho da liberação no lugar da grid
                const aviso = r.status === 403 ? r.mensagem : escapar(r.mensagem || "Não foi possível carregar o relatório. Tente novamente.");
                $(`#${ID_GRID} tbody`).html(`<tr><td colspan="${ultima + 1}"><div class="alert alert-warning mb-0"><i class="fas fa-lock mr-1"></i>${aviso}</div></td></tr>`);
                if (aoCarregar) aoCarregar(0, null);
                return;
            }
            const lista = Array.isArray(r.dados.data) ? r.dados.data : [];
            const total = Number(r.dados.total) || 0;
            registros.clear();
            lista.forEach((o) => registros.set(String(o.id), o));
            callback({
                draw: data.draw,
                recordsTotal: total,
                recordsFiltered: total,
                data: lista.map((o) => [o.id, ...colunas.map((c) => desenharCelula(c, o, casas)), colunaAcoes(o, visao)]),
            });
            if (aoCarregar) aoCarregar(total, r.dados.totais || null);
        },
    });
    return { tabela, ordenacao };
}

import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { escapar, quantidade, moeda, data, obter, acessoNegado } from "./formato.js";

/*
 * Grids da Movimentação de estoque: posição por produto e movimentações do período (serverSide).
 * O aviso de custos (009.11) fica no data-aviso-custos da .tela: sem a permissão a coluna de valor
 * continua visível e o cadeado mostra o motivo.
 */

// Índice da coluna -> campo de ordenação da API
const ORDENACAO_PRODUTOS = {
    0: "descricao", 1: "estoque_min", 2: "saldo_inicial", 3: "entradas", 4: "saidas", 5: "saldo_final", 6: "estoque_atual",
    7: "estoque_real", 8: "custo_medio", 9: "custo_venda", 10: "ultimo_movimento",
};
const ORDENACAO_MOVIMENTOS = { 0: "data", 1: "tipo", 2: "produto", 4: "setor", 5: "quantidade" };

const SDOM = "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>";

function cadeado() {
    const aviso = document.querySelector(".tela")?.getAttribute("data-aviso-custos") || "";
    return `<button type="button" class="btn btn-sm btn-link text-muted p-0" data-sem-permissao="${escapar(aviso)}" title="Sem permissão para ver custos"><i class="fas fa-lock"></i></button>`;
}

function numero(valor, { destaque = false, sinal = false } = {}) {
    const v = Number(valor) || 0;
    const texto = `${sinal && v > 0 ? "+" : ""}${quantidade(v)}`;
    return `<span class="grid-numero${destaque ? " font-weight-bold" : ""}${v < 0 ? " text-danger" : ""}">${texto}</span>`;
}

/** Composição do estoque real (título da célula): cada parte marcada na fórmula com o sinal. */
function composicao(p, formula) {
    return formula.map((c) => `${c.sinal < 0 ? "−" : "+"} ${c.nome}: ${quantidade(p.componentes[c.chave] || 0)}`).join("\n");
}

/** Código de barras (NUM_FABRICANTE), Identificação 1 (NUM_ORIGINAL) e Identificação 2 (OUTRO_COD), abreviados. */
function identificacoes(p) {
    return [
        p.codigo_barras ? `C. barras ${p.codigo_barras}` : "",
        p.referencia ? `Ident. 1 ${p.referencia}` : "",
        p.outro_cod ? `Ident. 2 ${p.outro_cod}` : "",
    ].filter(Boolean);
}

/** "306 - Barrote" em destaque; abaixo as identificações, o grupo e a unidade. */
function colunaProduto(p, extras = []) {
    const sub = [...identificacoes(p), ...extras].filter(Boolean).join(" · ");
    const inativo = p.ativo === "N" ? ' <span class="badge badge-secondary">Inativo</span>' : "";
    return `<div class="grid-titulo">${escapar(`${p.produto} - ${p.descricao}`)}${inativo}</div>${sub ? `<div class="grid-subtitulo">${escapar(sub)}</div>` : ""}`;
}

function parametros(dt, filtros, ordenacao, padrao) {
    const ordem = dt.order && dt.order[0] ? dt.order[0] : { column: 0, dir: "asc" };
    return {
        ...filtros,
        offset: dt.start,
        limit: dt.length,
        ordem: JSON.stringify([{ campo: ordenacao[ordem.column] || padrao, ordem: ordem.dir }]),
    };
}

function falha(callback, dt, resultado, texto) {
    callback({ draw: dt.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
    if (resultado.status === 403) acessoNegado(resultado.mensagem);
    else toastr["error"](texto);
}

function criarGridProdutos({ getFiltros, aoCarregar }) {
    $("#grid_produtos").html(`
        <table id="tabela-estoque-produtos" class="table grid-padrao">
            <thead>
                <tr>
                    <th>Produto</th>
                    <th class="text-right" title="Estoque mínimo do cadastro do produto">Estoque mín.</th>
                    <th class="text-right" title="Saldo no início do período, calculado a partir do estoque atual e das movimentações">Saldo inicial</th>
                    <th class="text-right">Entradas</th>
                    <th class="text-right">Saídas</th>
                    <th class="text-right" title="Saldo inicial + entradas − saídas do período">Saldo atual</th>
                    <th class="text-right">Estoque atual</th>
                    <th class="text-right">Estoque real</th>
                    <th class="text-right" title="Custo médio do cadastro do produto">Custo</th>
                    <th class="text-right" title="Custo médio gravado nas vendas (faturamento) do período, ponderado pela quantidade vendida">Custo de venda</th>
                    <th>Dt. Últ. Movimento</th>
                </tr>
            </thead>
            <tbody></tbody>
        </table>`);

    const tabela = $("#tabela-estoque-produtos").DataTable({
        responsive: true,
        autoWidth: false,
        processing: true,
        serverSide: true,
        searching: false,
        pageLength: 25,
        lengthMenu: [[10, 25, 50, 100], [10, 25, 50, 100]],
        order: [[0, "asc"]],
        language: IDIOMA_DATATABLE,
        sDom: SDOM,
        columnDefs: [
            { targets: 0, responsivePriority: 1 },
            { targets: [1, 2, 3, 4], responsivePriority: 7, className: "text-right" },
            { targets: 5, responsivePriority: 5, className: "text-right" },
            { targets: 6, responsivePriority: 2, className: "text-right" },
            { targets: 7, responsivePriority: 3, className: "text-right" },
            { targets: [8, 9], responsivePriority: 6, className: "text-right text-nowrap" },
            { targets: 10, responsivePriority: 4, className: "text-nowrap" },
        ],
        ajax: (dt, callback) => {
            obter("/movimentacao_estoque/produtos", parametros(dt, getFiltros(), ORDENACAO_PRODUTOS, "descricao")).then((r) => {
                if (!r.ok || !r.dados) return falha(callback, dt, r, "Não foi possível carregar a posição do estoque. Tente novamente.");
                const formula = r.dados.formula || [];
                // Custos só com a permissão 009.11; sem ela o cadeado explica o motivo
                const custo = (valor) => (!r.dados.ver_custos ? cadeado()
                    : valor === null || valor === undefined ? '<span class="text-muted">—</span>' : `<span class="grid-numero">${moeda(valor)}</span>`);
                callback({
                    draw: dt.draw,
                    recordsTotal: r.dados.total,
                    recordsFiltered: r.dados.total,
                    data: r.dados.data.map((p) => {
                        const linha = [
                            colunaProduto(p, [p.grupo_nome, p.unidade]),
                            Number(p.estoque_min) > 0 ? numero(p.estoque_min) : '<span class="text-muted">—</span>',
                            numero(p.saldo_inicial),
                            numero(p.entradas),
                            numero(p.saidas),
                            numero(p.saldo_final),
                            numero(p.estoque_atual, { destaque: true }),
                            `<span title="${escapar(composicao(p, formula))}">${numero(p.estoque_real, { destaque: true })}</span>`,
                            custo(p.custo_medio),
                            custo(p.custo_venda),
                            `<span class="grid-numero">${data(p.ultimo_movimento) || "—"}</span>`,
                        ];
                        linha.produto = p.produto;
                        linha.descricao = p.descricao;
                        return linha;
                    }),
                });
            });
        },
        createdRow: (row, linha) => $(row).attr({ "data-produto": linha.produto, "data-descricao": linha.descricao }),
    });
    if (aoCarregar) tabela.on("draw", () => aoCarregar(tabela.page.info().recordsDisplay));
    return tabela;
}

function colunaDocumento(m) {
    const doc = m.documento || {};
    let titulo = escapar(doc.texto || "—");
    if (doc.tipo === "nota") {
        titulo = `<a ${linkPermitido(`${window.base_url || ""}/financial/billings/view/${doc.codigo}`, "notas")}>${titulo}</a>`;
    }
    // Acerto de estoque: abre a visualização do acerto (Compras > Estoque > Acertos de estoque); o histórico vem como participante
    if (doc.tipo === "acerto") {
        titulo = `<a ${linkPermitido(`${window.base_url || ""}/purchase/stock_adjustments/view/${doc.codigo}`, "acertos")}>${titulo}</a>`;
    }
    const sub = [m.participante, m.cfop ? `CFOP ${m.cfop}` : ""].filter(Boolean).join(" · ");
    return `<div class="grid-titulo">${titulo}</div>${sub ? `<div class="grid-subtitulo">${escapar(sub)}</div>` : ""}`;
}

function colunaQuantidade(m) {
    // ENT_SAI = X: registro que não movimentou estoque (sem sinal, não entra em nenhum total)
    if (m.ent_sai === "X") {
        return `<span class="grid-numero text-muted">${quantidade(m.quantidade)}</span> <small class="text-muted">${escapar(m.unidade)}</small>`;
    }
    const entrada = m.ent_sai === "E";
    // Quantidade do documento (na unidade do item) quando difere da unidade exibida
    const convertida = m.unidade_mov && (m.unidade_mov !== m.unidade || Math.abs((Number(m.quantidade_mov) || 0) - (Number(m.quantidade) || 0)) > 1e-7)
        ? `<div class="grid-subtitulo" title="Quantidade e unidade do documento">${quantidade(m.quantidade_mov)} ${escapar(m.unidade_mov)} no documento</div>` : "";
    return `<span class="grid-numero font-weight-bold">${entrada ? "+" : "−"}${quantidade(m.quantidade)}</span> <small class="text-muted">${escapar(m.unidade)}</small>${convertida}`;
}

/** Lotes/séries do movimento: "Lote A1 · 6" por linha, com a validade; vazio quando o produto não controla lote. */
function colunaLotes(m) {
    const lotes = m.lotes || [];
    if (!lotes.length) return '<span class="text-muted">—</span>';
    const hojeIso = new Date().toLocaleDateString("sv-SE");
    return lotes.map((l) => {
        const nome = [l.lote && `Lote ${l.lote}`, l.serie && `Série ${l.serie}`].filter(Boolean).join(" · ") || `Lote ${l.lote_serie}`;
        const vencido = l.validade && l.validade < hojeIso;
        const validade = l.validade ? ` <span class="${vencido ? "text-danger" : "text-muted"}" title="${vencido ? "Vencido" : "Validade"}">val. ${data(l.validade)}</span>` : "";
        return `<div class="text-nowrap"><span class="grid-titulo">${escapar(nome)}</span> <span class="grid-numero">${quantidade(l.quantidade)}</span>${validade}</div>`;
    }).join("");
}

function criarGridMovimentos({ getFiltros, aoCarregar }) {
    $("#grid_movimentos").html(`
        <table id="tabela-estoque-movimentos" class="table grid-padrao">
            <thead>
                <tr>
                    <th>Data</th>
                    <th>Tipo</th>
                    <th>Produto</th>
                    <th>Documento</th>
                    <th>Setor</th>
                    <th class="text-right">Quantidade</th>
                    <th title="Lotes e séries do movimento (produtos que controlam lote/série), na unidade do documento">Lotes/séries</th>
                    <th class="text-right">Valor</th>
                </tr>
            </thead>
            <tbody></tbody>
        </table>`);

    const tabela = $("#tabela-estoque-movimentos").DataTable({
        responsive: true,
        autoWidth: false,
        processing: true,
        serverSide: true,
        searching: false,
        pageLength: 25,
        lengthMenu: [[10, 25, 50, 100], [10, 25, 50, 100]],
        order: [[0, "desc"]],
        language: IDIOMA_DATATABLE,
        sDom: SDOM,
        columnDefs: [
            { targets: 0, responsivePriority: 2, className: "text-nowrap" },
            { targets: 1, responsivePriority: 4 },
            { targets: 2, responsivePriority: 1 },
            { targets: 3, responsivePriority: 5, orderable: false },
            { targets: 4, responsivePriority: 6 },
            { targets: 5, responsivePriority: 3, className: "text-right text-nowrap" },
            { targets: 6, responsivePriority: 8, orderable: false },
            { targets: 7, responsivePriority: 7, orderable: false, className: "text-right text-nowrap" },
        ],
        ajax: (dt, callback) => {
            obter("/movimentacao_estoque/movimentos", parametros(dt, getFiltros(), ORDENACAO_MOVIMENTOS, "data")).then((r) => {
                if (!r.ok || !r.dados) return falha(callback, dt, r, "Não foi possível carregar as movimentações. Tente novamente.");
                callback({
                    draw: dt.draw,
                    recordsTotal: r.dados.total,
                    recordsFiltered: r.dados.total,
                    data: r.dados.data.map((m) => [
                        `<div class="grid-numero">${data(m.data)}</div><div class="grid-subtitulo">${escapar(m.hora || "")}</div>`,
                        `${{ E: '<span class="badge badge-primary">Entrada</span>', S: '<span class="badge badge-danger">Saída</span>', X: '<span class="badge badge-secondary">Não movimentou estoque</span>' }[m.ent_sai] || ""}<div class="grid-subtitulo">${escapar(m.tipo_nome)}</div>`,
                        colunaProduto(m),
                        colunaDocumento(m),
                        `${escapar(m.setor_nome)}${m.filial ? `<div class="grid-subtitulo">Empresa ${escapar(m.filial)}</div>` : ""}`,
                        colunaQuantidade(m),
                        colunaLotes(m),
                        r.dados.ver_custos ? (m.tipo === "F" ? `<span class="grid-numero">${moeda(m.total)}</span>` : "—") : cadeado(),
                    ]),
                });
            });
        },
    });
    if (aoCarregar) tabela.on("draw", () => aoCarregar(tabela.page.info().recordsDisplay));
    return tabela;
}

export { criarGridProdutos, criarGridMovimentos, ORDENACAO_PRODUTOS, ORDENACAO_MOVIMENTOS };

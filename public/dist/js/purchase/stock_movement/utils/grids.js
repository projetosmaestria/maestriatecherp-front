import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";
import { definirCasas, escapar, quantidade, moeda, data, obter, acessoNegado } from "./formato.js";
import { botaoMaisAcoes } from "../../../helpers/acoes_registro.js";
import { itensMenu } from "../../../general/products/utils/acoes.js";

/*
 * Grids da Movimentação de estoque: posição por produto e movimentações do período (serverSide), montadas com as
 * colunas que o usuário escolheu (GET /grid_preferencia/estoque_posicao e estoque_movimentos, botão "Colunas").
 * Colunas de custo (tipo "custo"/"custo_nota", permissão 009.11) continuam visíveis sem a permissão: o cadeado
 * (data-aviso-custos da .tela) mostra o motivo.
 * Antes das colunas escolhidas fica a caixa de seleção (coluna 0, com "marcar todos"; chave = código do produto na
 * posição e o código da linha de mvto_produtos nas movimentações) e depois delas a coluna de ações ("Ver" e o menu
 * "Mais ações" do produto, de general/products/utils/acoes.js). Os dados de cada linha da página ficam guardados
 * (registro()) para a prévia e o menu.
 */

const SDOM = "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>";
// Tipos alinhados à direita (números)
const DIREITA = new Set(["quantidade", "numero", "moeda", "custo", "custo_nota", "estoque_real", "quantidade_movimento"]);
const SEM_QUEBRA = new Set(["data", "data_hora", "custo", "custo_nota", "quantidade_movimento"]);
const vazio = '<span class="text-muted">—</span>';

// Dicas dos cabeçalhos
const TITULOS = {
    estoque_min: "Estoque mínimo do cadastro do produto",
    estoque_max: "Estoque máximo do cadastro do produto",
    saldo_inicial: "Saldo no início do período, calculado a partir do estoque atual e das movimentações",
    saldo_final: "Saldo inicial + entradas − saídas do período",
    estoque_real: "Estoque atual com as partes da fórmula do estoque real de Parâmetros",
    custo_medio: "Custo médio do cadastro do produto",
    custo_venda: "Custo médio gravado nas vendas (faturamento) do período, ponderado pela quantidade vendida",
    valor_estoque: "Saldo positivo × custo médio",
    lotes: "Lotes e séries do movimento (produtos que controlam lote/série), na unidade do documento",
    local_setor: "Local do produto nos setores filtrados",
};

// Prioridade no celular (Responsive esconde primeiro o número maior): o produto e as principais ficam visíveis
const PRIORIDADE_PRODUTOS = { produto: 1, estoque_atual: 2, estoque_real: 3, ultimo_movimento: 4, saldo_final: 5, custo_medio: 6, custo_venda: 7 };
const PRIORIDADE_MOVIMENTOS = { produto: 1, data: 2, quantidade: 3, tipo: 4, documento: 5, setor: 6, valor: 7, lotes: 8 };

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

// Dados das linhas da página atual de cada grid (chave da coluna 0 -> registro da API), para a prévia e o menu
const registros = { produtos: new Map(), movimentos: new Map() };
const registro = (visao, chave) => registros[visao].get(String(chave)) || null;

function htmlTabela(id, colunas) {
    return `
        <table id="${id}" class="table grid-padrao">
            <thead>
                <tr><th></th>${colunas.map((c) => `<th${DIREITA.has(c.tipo) ? ' class="text-right"' : ""}${TITULOS[c.coluna] ? ` title="${escapar(TITULOS[c.coluna])}"` : ""}>${escapar(c.rotulo)}</th>`).join("")}<th></th></tr>
            </thead>
            <tbody></tbody>
        </table>`;
}

/** Coluna 0 = caixa de seleção (fora do catálogo de colunas); as escolhidas vêm depois; a última é a de ações. */
function definicoesColunas(colunas, prioridades) {
    return [
        { targets: 0, orderable: false, checkboxes: { selectRow: true }, responsivePriority: 3 },
        ...colunas.map((c, i) => ({
            targets: i + 1,
            orderable: !!c.ordem,
            responsivePriority: prioridadeColuna(prioridades, c, i),
            className: [DIREITA.has(c.tipo) ? "text-right" : "", SEM_QUEBRA.has(c.tipo) ? "text-nowrap" : ""].filter(Boolean).join(" "),
        })),
        { targets: colunas.length + 1, orderable: false, responsivePriority: 2, className: "text-right text-nowrap" },
    ];
}

/** Produto para o menu "Mais ações" (general/products/utils/acoes.js). */
const produtoMenu = (r) => ({ codigo: r.produto, descricao: r.descricao });

/** Ações da linha: "Ver" (o produto ou, nas movimentações, o documento quando houver) e o menu do produto. */
function colunaAcoes(r, ver) {
    return `
        <div class="btn-group">
            <a ${ver.atributos} class="btn btn-sm btn-light border" title="${escapar(ver.titulo)}">Ver</a>
            ${botaoMaisAcoes(itensMenu(produtoMenu(r)))}
        </div>`;
}

const urlProduto = (codigo) => `${window.base_url || ""}/general/products/view/${encodeURIComponent(codigo)}`;

/**
 * Destino do movimento (duplo clique, Enter e "Ver"): a nota (Faturamento) ou o acerto de estoque, com o aviso
 * quando falta a permissão; sem documento, o cadastro do produto.
 */
function destinoMovimento(m) {
    const doc = m.documento || {};
    if (doc.tipo === "nota") return { url: `${window.base_url || ""}/financial/billings/view/${doc.codigo}`, acao: "notas", titulo: "Abrir a nota" };
    if (doc.tipo === "acerto") return { url: `${window.base_url || ""}/purchase/stock_adjustments/view/${doc.codigo}`, acao: "acertos", titulo: "Abrir o acerto de estoque" };
    return { url: urlProduto(m.produto), acao: "", titulo: "Abrir o cadastro do produto" };
}

function parametros(dt, filtros, ordenacao, padrao, colunas) {
    const ordem = dt.order && dt.order[0] ? dt.order[0] : { column: -1, dir: "asc" };
    return {
        ...filtros,
        offset: dt.start,
        limit: dt.length,
        ordem: JSON.stringify([{ campo: ordenacao[ordem.column] || padrao, ordem: ordem.dir }]),
        colunas: colunas.map((c) => c.coluna).join(","),
    };
}

function falha(callback, dt, resultado, texto) {
    callback({ draw: dt.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
    if (resultado.status === 403) acessoNegado(resultado.mensagem);
    // Filtro avançado inválido (ex.: campo sem permissão num filtro salvo por outra pessoa)
    else if (resultado.status === 422) toastr["warning"](resultado.mensagem || texto);
    else toastr["error"](texto);
}

/** Índice da coluna -> campo de ordenação da API (para a grid e a exportação); a coluna 0 é a da seleção. */
function mapaOrdenacao(colunas) {
    const mapa = {};
    colunas.forEach((c, i) => { if (c.ordem) mapa[i + 1] = c.ordem; });
    return mapa;
}

/** Célula da posição por produto conforme a coluna escolhida. */
function celulaProduto(c, p, ctx) {
    const valor = p[c.dado];
    switch (c.coluna) {
        case "produto": return colunaProduto(p, [p.grupo_nome, p.unidade]);
        case "estoque_min":
        case "estoque_max": return Number(valor) > 0 ? numero(valor) : vazio;
        case "estoque_atual": return numero(valor, { destaque: true });
        case "ultimo_movimento": return `<span class="grid-numero">${data(valor) || "—"}</span>`;
        default: break;
    }
    switch (c.tipo) {
        case "estoque_real": return `<span title="${escapar(composicao(p, ctx.formula))}">${numero(valor, { destaque: true })}</span>`;
        case "quantidade": return numero(valor);
        case "custo": return !ctx.verCustos ? cadeado() : valor === null || valor === undefined ? vazio : `<span class="grid-numero">${moeda(valor)}</span>`;
        case "situacao": return valor === "N" ? '<span class="badge badge-secondary">Inativo</span>' : '<span class="badge badge-success">Ativo</span>';
        default: return formatarValor(c, valor);
    }
}

function criarGridProdutos({ getFiltros, aoCarregar, colunas }) {
    $("#grid_produtos").html(htmlTabela("tabela-estoque-produtos", colunas));
    const ordenacao = mapaOrdenacao(colunas);
    const inicial = Math.max(colunas.findIndex((c) => c.coluna === "produto"), 0) + 1;

    const tabela = $("#tabela-estoque-produtos").DataTable({
        responsive: true,
        autoWidth: false,
        processing: true,
        serverSide: true,
        searching: false,
        pageLength: 25,
        lengthMenu: [[10, 25, 50, 100], [10, 25, 50, 100]],
        order: [[inicial, "asc"]],
        language: IDIOMA_DATATABLE,
        sDom: SDOM,
        columnDefs: definicoesColunas(colunas, PRIORIDADE_PRODUTOS),
        select: { style: "multi", selector: "td:first-child" },
        ajax: (dt, callback) => {
            obter("/movimentacao_estoque/produtos", parametros(dt, getFiltros(), ordenacao, "descricao", colunas)).then((r) => {
                if (!r.ok || !r.dados) return falha(callback, dt, r, "Não foi possível carregar a posição do estoque. Tente novamente.");
                definirCasas(r.dados.casas_quantidade);
                const ctx = { formula: r.dados.formula || [], verCustos: !!r.dados.ver_custos };
                registros.produtos.clear();
                callback({
                    draw: dt.draw,
                    recordsTotal: r.dados.total,
                    recordsFiltered: r.dados.total,
                    data: r.dados.data.map((p) => {
                        registros.produtos.set(String(p.produto), { ...p, casas_quantidade: r.dados.casas_quantidade, ver_custos: ctx.verCustos });
                        return [
                            p.produto,
                            ...colunas.map((c) => celulaProduto(c, p, ctx)),
                            colunaAcoes(p, { atributos: `href="${urlProduto(p.produto)}"`, titulo: "Abrir o cadastro do produto" }),
                        ];
                    }),
                });
            });
        },
    });
    if (aoCarregar) tabela.on("draw", () => aoCarregar(tabela.page.info().recordsDisplay));
    return { tabela, ordenacao };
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
    if (!lotes.length) return vazio;
    const hojeIso = new Date().toLocaleDateString("sv-SE");
    return lotes.map((l) => {
        const nome = [l.lote && `Lote ${l.lote}`, l.serie && `Série ${l.serie}`].filter(Boolean).join(" · ") || `Lote ${l.lote_serie}`;
        const vencido = l.validade && l.validade < hojeIso;
        const validade = l.validade ? ` <span class="${vencido ? "text-danger" : "text-muted"}" title="${vencido ? "Vencido" : "Validade"}">val. ${data(l.validade)}</span>` : "";
        return `<div class="text-nowrap"><span class="grid-titulo">${escapar(nome)}</span> <span class="grid-numero">${quantidade(l.quantidade)}</span>${validade}</div>`;
    }).join("");
}

const BADGE_ENT_SAI = {
    E: '<span class="badge badge-primary">Entrada</span>',
    S: '<span class="badge badge-danger">Saída</span>',
    X: '<span class="badge badge-secondary">Não movimentou estoque</span>',
};

/** Célula das movimentações conforme a coluna escolhida. */
function celulaMovimento(c, m, ctx) {
    switch (c.tipo) {
        case "data_hora": return `<div class="grid-numero">${data(m.data)}</div><div class="grid-subtitulo">${escapar(m.hora || "")}</div>`;
        case "tipo_movimento": return `${BADGE_ENT_SAI[m.ent_sai] || ""}<div class="grid-subtitulo">${escapar(m.tipo_nome)}</div>`;
        case "produto": return colunaProduto(m);
        case "documento": return colunaDocumento(m);
        case "setor": return `${escapar(m.setor_nome)}${m.filial ? `<div class="grid-subtitulo">Empresa ${escapar(m.filial)}</div>` : ""}`;
        case "quantidade_movimento": return colunaQuantidade(m);
        case "lotes": return colunaLotes(m);
        // Valor da nota: só os movimentos de faturamento têm valor
        case "custo_nota": return !ctx.verCustos ? cadeado() : m.tipo === "F" ? `<span class="grid-numero">${moeda(m[c.dado])}</span>` : "—";
        case "custo": return !ctx.verCustos ? cadeado() : m[c.dado] === null || m[c.dado] === undefined ? vazio : `<span class="grid-numero">${moeda(m[c.dado])}</span>`;
        case "quantidade": return m[c.dado] === null || m[c.dado] === undefined ? vazio : numero(m[c.dado]);
        default: return formatarValor(c, m[c.dado]);
    }
}

function criarGridMovimentos({ getFiltros, aoCarregar, colunas }) {
    $("#grid_movimentos").html(htmlTabela("tabela-estoque-movimentos", colunas));
    const ordenacao = mapaOrdenacao(colunas);
    const posicaoData = colunas.findIndex((c) => c.coluna === "data");
    const inicial = posicaoData >= 0 ? posicaoData + 1 : -1;

    const tabela = $("#tabela-estoque-movimentos").DataTable({
        responsive: true,
        autoWidth: false,
        processing: true,
        serverSide: true,
        searching: false,
        pageLength: 25,
        lengthMenu: [[10, 25, 50, 100], [10, 25, 50, 100]],
        // Sem a coluna Data na grid, a API ordena pela data (padrão) mesmo assim
        order: inicial >= 0 ? [[inicial, "desc"]] : [],
        language: IDIOMA_DATATABLE,
        sDom: SDOM,
        columnDefs: definicoesColunas(colunas, PRIORIDADE_MOVIMENTOS),
        select: { style: "multi", selector: "td:first-child" },
        ajax: (dt, callback) => {
            const params = parametros(dt, getFiltros(), ordenacao, "data", colunas);
            if (!dt.order || !dt.order.length) params.ordem = JSON.stringify([{ campo: "data", ordem: "desc" }]);
            obter("/movimentacao_estoque/movimentos", params).then((r) => {
                if (!r.ok || !r.dados) return falha(callback, dt, r, "Não foi possível carregar as movimentações. Tente novamente.");
                definirCasas(r.dados.casas_quantidade);
                const ctx = { verCustos: !!r.dados.ver_custos };
                registros.movimentos.clear();
                callback({
                    draw: dt.draw,
                    recordsTotal: r.dados.total,
                    recordsFiltered: r.dados.total,
                    data: r.dados.data.map((m) => {
                        registros.movimentos.set(String(m.codigo), { ...m, casas_quantidade: r.dados.casas_quantidade, ver_custos: ctx.verCustos });
                        const destino = destinoMovimento(m);
                        return [
                            m.codigo,
                            ...colunas.map((c) => celulaMovimento(c, m, ctx)),
                            colunaAcoes(m, { atributos: destino.acao ? linkPermitido(destino.url, destino.acao) : `href="${destino.url}"`, titulo: destino.titulo }),
                        ];
                    }),
                });
            });
        },
    });
    if (aoCarregar) tabela.on("draw", () => aoCarregar(tabela.page.info().recordsDisplay));
    return { tabela, ordenacao };
}

export { criarGridProdutos, criarGridMovimentos, registro, destinoMovimento, urlProduto, colunaLotes, BADGE_ENT_SAI };

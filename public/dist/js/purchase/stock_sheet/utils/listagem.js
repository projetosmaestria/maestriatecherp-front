import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";
import { escapar, qtd, moeda } from "../../../helpers/acoes_registro.js";

/*
 * Grid de Compras > Estoque > Planilha do estoque geral (API /planilha_estoque), em dois modos:
 *  - produtos: uma linha por produto, com as colunas escolhidas pelo usuário; coluna 0 (caixas de seleção) com o
 *    código do produto; rodapé com os totais de tudo o que está filtrado (não só da página).
 *  - resumo: com "Agrupar por", uma linha por grupo com as somas dos produtos dele; o clique abre os produtos do grupo.
 */

let casas = { quantidade: 3, unitario: 4 };
export const definirCasas = (c) => { if (c) casas = { ...casas, ...c }; };
const q = (v) => qtd(v, Math.min(casas.quantidade, 4));
const traco = '<span class="grid-subtitulo">—</span>';
const vazio = (v) => v === null || v === undefined || v === "";
const unitario = (v) => Number(v).toLocaleString("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: 2, maximumFractionDigits: Math.max(2, Math.min(casas.unitario || 2, 4)) });
const perc = (v) => `${Number(v).toLocaleString("pt-BR", { maximumFractionDigits: 2 })}%`;

const SITUACAO = { positivo: ["badge-success", "Positivo"], negativo: ["badge-danger", "Negativo"], zerado: ["badge-secondary", "Zerado"] };
// Colunas de preço/custo unitário (mais casas que os totais)
const UNITARIOS = new Set(["preco", "custo_medio", "ult_custo"]);
// Somadas no rodapé (as demais ficam em branco)
const SOMAVEIS = new Set([
    "estoque_atual", "estoque_geral", "estoque_real", "estoque_inventario", "a_receber", "pedidos_venda", "geral_menos_vendas",
    "saldo_mais_compras", "saldo_anterior", "entradas", "saidas", "saldo_periodo", "venda_quantidade", "peso_estoque",
    "mov_faturamento", "mov_acerto", "mov_producao", "mov_requisicao", "mov_balanco", "mov_expedicao", "mov_transferencia", "mov_corretor", "mov_inventario", "mov_outros",
    "valor_preco", "valor_ultimo_custo", "valor_custo_medio", "valor_custo_medio_real", "venda_liquida", "venda_custo", "lucro_bruto",
    "lbc_perc", "lbv_perc",
]);

function colunaProduto(o) {
    const codigos = [`<span class="grid-numero">${escapar(o.produto)}</span>`];
    if (o.identificacao_1) codigos.push(escapar(o.identificacao_1));
    if (o.marca_nome) codigos.push(escapar(o.marca_nome));
    const inativo = o.ativo === "N" ? ' <span class="badge badge-secondary">Inativo</span>' : "";
    return `<div class="grid-titulo">${escapar(o.descricao)}${inativo}</div><div class="grid-subtitulo">${codigos.join(" · ")}</div>`;
}

function colunaSituacao(v) {
    const [classe, texto] = SITUACAO[v] || ["badge-light", v || "—"];
    return `<span class="badge ${classe}">${escapar(texto)}</span>`;
}

function valorNumerico(c, v) {
    if (vazio(v)) return traco;
    if (c.tipo === "percentual") return `<span class="grid-numero${Number(v) < 0 ? " text-danger" : ""}">${perc(v)}</span>`;
    if (c.tipo === "moeda") return `<span class="grid-numero${Number(v) < 0 ? " text-danger" : ""}">${UNITARIOS.has(c.coluna) ? unitario(v) : moeda(v)}</span>`;
    const destaque = c.coluna === "estoque_atual" ? " font-weight-bold" : "";
    return `<span class="grid-numero${destaque}${Number(v) < 0 ? " text-danger" : ""}">${q(v)}</span>`;
}

const DIREITA = new Set(["moeda", "quantidade", "percentual", "numero"]);
const PRIORIDADE = { produto: 1, estoque_atual: 2, situacao: 3, estoque_real: 4, nome: 1, produtos: 2 };

function classeColuna(c) {
    if (DIREITA.has(c.tipo)) return "text-right text-nowrap";
    if (["data", "sn", "situacao_estoque"].includes(c.tipo) || c.coluna === "unidade") return "text-nowrap";
    return ["texto", "produto_planilha", "grupo_planilha"].includes(c.tipo) ? "grid-quebra" : "";
}

function desenharCelula(c, o) {
    if (c.tipo === "produto_planilha") return colunaProduto(o);
    if (c.tipo === "situacao_estoque") return colunaSituacao(o[c.dado]);
    if (c.tipo === "grupo_planilha") {
        const sit = [o.negativos ? `<span class="text-danger">${o.negativos} neg.</span>` : "", o.zerados ? `${o.zerados} zerados` : ""].filter(Boolean).join(" · ");
        return `<div class="grid-titulo">${escapar(o.nome)}</div>${sit ? `<div class="grid-subtitulo">${sit}</div>` : ""}`;
    }
    if (DIREITA.has(c.tipo)) return valorNumerico(c, o[c.dado]);
    return formatarValor(c, o[c.dado]);
}

/** Colunas fixas do resumo por grupo (as de custo só com 009.11). */
export function colunasResumo(agruparNome, verCustos, comInventario) {
    const c = (coluna, rotulo, tipo, extra = {}) => ({ coluna, rotulo, tipo, dado: coluna, ordem: coluna, ...extra });
    return [
        c("nome", agruparNome || "Grupo", "grupo_planilha"),
        c("produtos", "Produtos", "numero"),
        c("estoque_atual", "Estoque atual", "quantidade"),
        c("estoque_geral", "Estoque geral", "quantidade"),
        c("estoque_real", "Estoque real", "quantidade"),
        comInventario ? c("estoque_inventario", "Estoque inventariado", "quantidade") : null,
        c("a_receber", "A receber", "quantidade"),
        c("pedidos_venda", "Em pedidos de venda", "quantidade"),
        c("valor_preco", "Total pelo preço", "moeda"),
        verCustos ? c("valor_custo_medio", "Total pelo custo médio", "moeda") : null,
        c("venda_liquida", "Venda líquida", "moeda"),
        verCustos ? c("lucro_bruto", "Lucro bruto", "moeda") : null,
        verCustos ? c("lbc_perc", "% LBC", "percentual") : null,
        verCustos ? c("lbv_perc", "% LBV", "percentual") : null,
    ].filter(Boolean);
}

function htmlTabela(colunas, comSelecao) {
    const cab = colunas.map((c) => `<th${DIREITA.has(c.tipo) ? ' class="text-right"' : ""}>${escapar(c.rotulo)}</th>`).join("");
    const pe = colunas.map((c) => `<td${DIREITA.has(c.tipo) ? ' class="text-right text-nowrap"' : ""}></td>`).join("");
    return `
        <table id="datatable-planilha-lista" class="table grid-padrao">
            <thead><tr>${comSelecao ? "<th></th>" : ""}${cab}<th></th></tr></thead>
            <tbody></tbody>
            <tfoot><tr>${comSelecao ? "<td></td>" : ""}${pe}<td></td></tr></tfoot>
        </table>`;
}

/** Recalcula larguras e colunas no "+" da grid atual. */
export function reorganizarGrid() {
    if ($.fn.dataTable.isDataTable("#datatable-planilha-lista")) $("#datatable-planilha-lista").DataTable().columns.adjust().responsive.recalc();
}
let temporizadorGrid = null;
const reorganizarDepois = () => { clearTimeout(temporizadorGrid); temporizadorGrid = setTimeout(reorganizarGrid, 400); };
$(window).on("resize.planilhaGrid", reorganizarDepois);
$(document).on("collapsed.lte.pushmenu.planilhaGrid shown.lte.pushmenu.planilhaGrid", reorganizarDepois);

/**
 * Cria a grid. modo "produtos" (colunas escolhidas) ou "resumo" (colunasResumo). aoLinha(o) guarda o registro (prévia).
 * Devolve { tabela, ordenacao, resposta } — resposta(): a última resposta da API (totais, contexto).
 */
export function criarListagem({ modo, getFiltros, aoCarregar, aoLinha, colunas }) {
    const comSelecao = modo === "produtos";
    $("#datatable-list-planilha").html(htmlTabela(colunas, comSelecao));
    const desloc = comSelecao ? 1 : 0;
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + desloc] = c.ordem; });
    const ultima = colunas.length + desloc;
    const ordemPadrao = modo === "produtos" ? "descricao" : "nome";
    let resposta = null;

    const tabela = $("#datatable-planilha-lista").DataTable({
        responsive: true,
        autoWidth: false,
        processing: true,
        serverSide: true,
        searching: false,
        pageLength: 50,
        lengthMenu: [[25, 50, 100, 200], [25, 50, 100, 200]],
        order: [[desloc, "asc"]],
        language: { ...IDIOMA_DATATABLE, processing: "Calculando os estoques…" },
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: [
            ...(comSelecao ? [{ targets: 0, orderable: false, checkboxes: { selectRow: true }, responsivePriority: 1, className: "all" }] : []),
            ...colunas.map((c, i) => ({
                targets: i + desloc,
                orderable: !!c.ordem,
                responsivePriority: prioridadeColuna(PRIORIDADE, c, i),
                className: classeColuna(c),
            })),
            { targets: ultima, orderable: false, responsivePriority: 5, className: "text-right text-nowrap" },
        ],
        ...(comSelecao ? { select: { style: "multi", selector: "td:first-child" } } : {}),
        createdRow: (linha, dados) => $(linha).attr("data-codigo", dados.codigo),
        ajax: (data, callback) => {
            const ordem = data.order && data.order[0] ? data.order[0] : { column: desloc, dir: "asc" };
            const params = {
                ...getFiltros(),
                offset: data.start,
                limit: data.length,
                ordem: JSON.stringify([{ campo: ordenacao[ordem.column] || ordemPadrao, ordem: ordem.dir }]),
            };
            Object.keys(params).forEach((k) => { if (params[k] === "" || params[k] === undefined) delete params[k]; });

            api_get("/planilha_estoque/", params)
                .then((r) => {
                    resposta = r || null;
                    const lista = r && Array.isArray(r.data) ? r.data : [];
                    const total = r && r.total ? parseInt(r.total, 10) : 0;
                    callback({
                        draw: data.draw,
                        recordsTotal: total,
                        recordsFiltered: total,
                        data: lista.map((o) => {
                            if (aoLinha) aoLinha(o);
                            const codigo = comSelecao ? o.produto : o.chave;
                            const linha = { codigo };
                            if (comSelecao) linha[0] = o.produto;
                            colunas.forEach((c, i) => { linha[i + desloc] = desenharCelula(c, o); });
                            linha[ultima] = comSelecao
                                ? `<button type="button" class="btn btn-sm btn-light border pe-ver" data-codigo="${escapar(o.produto)}" title="Ver a prévia do produto">Ver</button>`
                                : `<button type="button" class="btn btn-sm btn-light border pe-abrir" data-chave="${escapar(o.chave)}" data-nome="${escapar(o.nome)}" title="Ver os produtos deste grupo">Produtos <i class="fas fa-chevron-right ml-1"></i></button>`;
                            return linha;
                        }),
                    });
                })
                .catch((erro) => {
                    console.error("Planilha do estoque geral:", erro);
                    resposta = null;
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    toastr["error"]("Não foi possível montar a planilha. Confira o período e o filtro avançado, ou tente novamente.");
                });
        },
        // Rodapé: totais de tudo o que está filtrado
        footerCallback: function () {
            const api = this.api();
            const t = resposta && resposta.totais;
            colunas.forEach((c, i) => {
                const celula = api.column(i + desloc).footer();
                if (!celula) return;
                if (i === 0) { $(celula).html(t ? `Total (${Number(t.produtos || 0).toLocaleString("pt-BR")} ${t.produtos === 1 ? "produto" : "produtos"})` : ""); return; }
                const chave = c.coluna === "produtos" ? "produtos" : c.dado;
                $(celula).html(t && (SOMAVEIS.has(chave) || chave === "produtos") ? valorNumerico(c, t[chave]) : "");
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

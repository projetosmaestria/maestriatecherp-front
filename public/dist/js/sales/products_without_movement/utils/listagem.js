import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";
import { botaoMaisAcoes, escapar, qtd, moeda } from "../../../helpers/acoes_registro.js";
import { itensMenu, lembrar } from "./acoes.js";

/*
 * Grid de Vendas > Relatórios gerenciais > Produtos sem movimentação (API /produtos_sem_movimento), com as colunas
 * escolhidas pelo usuário. A coluna 0 (caixas de seleção) leva o código do produto. Nas visões agrupadas, cada grupo
 * ganha uma linha de cabeçalho com o subtotal do grupo inteiro (devolvido pela API em `grupos`).
 */

let casas = { quantidade: 3 };
export const definirCasas = (c) => { if (c) casas = c; };
const q = (v) => qtd(v, casas.quantidade);
const traco = '<span class="grid-subtitulo">—</span>';

function colunaProduto(o) {
    const codigos = [`<span class="grid-numero">${escapar(o.produto)}</span>`];
    if (o.identificacao_1) codigos.push(escapar(o.identificacao_1));
    if (o.marca_nome) codigos.push(escapar(o.marca_nome));
    const inativo = o.ativo === "N" ? ' <span class="badge badge-secondary">Inativo</span>' : "";
    return `<div class="grid-titulo">${escapar(o.descricao)}${inativo}</div><div class="grid-subtitulo">${codigos.join(" · ")}</div>`;
}

function colunaQuantidade(c, o) {
    const v = o[c.dado];
    if (v === null || v === undefined) return traco;
    const destaque = c.coluna === "estoque" ? " font-weight-bold" : "";
    const negativo = Number(v) < 0 ? " text-danger" : "";
    const unidade = c.coluna === "estoque" && o.unidade ? ` <span class="grid-subtitulo">${escapar(o.unidade)}</span>` : "";
    return `<span class="grid-numero${destaque}${negativo}">${q(v)}</span>${unidade}`;
}

function colunaGiro(o) {
    const v = Number(o.giro) || 0;
    const classe = v === 0 ? "badge-danger" : "badge-warning";
    const dica = v === 0 ? "Nenhuma venda no período" : "Vendas × 100 ÷ (estoque anterior + compras)";
    return `<span class="badge ${classe}" title="${dica}">${v.toLocaleString("pt-BR", { maximumFractionDigits: 2 })}%</span>`;
}

function colunaDias(o) {
    if (o.dias_sem_venda === null || o.dias_sem_venda === undefined) return '<span class="grid-subtitulo" title="Sem venda registrada nas notas dos setores filtrados">nunca vendeu</span>';
    return `<span class="grid-numero">${Number(o.dias_sem_venda).toLocaleString("pt-BR")}</span>`;
}

const PRIORIDADE = { produto: 1, estoque: 2, giro: 3, ult_venda: 4 };
const DIREITA = new Set(["moeda", "quantidade", "percentual", "numero"]);

function classeColuna(c) {
    if (DIREITA.has(c.tipo)) return "text-right text-nowrap";
    if (["data", "sn"].includes(c.tipo) || c.coluna === "unidade") return "text-nowrap";
    return ["texto", "produto_sem_movimento"].includes(c.tipo) ? "grid-quebra" : "";
}

function desenharCelula(c, o) {
    if (c.tipo === "produto_sem_movimento") return colunaProduto(o);
    if (c.tipo === "percentual") return colunaGiro(o);
    if (c.coluna === "dias_sem_venda") return colunaDias(o);
    if (c.tipo === "quantidade") return colunaQuantidade(c, o);
    if (c.tipo === "moeda") return o[c.dado] === null || o[c.dado] === undefined ? traco : `<span class="grid-numero">${moeda(o[c.dado])}</span>`;
    return formatarValor(c, o[c.dado]);
}

function htmlTabela(colunas) {
    return `
        <table id="datatable-sem-movimento-lista" class="table grid-padrao">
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
    const partes = [`${t.produtos.toLocaleString("pt-BR")} ${t.produtos === 1 ? "produto" : "produtos"}`, `estoque ${q(t.estoque)}`];
    if (verCustos && t.valor_parado !== null && t.valor_parado !== undefined) partes.push(`valor parado ${moeda(t.valor_parado)}`);
    return partes.join(" · ");
}

/** Recalcula larguras e colunas no "+" da grid atual. */
export function reorganizarGrid() {
    if ($.fn.dataTable.isDataTable("#datatable-sem-movimento-lista")) $("#datatable-sem-movimento-lista").DataTable().columns.adjust().responsive.recalc();
}
let temporizadorGrid = null;
const reorganizarDepois = () => { clearTimeout(temporizadorGrid); temporizadorGrid = setTimeout(reorganizarGrid, 400); };
$(window).on("resize.semMovimentoGrid", reorganizarDepois);
$(document).on("collapsed.lte.pushmenu.semMovimentoGrid shown.lte.pushmenu.semMovimentoGrid", reorganizarDepois);

/**
 * Cria a grid com as colunas escolhidas (GET /grid_preferencia/produtos_sem_movimento, na ordem).
 * Devolve { tabela, ordenacao, resposta } — resposta(): a última resposta da API (totais, grupos, contexto).
 */
export function criarListagem({ getFiltros, aoCarregar, colunas }) {
    $("#datatable-list-sem-movimento").html(htmlTabela(colunas));
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    const ultima = colunas.length + 1;
    let resposta = null;
    let grupoDaLinha = [];

    const tabela = $("#datatable-sem-movimento-lista").DataTable({
        responsive: true,
        autoWidth: false,
        processing: true,
        serverSide: true,
        searching: false,
        pageLength: 50,
        lengthMenu: [[25, 50, 100, 200], [25, 50, 100, 200]],
        order: [[1, "asc"]],
        language: { ...IDIOMA_DATATABLE, processing: "Calculando o giro dos produtos…" },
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

            api_get("/produtos_sem_movimento/", params)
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
                            const linha = { codigo: o.produto, 0: o.produto };
                            colunas.forEach((c, i) => { linha[i + 1] = desenharCelula(c, o); });
                            linha[ultima] = `<div class="btn-group"><button type="button" class="btn btn-sm btn-light border sm-ver" data-codigo="${escapar(o.produto)}" title="Ver a prévia do produto">Ver</button>${botaoMaisAcoes(itensMenu(o))}</div>`;
                            return linha;
                        }),
                    });
                })
                .catch((erro) => {
                    console.error("Produtos sem movimentação:", erro);
                    resposta = null;
                    grupoDaLinha = [];
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    toastr["error"]("Não foi possível montar o relatório. Confira o % mínimo de giro e o filtro avançado, ou tente novamente.");
                });
        },
        // Cabeçalho de cada grupo (com o subtotal do grupo inteiro) antes da primeira linha dele na página
        drawCallback: function () {
            const $corpo = $(this).find("tbody");
            $corpo.find("tr.sm-grupo").remove();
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
                $(this).before(`<tr class="sm-grupo dtrg-group"><td colspan="${colspan}">${escapar(g.nome)}<span class="sm-grupo-totais">${escapar(textoTotais(g, verCustos))}</span></td></tr>`);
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

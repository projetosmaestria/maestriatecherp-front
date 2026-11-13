import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";
import { botaoMaisAcoes, escapar, qtd } from "../../../helpers/acoes_registro.js";
import { itensMenu, lembrar } from "./acoes.js";
import { quantidadeComprar, editado } from "./editados.js";

/*
 * Grid da listagem de Compras > Necessidade de compra (API /necessidade_compra), com as colunas escolhidas pelo usuário.
 * A coluna 0 (caixas de seleção, prévia, data-codigo) leva o código do produto. "Comprar" é editável na própria linha:
 * o valor digitado fica no sessionStorage (utils/editados.js) e vale para as ações em lote e a exportação.
 */

const casas = (u) => (u === "base" ? 3 : 4);
const NOMES_MES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
export const nomeMes = (m) => `${NOMES_MES[Number(String(m).slice(5, 7)) - 1] || ""}/${String(m).slice(2, 4)}`;

function colunaProduto(o) {
    const codigos = [`<span class="grid-numero">${escapar(o.produto)}</span>`];
    if (o.referencia) codigos.push(`ref. <span class="grid-numero">${escapar(o.referencia)}</span>`);
    const selos = [];
    if (o.abaixo_minimo === "S") selos.push('<span class="badge badge-warning">abaixo do mínimo</span>');
    if (o.controla_lote === "S") selos.push('<span class="badge badge-light border" title="Controla lote/série">lote</span>');
    return `<div class="grid-titulo">${escapar(o.descricao)}</div><div class="grid-subtitulo">${codigos.join(" · ")}${o.grupo_nome ? ` · ${escapar(o.grupo_nome)}` : ""}</div>${selos.length ? `<div class="mt-1">${selos.join(" ")}</div>` : ""}`;
}

/** "Comprar" editável: o valor da grid (ou o digitado), o sugerido esmaecido quando alterado e "voltar ao sugerido". */
export function colunaComprar(o) {
    const valor = quantidadeComprar(o);
    const mudou = editado(o.produto);
    const passo = o.fator_compra > 1 || o.fracionavel === "N" ? "1" : "any";
    return `<div class="nc-comprar${mudou ? " nc-alterado" : ""}">
        <div class="input-group input-group-sm">
            <input type="number" class="form-control text-right nc-comprar-campo" min="0" step="${passo}" value="${valor}" data-produto="${escapar(o.produto)}"
                aria-label="Quantidade a comprar de ${escapar(o.descricao)}" title="Quantidade a comprar (${escapar(o.unidade_compra)})">
            <div class="input-group-append"><span class="input-group-text">${escapar(o.unidade_compra)}</span></div>
        </div>
        ${mudou ? `<div class="grid-subtitulo text-nowrap">sugerido ${qtd(o.comprar, 4)} <a href="#" class="nc-voltar-sugerido" data-produto="${escapar(o.produto)}" title="Voltar ao sugerido"><i class="fas fa-undo"></i></a></div>`
            : o.fator_compra > 1 ? `<div class="grid-subtitulo text-nowrap">= ${qtd(o.comprar_base, 4)} ${escapar(o.unidade_base)}</div>` : ""}
    </div>`;
}

const ORIGEM_PRAZO = { historico: "pelo histórico", cadastro: "do cadastro", sem: "sem prazo" };
const colunaPrazo = (o) => `<span class="grid-numero">${escapar(o.prazo)}</span> <span class="grid-subtitulo">dias</span><div class="grid-subtitulo">${ORIGEM_PRAZO[o.prazo_origem] || ""}</div>`;

const colunaConsumoMeses = (o, u) => (o.consumo_meses || []).map((m) => `<span class="text-nowrap small">${nomeMes(m.mes)} <b class="grid-numero">${qtd(m.quantidade, casas(u))}</b></span>`).join("<br>");

export function colunaAndamento(o) {
    const partes = [];
    if (o.solicitacoes) partes.push(`<span class="badge badge-warning" title="Solicitações de compra aguardando">${o.solicitacoes} solic.</span>`);
    if (o.cotacoes) partes.push(`<span class="badge badge-info" title="Cotações em aberto">${o.cotacoes} cot.</span>`);
    if (o.pedidos) partes.push(`<span class="badge badge-success" title="Pedidos de compra a receber">${o.pedidos} ped.</span>`);
    return partes.length ? `<span class="nc-andamento" title="Já existe documento em andamento: confira antes de comprar"><i class="fas fa-exclamation-triangle text-warning mr-1"></i>${partes.join(" ")}</span>` : '<span class="grid-subtitulo">—</span>';
}

function colunaQuantidade(c, o, u) {
    const v = o[c.dado];
    if (v === null || v === undefined) return '<span class="grid-subtitulo">—</span>';
    const destaque = c.coluna === "falta" && v > 0 ? " font-weight-bold" : "";
    const negativo = Number(v) < 0 ? " text-danger" : "";
    return `<span class="grid-numero${destaque}${negativo}">${qtd(v, casas(u))}</span>`;
}

const DESENHOS = {
    produto_necessidade: colunaProduto,
    comprar_editavel: colunaComprar,
    prazo_fornecedor: colunaPrazo,
    em_andamento: colunaAndamento,
};
const PRIORIDADE = { produto: 1, comprar: 2, falta: 3 };
const DIREITA = new Set(["moeda", "quantidade", "comprar_editavel", "prazo_fornecedor"]);
// Textos curtos (sigla da unidade) não quebram: com o min-width de .grid-quebra a coluna ocupava 120px e empurrava outras para o "+"
const CURTAS = new Set(["unidade"]);

function classeColuna(c) {
    if (c.tipo === "comprar_editavel") return "text-right nc-celula-comprar";
    if (DIREITA.has(c.tipo)) return "text-right text-nowrap";
    if (CURTAS.has(c.coluna)) return "text-nowrap";
    return ["texto", "produto_necessidade"].includes(c.tipo) ? "grid-quebra" : "";
}

function desenharCelula(c, o, unidade) {
    if (DESENHOS[c.tipo]) return DESENHOS[c.tipo](o);
    if (c.tipo === "consumo_meses") return colunaConsumoMeses(o, unidade);
    if (c.tipo === "quantidade") return colunaQuantidade(c, o, unidade);
    if (c.coluna === "fornecedor") return o.fornecedor_nome ? `<span class="grid-quebra">${escapar(o.fornecedor_nome)}</span>` : '<span class="grid-subtitulo">sem fornecedor</span>';
    if (c.coluna === "cobertura_atual") return colunaQuantidade(c, o, unidade);
    return formatarValor(c, o[c.dado]);
}

function htmlTabela(colunas) {
    return `
        <table id="datatable-necessidade-lista" class="table grid-padrao">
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

/** Recalcula larguras e colunas no "+" da grid atual (a grid é recriada ao trocar as colunas: sempre a do DOM). */
function reorganizarGrid() {
    if ($.fn.dataTable.isDataTable("#datatable-necessidade-lista")) $("#datatable-necessidade-lista").DataTable().columns.adjust().responsive.recalc();
}
// Ao redimensionar, o Responsive recalcula na hora, mas o menu lateral abre/fecha depois (ao cruzar 992px) e muda a
// largura da área sem novo resize: a grid ficava mais larga que a tela ou só com a coluna de seleção. Recalcula de novo
// depois da transição do menu.
let temporizadorGrid = null;
const reorganizarDepois = () => { clearTimeout(temporizadorGrid); temporizadorGrid = setTimeout(reorganizarGrid, 400); };
$(window).on("resize.necessidadeGrid", reorganizarDepois);
$(document).on("collapsed.lte.pushmenu.necessidadeGrid shown.lte.pushmenu.necessidadeGrid", reorganizarDepois);

/**
 * Cria a grid com as colunas escolhidas (GET /grid_preferencia/necessidade_compra, na ordem).
 * Devolve { tabela, ordenacao, contexto } — contexto(): o da última resposta (setores, período, fórmula).
 */
export function criarListagem({ getFiltros, aoCarregar, colunas }) {
    $("#datatable-list-necessidade").html(htmlTabela(colunas));
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    const ultima = colunas.length + 1;
    let contexto = null;

    const tabela = $("#datatable-necessidade-lista").DataTable({
        responsive: true,
        autoWidth: false,
        processing: true,
        serverSide: true,
        searching: false,
        pageLength: 25,
        lengthMenu: [[10, 25, 50, 100], [10, 25, 50, 100]],
        order: [[1, "asc"]],
        language: { ...IDIOMA_DATATABLE, processing: "Calculando a necessidade…" },
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: [
            // A caixa de seleção nunca vai para o "+" (no celular, a caixa da linha-filho não marca o produto)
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
            const filtros = getFiltros();
            const params = {
                ...filtros,
                offset: data.start,
                limit: data.length,
                ordem: JSON.stringify([{ campo: ordenacao[ordem.column] || "descricao", ordem: ordem.dir }]),
                colunas: colunas.map((c) => c.coluna).join(","),
            };
            Object.keys(params).forEach((k) => { if (params[k] === "" || params[k] === undefined) delete params[k]; });

            api_get("/necessidade_compra/", params)
                .then((response) => {
                    const lista = response && Array.isArray(response.data) ? response.data : [];
                    contexto = response && response.contexto ? response.contexto : contexto;
                    const total = response && response.total ? parseInt(response.total, 10) : 0;
                    callback({
                        draw: data.draw,
                        recordsTotal: total,
                        recordsFiltered: total,
                        data: lista.map((o) => {
                            lembrar(o);
                            const linha = { codigo: o.produto, 0: o.produto };
                            colunas.forEach((c, i) => { linha[i + 1] = desenharCelula(c, o, filtros.unidade); });
                            linha[ultima] = `<div class="btn-group"><button type="button" class="btn btn-sm btn-light border nc-ver-previa" data-produto="${escapar(o.produto)}" title="Por que comprar">Ver</button>${botaoMaisAcoes(itensMenu(o))}</div>`;
                            return linha;
                        }),
                    });
                })
                .catch((erro) => {
                    console.error("Necessidade de compra:", erro);
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    toastr["error"]("Não foi possível calcular a necessidade de compra. Revise o filtro avançado ou tente novamente.");
                });
        },
    });
    if (aoCarregar) tabela.on("draw", () => aoCarregar(tabela.page.info().recordsDisplay, contexto));
    // As larguras da primeira carga são medidas antes dos dados e da fonte da tela (Poppins): reorganiza depois, para
    // não mandar para o "+" colunas que cabem
    tabela.one("draw", () => {
        reorganizarGrid();
        if (document.fonts && document.fonts.ready) document.fonts.ready.then(reorganizarGrid);
    });
    return { tabela, ordenacao, contexto: () => contexto };
}

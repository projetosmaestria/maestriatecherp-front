import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";

/*
 * Grid de Compras > Custos e preços > Desbloqueio de produtos (GET /preco/desbloqueio): caixa de seleção na primeira
 * coluna, colunas escolhidas pelo usuário (tela "produtos_desbloqueio"), novo custo calculado pela API e clique na
 * linha abrindo a prévia do produto.
 */

function escapar(texto) {
    return String(texto ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

const VAZIO = '<span class="grid-subtitulo">—</span>';
const moeda = (v, casas = 4) => Number(v || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: casas });
const dataBr = (d) => (/^\d{4}-\d{2}-\d{2}/.test(String(d || "")) ? String(d).slice(0, 10).split("-").reverse().join("/") : "");

const DESENHOS = {
    produto: (p) => `<div class="grid-titulo">${escapar(p.descricao)}</div><div class="grid-subtitulo">${escapar([p.referencia, p.marca].filter(Boolean).join(" · "))}</div>`,
    novo_custo: (p) => {
        if (p.sem_compra) return '<span class="grid-subtitulo" title="O produto não tem nota de compra com transação que calcula custo">sem compra</span>';
        if (p.manual) return `<span class="grid-numero">${moeda(p.novo_custo)}</span><div class="grid-subtitulo">custo manual na transação</div>`;
        return `<span class="grid-numero font-weight-bold">${moeda(p.novo_custo)}</span>`;
    },
    variacao: (p) => {
        if (p.variacao === null || p.variacao === undefined) return VAZIO;
        const v = Number(p.variacao);
        const classe = v > 0.005 ? "dp-variacao-alta" : (v < -0.005 ? "dp-variacao-baixa" : "");
        return `<span class="grid-numero ${classe}">${v > 0 ? "+" : ""}${v.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%</span>`;
    },
    ultima_compra: (p) => (p.nota
        ? `<div>${dataBr(p.ultima_compra)} · NF ${escapar(p.nota)}</div><div class="grid-subtitulo">${escapar(p.fornecedor)}${p.transacao ? ` · ${escapar(p.transacao)}` : ""}</div>`
        : (p.ultima_compra ? dataBr(p.ultima_compra) : VAZIO)),
    situacao: (p) => (p.bloqueado === "S" ? '<span class="badge badge-warning"><i class="fas fa-lock mr-1"></i>Bloqueado</span>' : '<span class="badge badge-success">Liberado</span>'),
};
const PRIORIDADE = { produto: 1, novo_custo: 4, situacao: 5, variacao: 6, custo_atual: 7, ultima_compra: 8 };

function desenharCelula(col, p) {
    if (col.coluna === "codigo") return `<span class="grid-numero">${escapar(p.codigo)}</span>`;
    if (DESENHOS[col.tipo]) return DESENHOS[col.tipo](p, col);
    return formatarValor(col, p[col.dado]);
}

/** Cria a grid com as colunas escolhidas. Devolve { tabela, linhas } (linhas: código → dados da linha). */
function criarListagem({ getFiltros, aoCarregar, colunas }) {
    $("#grid-desbloqueio").html(`
        <table id="datatable-desbloqueio" class="table grid-padrao">
            <thead><tr><th></th>${colunas.map((c) => `<th>${escapar(c.rotulo)}</th>`).join("")}<th></th></tr></thead>
            <tbody></tbody>
        </table>`);
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    const linhas = new Map();
    let ultimoPedido = 0;
    const tabela = $("#datatable-desbloqueio").DataTable({
        responsive: true,
        autoWidth: false,
        processing: true,
        serverSide: true,
        searching: false,
        pageLength: 25,
        lengthMenu: [[10, 25, 50, 100], [10, 25, 50, 100]],
        order: [],
        language: IDIOMA_DATATABLE,
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: [
            { targets: 0, orderable: false, checkboxes: { selectRow: true }, responsivePriority: 2 },
            ...colunas.map((c, i) => ({
                targets: i + 1,
                orderable: !!c.ordem,
                responsivePriority: prioridadeColuna(PRIORIDADE, c, i),
                className: ["moeda", "novo_custo", "variacao"].includes(c.tipo) ? "text-right text-nowrap" : (c.tipo === "data" ? "text-nowrap" : (["ultima_compra", "texto"].includes(c.tipo) ? "grid-quebra" : "")),
            })),
            { targets: colunas.length + 1, orderable: false, responsivePriority: 3, className: "text-right text-nowrap" },
        ],
        select: { style: "multi", selector: "td:first-child" },
        ajax: (data, callback) => {
            const pedido = ++ultimoPedido;
            const ordem = data.order && data.order[0] ? [{ campo: ordenacao[data.order[0].column] || "ult_compra", ordem: data.order[0].dir }] : [];
            api_get("/preco/desbloqueio", {
                offset: data.start,
                limit: data.length,
                ordem: JSON.stringify(ordem),
                ...getFiltros(),
            }).then((r) => {
                if (pedido !== ultimoPedido) return;
                const lista = r && Array.isArray(r.data) ? r.data : [];
                const total = r && r.total ? parseInt(r.total, 10) : 0;
                if (typeof r === "string") toastr["error"]("Não foi possível carregar os produtos. Tente novamente.");
                lista.forEach((p) => linhas.set(String(p.codigo), p));
                callback({
                    draw: data.draw, recordsTotal: total, recordsFiltered: total,
                    data: lista.map((p) => [
                        p.codigo,
                        ...colunas.map((col) => desenharCelula(col, p)),
                        `<button type="button" class="btn btn-sm btn-light border btn-previa" data-codigo="${escapar(p.codigo)}" title="Prévia dos preços em cada tabela">Prévia</button>`,
                    ]),
                });
                if (aoCarregar) aoCarregar(total);
            }).catch(() => {
                callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                toastr["error"]("Não foi possível carregar os produtos. Tente novamente.");
            });
        },
    });
    return { tabela, linhas };
}

export { criarListagem, escapar, moeda, dataBr };

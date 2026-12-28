import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";
import { escapar, dataBr } from "../../../helpers/acoes_registro.js";
import { consultarApi } from "../../../helpers/api/consulta.js";

/*
 * Grid do Gerenciador de Comissão Marketplace (GET /gestao_comissao_marketplace), com as colunas escolhidas pelo
 * usuário (GET /grid_preferencia/gestao_comissao_marketplace). A 1ª coluna (escondida) é o ID do lançamento, que abre
 * a prévia. Sem ordem escolhida, vale a do desktop: cadastro, pedido e tipo.
 */

export const registros = new Map();
export const n2 = (v) => Number(v || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const seloOrigem = (l) => `<span class="selo-origem ${escapar(l.origem)}">${escapar(l.origem_nome)}</span>`;
export const textoPedido = (l) => `${l.pedido}${l.id_interna ? ` · ${l.id_interna}` : ""}`;

const DESENHOS = {
    data_hora: (c, r) => `<span class="text-nowrap">${escapar(dataBr(r[c.dado]))}</span>`,
    pedido: (c, r) => `<div class="grid-titulo text-nowrap">${escapar(r.pedido)}</div>${r.id_interna ? `<div class="grid-subtitulo">${escapar(r.id_interna)}</div>` : ""}`,
    tipo: (c, r) => `${escapar(r.tipo_nome)}${r.parcela > 1 ? `<div class="grid-subtitulo">Parcela ${r.parcela}</div>` : ""}`,
    vendedor: (c, r) => `${escapar(r.vendedor_nome || "")}<div class="grid-subtitulo">${escapar(r.vendedor)}</div>`,
    moeda: (c, r) => `<span class="grid-numero">${n2(r[c.dado])}</span>`,
    percentual: (c, r) => (r.percentual === null ? "" : `<span class="grid-numero">${n2(r.percentual)}%</span>`),
    origem: (c, r) => seloOrigem(r),
    sn: (c, r) => (r[c.dado] ? "Sim" : "Não"),
    data: (c, r) => (r[c.dado] ? dataBr(r[c.dado]).slice(0, 10) : ""),
};
const PRIORIDADE = { pedido: 1, comissao: 2, tipo: 3, cadastro: 4, origem: 5 };
const DIREITA = new Set(["moeda", "percentual", "numero"]);

export function criarListagem({ getFiltros, aoCarregar, colunas }) {
    $("#grid-lista").html(`
        <table id="datatable-gcm" class="table grid-padrao">
            <thead><tr><th></th>${colunas.map((c) => `<th${DIREITA.has(c.tipo) ? ' class="text-right"' : ""}>${escapar(c.rotulo)}</th>`).join("")}</tr></thead>
            <tbody></tbody>
        </table>`);
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    let ultimoPedido = 0;
    const tabela = $("#datatable-gcm").DataTable({
        responsive: true, autoWidth: false, processing: true, serverSide: true, searching: false, pageLength: 50,
        lengthMenu: [[25, 50, 100, 300], [25, 50, 100, 300]], order: [], language: IDIOMA_DATATABLE,
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: [
            { targets: 0, orderable: false, checkboxes: { selectRow: true, selectAllPages: false }, responsivePriority: 1 },
            ...colunas.map((c, i) => ({
                targets: i + 1, orderable: !!c.ordem, responsivePriority: prioridadeColuna(PRIORIDADE, c, i),
                className: DIREITA.has(c.tipo) ? "text-right text-nowrap" : "",
            })),
        ],
        select: { style: "multi", selector: "td:first-child" },
        createdRow: (linha, dados) => { const r = registros.get(String(dados[0])); if (r && r.cancelamento) linha.classList.add("cancelada"); },
        ajax: (data, callback) => {
            const ordem = data.order && data.order[0];
            const params = { ...getFiltros(), offset: data.start, limit: data.length };
            if (ordem && ordenacao[ordem.column]) params.ordem = JSON.stringify([{ campo: ordenacao[ordem.column], ordem: ordem.dir }]);
            const pedido = ++ultimoPedido;
            consultarApi("/gestao_comissao_marketplace", params).then((r) => {
                if (pedido !== ultimoPedido) return;
                if (!r.ok) {
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    toastr["error"](r.mensagem || "Não foi possível carregar as comissões.");
                    aoCarregar(null);
                    return;
                }
                const itens = r.dados.data || [];
                itens.forEach((x) => registros.set(String(x.id), x));
                callback({
                    draw: data.draw, recordsTotal: r.dados.total, recordsFiltered: r.dados.total,
                    data: itens.map((x) => [x.id, ...colunas.map((c) => (DESENHOS[c.tipo] ? DESENHOS[c.tipo](c, x) : formatarValor(c, x[c.dado])))]),
                });
                aoCarregar(r.dados);
            });
        },
    });
    return { tabela, ordenacao };
}

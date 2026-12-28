import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";
import { escapar, dataBr } from "../../../helpers/acoes_registro.js";
import { consultarApi } from "../../../helpers/api/consulta.js";

/*
 * Grid dos acertos de venda ambulante (GET /acerto_ambulante), com as colunas escolhidas pelo usuário
 * (GET /grid_preferencia/acerto_ambulante). A 1ª coluna (escondida) é o código, que abre a prévia. As cores seguem o
 * desktop: em aberto, finalizado (azul) e faturado (verde).
 */

export const registros = new Map();
export const seloSituacao = (a) => `<span class="selo-acerto ${escapar(a.situacao)}">${escapar(a.situacao_nome)}</span>`;
const n2 = (v) => Number(v || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const DESENHOS = {
    vendedor: (c, r) => `<div class="grid-titulo">${escapar(r.vendedor_nome || "")}</div><div class="grid-subtitulo">${escapar(r.vendedor)}</div>`,
    situacao: (c, r) => seloSituacao(r),
    moeda: (c, r) => `<span class="grid-numero${Number(r[c.dado]) < 0 ? " saldo-negativo" : ""}">${n2(r[c.dado])}</span>`,
    texto: (c, r) => (/_em$/.test(c.coluna) ? (r[c.dado] ? dataBr(r[c.dado]) : '<span class="grid-subtitulo">—</span>') : escapar(r[c.dado] || "")),
};
const PRIORIDADE = { vendedor: 1, codigo: 2, saldo_final: 3, situacao: 4, data: 5 };
const DIREITA = new Set(["numero", "moeda"]);

export function criarListagem({ getFiltros, aoCarregar, colunas }) {
    $("#grid-lista").html(`
        <table id="datatable-acertos" class="table grid-padrao">
            <thead><tr><th></th>${colunas.map((c) => `<th${DIREITA.has(c.tipo) ? ' class="text-right"' : ""}>${escapar(c.rotulo)}</th>`).join("")}</tr></thead>
            <tbody></tbody>
        </table>`);
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    let ultimoPedido = 0;
    const tabela = $("#datatable-acertos").DataTable({
        responsive: true, autoWidth: false, processing: true, serverSide: true, searching: false, pageLength: 50,
        lengthMenu: [[25, 50, 100, 300], [25, 50, 100, 300]], order: [], language: IDIOMA_DATATABLE,
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: [
            { targets: 0, orderable: false, checkboxes: { selectRow: true, selectAllPages: false }, responsivePriority: 1 },
            ...colunas.map((c, i) => ({
                targets: i + 1, orderable: !!c.ordem, responsivePriority: prioridadeColuna(PRIORIDADE, c, i),
                className: DIREITA.has(c.tipo) ? "text-right text-nowrap" : c.tipo === "data" ? "text-nowrap" : "",
            })),
        ],
        select: { style: "multi", selector: "td:first-child" },
        createdRow: (linha, dados) => { const r = registros.get(String(dados[0])); if (r) linha.classList.add(`situacao-${r.situacao}`); },
        ajax: (data, callback) => {
            const ordem = data.order && data.order[0];
            const params = { ...getFiltros(), offset: data.start, limit: data.length };
            if (ordem && ordenacao[ordem.column]) params.ordem = JSON.stringify([{ campo: ordenacao[ordem.column], ordem: ordem.dir }]);
            const pedido = ++ultimoPedido;
            consultarApi("/acerto_ambulante", params).then((r) => {
                if (pedido !== ultimoPedido) return;
                if (!r.ok) {
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    toastr["error"](r.mensagem || "Não foi possível carregar os acertos.");
                    return;
                }
                const itens = r.dados.data || [];
                itens.forEach((x) => registros.set(String(x.codigo), x));
                callback({
                    draw: data.draw, recordsTotal: r.dados.total, recordsFiltered: r.dados.total,
                    data: itens.map((x) => [x.codigo, ...colunas.map((c) => (DESENHOS[c.tipo] ? DESENHOS[c.tipo](c, x) : formatarValor(c, x[c.dado])))]),
                });
                aoCarregar(r.dados);
            });
        },
    });
    return { tabela, ordenacao };
}

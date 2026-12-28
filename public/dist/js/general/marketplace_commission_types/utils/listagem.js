import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";
import { escapar, dataBr } from "../../../helpers/acoes_registro.js";
import { consultarApi } from "../../../helpers/api/consulta.js";

/*
 * Grid dos Tipos de Lançamento de Comissão Marketplace (GET /tipo_lancamento_comissao), com as colunas escolhidas
 * pelo usuário (GET /grid_preferencia/tipo_lancamento_comissao). A 1ª coluna (escondida) é o código, que abre a
 * prévia. Ordem padrão do desktop: o mais novo primeiro.
 */

export const registros = new Map();
export const seloDc = (t) => `<span class="selo-dc ${escapar(t.tipo_valor)}">${escapar(t.tipo_valor_nome)}</span>`;
export const seloAtivo = (t) => (t.ativo ? '<span class="badge badge-success">Ativo</span>' : '<span class="badge badge-secondary">Inativo</span>');

const DESENHOS = {
    descricao: (c, r) => `<div class="grid-titulo">${escapar(r.descricao)}</div><div class="grid-subtitulo">Código ${r.id}</div>`,
    debito_credito: (c, r) => seloDc(r),
    ativo: (c, r) => seloAtivo(r),
    cadastro: (c, r) => escapar(r[c.dado] ? `${r[c.coluna] || ""} - ${r[c.dado]}`.replace(/^ - /, "") : ""),
    data: (c, r) => (r[c.dado] ? dataBr(r[c.dado]) : ""),
};
const PRIORIDADE = { descricao: 1, layout: 2, tipo_valor: 3, ativo: 4, tipo_conciliacao: 5 };

export function criarListagem({ getFiltros, aoCarregar, colunas }) {
    $("#grid-lista").html(`
        <table id="datatable-tlc" class="table grid-padrao">
            <thead><tr><th></th>${colunas.map((c) => `<th${c.tipo === "numero" ? ' class="text-right"' : ""}>${escapar(c.rotulo)}</th>`).join("")}</tr></thead>
            <tbody></tbody>
        </table>`);
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    let ultimoPedido = 0;
    const tabela = $("#datatable-tlc").DataTable({
        responsive: true, autoWidth: false, processing: true, serverSide: true, searching: false, pageLength: 50,
        lengthMenu: [[25, 50, 100, 300], [25, 50, 100, 300]], order: [], language: IDIOMA_DATATABLE,
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: [
            { targets: 0, orderable: false, checkboxes: { selectRow: true, selectAllPages: false }, responsivePriority: 1 },
            ...colunas.map((c, i) => ({
                targets: i + 1, orderable: !!c.ordem, responsivePriority: prioridadeColuna(PRIORIDADE, c, i),
                className: c.tipo === "numero" ? "text-right text-nowrap" : c.tipo === "data" ? "text-nowrap" : "",
            })),
        ],
        select: { style: "multi", selector: "td:first-child" },
        createdRow: (linha, dados) => { const r = registros.get(String(dados[0])); if (r && !r.ativo) linha.classList.add("tipo-inativo"); },
        ajax: (data, callback) => {
            const ordem = data.order && data.order[0];
            const params = { ...getFiltros(), offset: data.start, limit: data.length };
            if (ordem && ordenacao[ordem.column]) params.ordem = JSON.stringify([{ campo: ordenacao[ordem.column], ordem: ordem.dir }]);
            const pedido = ++ultimoPedido;
            consultarApi("/tipo_lancamento_comissao", params).then((r) => {
                if (pedido !== ultimoPedido) return;
                if (!r.ok) {
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    toastr["error"](r.mensagem || "Não foi possível carregar os tipos de lançamento.");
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

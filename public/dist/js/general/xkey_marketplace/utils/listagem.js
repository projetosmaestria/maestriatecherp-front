import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";
import { escapar } from "../../../helpers/acoes_registro.js";
import { consultarApi } from "../../../helpers/api/consulta.js";

/*
 * Grid dos cadastros do MaestriaTech Marketplace (GET /xkey_marketplace/:cadastro), com as colunas escolhidas pelo usuário
 * (GET /grid_preferencia/xkm_:cadastro). A 1ª coluna é a seleção (exclusão em lote). Os tipos das colunas vêm da
 * definição do cadastro na API: texto, numero, data, sn, opcao, referencia e uso.
 */

export const registros = new Map();

/** Desenho por tipo de coluna; `formulario` (campos da API) dá as opções e os nomes das referências. */
function desenhos(formulario) {
    const porChave = Object.fromEntries(formulario.map((c) => [c.chave, c]));
    const vazio = '<span class="grid-subtitulo">—</span>';
    return {
        opcao: (c, r) => escapar((porChave[c.coluna] && porChave[c.coluna].opcoes && porChave[c.coluna].opcoes[r[c.dado]]) || r[c.dado] || ""),
        referencia: (c, r) => {
            const nome = c.coluna === "categoria" ? r.categoria_nome : r.tabela_preco_nome;
            return r[c.dado] ? `<div>${escapar(nome || "")}</div><div class="grid-subtitulo">${escapar(r[c.dado])}</div>` : vazio;
        },
        uso: (c, r) => (r.uso && r.uso.total ? `<span class="uso-registro">${escapar(r.uso.texto)}</span>` : '<span class="uso-registro sem-uso">Sem uso</span>'),
        sn: (c, r) => (r[c.dado] === "S" ? '<span class="badge badge-light border">Sim</span>' : '<span class="text-muted">Não</span>'),
        texto: (c, r) => (c.coluna === "descricao" ? `<div class="grid-titulo">${escapar(r.descricao)}</div>` : (r[c.dado] ? escapar(r[c.dado]) : vazio)),
    };
}
const PRIORIDADE = { descricao: 1, codigo: 2, codigo_marketplace: 3, categoria: 4, ativo: 5, uso: 6 };
const DIREITA = new Set(["numero"]);

/** Cria a grid. Devolve { tabela, ordenacao }. */
export function criarListagem({ cadastro, getFiltros, aoCarregar, colunas, formulario }) {
    const desenho = desenhos(formulario);
    $("#grid-lista").html(`
        <table id="datatable-xkm" class="table grid-padrao">
            <thead><tr><th></th>${colunas.map((c) => `<th${DIREITA.has(c.tipo) ? ' class="text-right"' : ""}>${escapar(c.rotulo)}</th>`).join("")}</tr></thead>
            <tbody></tbody>
        </table>`);
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    let ultimoPedido = 0;
    const tabela = $("#datatable-xkm").DataTable({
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
        ajax: (data, callback) => {
            const ordem = data.order && data.order[0];
            const params = { ...getFiltros(), offset: data.start, limit: data.length };
            if (ordem && ordenacao[ordem.column]) params.ordem = JSON.stringify([{ campo: ordenacao[ordem.column], ordem: ordem.dir }]);
            const pedido = ++ultimoPedido;
            consultarApi(`/xkey_marketplace/${cadastro}`, params).then((r) => {
                if (pedido !== ultimoPedido) return;
                if (!r.ok) {
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    toastr[r.status === 422 ? "warning" : "error"](r.mensagem || "Não foi possível carregar a lista.");
                    return;
                }
                const itens = r.dados.data || [];
                itens.forEach((x) => registros.set(String(x.codigo), x));
                callback({
                    draw: data.draw, recordsTotal: r.dados.total, recordsFiltered: r.dados.total,
                    data: itens.map((x) => [x.codigo, ...colunas.map((c) => (desenho[c.tipo] ? desenho[c.tipo](c, x) : formatarValor(c, x[c.dado])))]),
                });
                aoCarregar(r.dados.total);
            });
        },
    });
    return { tabela, ordenacao };
}

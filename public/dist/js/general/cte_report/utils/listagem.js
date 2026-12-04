import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";
import { escapar, dataBr } from "../../../helpers/acoes_registro.js";
import { consultarApi } from "../../../helpers/api/consulta.js";

/*
 * Grid do Relatório de CT-e (GET /relatorio_cte), com as colunas escolhidas pelo usuário
 * (GET /grid_preferencia/relatorio_cte). A 1ª coluna (escondida) é o ID do CT-e, que abre a prévia. Sem ordem
 * escolhida, vale a do desktop: empresa, emissão e número.
 */

export const registros = new Map();
export const seloSituacao = (c) => `<span class="selo-cte ${escapar(c.situacao)}">${escapar(c.situacao_nome)}</span>`;
export const numeroCte = (c) => `${c.serie ? `${escapar(c.serie)}-` : ""}${String(c.numero).padStart(8, "0")}`;
export const cidade = (nome, uf) => [nome, uf].filter(Boolean).join("-");
const n2 = (v) => Number(v || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const DESENHOS = {
    cte: (c, r) => `<div class="grid-titulo text-nowrap">${numeroCte(r)}</div>${r.nota ? `<div class="grid-subtitulo">Nota ${escapar(r.nota)}</div>` : ""}`,
    situacao: (c, r) => seloSituacao(r),
    tomador: (c, r) => `<div class="grid-titulo">${escapar(r.tomador_nome || "")}</div><div class="grid-subtitulo">${escapar(r.tomador_papel_nome)}${r.tomador_interno ? " · interno" : ""}</div>`,
    trajeto: (c, r) => `<span class="text-nowrap">${escapar(cidade(r.municipio_inicio_nome, r.uf_inicio))}</span> → <span class="text-nowrap">${escapar(cidade(r.municipio_fim_nome, r.uf_fim))}</span>`,
    origem: (c, r) => (r.importado ? "Importado do XML" : "Emitido no Maestria ERP"),
    moeda: (c, r) => `<span class="grid-numero">${n2(r[c.dado])}</span>`,
    data: (c, r) => (r[c.dado] ? dataBr(r[c.dado]) : ""),
};
const PRIORIDADE = { numero: 1, tomador: 2, total_prestacao: 3, emissao: 4, situacao: 5 };
const DIREITA = new Set(["numero", "moeda"]);

export function criarListagem({ getFiltros, aoCarregar, colunas }) {
    $("#grid-lista").html(`
        <table id="datatable-cte" class="table grid-padrao">
            <thead><tr><th>ID</th>${colunas.map((c) => `<th${DIREITA.has(c.tipo) ? ' class="text-right"' : ""}>${escapar(c.rotulo)}</th>`).join("")}</tr></thead>
            <tbody></tbody>
        </table>`);
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    let ultimoPedido = 0;
    const tabela = $("#datatable-cte").DataTable({
        responsive: true, autoWidth: false, processing: true, serverSide: true, searching: false, pageLength: 50,
        lengthMenu: [[25, 50, 100, 300], [25, 50, 100, 300]], order: [], language: IDIOMA_DATATABLE,
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: [
            { targets: 0, visible: false, orderable: false },
            ...colunas.map((c, i) => ({
                targets: i + 1, orderable: !!c.ordem, responsivePriority: prioridadeColuna(PRIORIDADE, c, i),
                className: DIREITA.has(c.tipo) ? "text-right text-nowrap" : c.tipo === "data" ? "text-nowrap" : "",
            })),
        ],
        createdRow: (linha, dados) => { const r = registros.get(String(dados[0])); if (r) linha.classList.add(`situacao-${r.situacao}`); },
        ajax: (data, callback) => {
            const ordem = data.order && data.order[0];
            const params = { ...getFiltros(), offset: data.start, limit: data.length };
            if (ordem && ordenacao[ordem.column]) params.ordem = JSON.stringify([{ campo: ordenacao[ordem.column], ordem: ordem.dir }]);
            const pedido = ++ultimoPedido;
            consultarApi("/relatorio_cte", params).then((r) => {
                if (pedido !== ultimoPedido) return;
                if (!r.ok) {
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    toastr["error"](r.mensagem || "Não foi possível carregar os CT-e.");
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

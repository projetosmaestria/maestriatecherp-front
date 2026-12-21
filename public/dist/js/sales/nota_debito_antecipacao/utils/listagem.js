import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";
import { botaoMaisAcoes, escapar, moeda, dataBr } from "../../../helpers/acoes_registro.js";
import { menuAcoes } from "./acoes.js";

/*
 * Grid de Venda e Faturamento > Notas de débito de antecipações, com as colunas escolhidas pelo usuário
 * (GET /grid_preferencia/nota_debito_antecipacao). Sem ordem escolhida, a API traz as pendentes primeiro, pelo prazo.
 */

export const registros = new Map();

const SITUACOES = {
    PENDENTE: ["Pendente", "badge-warning"], EMITIDA: ["Emitida", "badge-success"],
    DISPENSADA: ["Dispensada", "badge-secondary"], CANCELADA: ["Cancelada", "badge-danger"],
};
export const seloSituacao = (r) => {
    const [texto, cor] = SITUACOES[r.situacao] || [r.situacao_nome || r.situacao, "badge-light border"];
    return `<span class="badge ${cor}">${escapar(r.situacao_nome || texto)}</span>`;
};

/** Prazo da pendente: vencido em vermelho, vence hoje ou amanhã em amarelo. */
const CLASSE_PRAZO = { VENCIDO: "badge-danger", VENCE_HOJE: "badge-warning", VENCE_AMANHA: "badge-warning", NO_PRAZO: "badge-light border" };
export function htmlPrazo(r) {
    if (r.situacao !== "PENDENTE") return '<span class="grid-subtitulo">—</span>';
    return `<span class="grid-numero${r.prazo === "VENCIDO" ? " text-danger font-weight-bold" : ""}">${escapar(dataBr(r.prazo_emissao))}</span>
        <div><span class="badge ${CLASSE_PRAZO[r.prazo] || "badge-light border"}">${escapar(r.prazo_nome || "")}</span></div>`;
}

function colunaAcoes(r) {
    return `
        <div class="btn-group">
            <button type="button" class="btn btn-sm btn-light border btn-ver-previa" data-codigo="${r.id}">Ver</button>
            ${botaoMaisAcoes(menuAcoes(r))}
        </div>`;
}

const codigo = (v) => (Number(v) > 0 ? `<span class="grid-numero">${escapar(v)}</span>` : '<span class="grid-subtitulo">—</span>');
const DESENHOS = {
    cliente: (r) => `<div class="grid-titulo">${escapar(r.cliente_nome || `Cliente ${r.cliente}`)}</div>
        <div class="grid-subtitulo">${escapar([r.cliente_documento, r.empresa_nome].filter(Boolean).join(" · "))}</div>`,
    situacao: (r) => `${seloSituacao(r)}${r.motivo && r.situacao !== "EMITIDA" ? `<div class="grid-subtitulo text-truncate" style="max-width:220px" title="${escapar(r.motivo)}">${escapar(r.motivo)}</div>` : ""}`,
    prazo: (r) => htmlPrazo(r),
    nota: (r, c) => (r[c.dado] ? `<span class="grid-numero">${escapar(r[c.dado])}</span>${c.coluna === "nota_debito" && r.nota_debito_cancelada ? ' <span class="badge badge-danger">cancelada</span>' : ""}` : '<span class="grid-subtitulo">—</span>'),
};
const VALORES = {
    valor: (r) => `<span class="grid-numero">${moeda(r.valor)}</span>`,
    valor_dispensado: (r) => `<span class="grid-numero">${moeda(r.valor_dispensado)}</span>`,
    valor_nota: (r) => `<span class="grid-numero">${moeda(r.valor_nota)}</span>`,
    pedido: (r) => codigo(r.pedido), id: (r) => codigo(r.id), titulo: (r) => codigo(r.titulo),
    criado_em: (r) => escapar(dataBr(r.criado_em)),
};
const PRIORIDADE = { cliente: 1, valor: 4, prazo_emissao: 5, situacao: 6, pedido: 7 };
const DIREITA = new Set(["moeda", "numero"]);

function desenharCelula(c, r) {
    if (VALORES[c.coluna]) return VALORES[c.coluna](r);
    if (DESENHOS[c.tipo]) return DESENHOS[c.tipo](r, c);
    return formatarValor(c, c.dado ? r[c.dado] : r[`col_${c.coluna}`]);
}

function htmlTabela(colunas) {
    return `
        <table id="datatable-nota-debito" class="table grid-padrao">
            <thead><tr><th></th>${colunas.map((c) => `<th${DIREITA.has(c.tipo) ? ' class="text-right"' : ""}>${escapar(c.rotulo)}</th>`).join("")}<th></th></tr></thead>
            <tbody></tbody>
        </table>`;
}

/** Cria a grid. Devolve { tabela, ordenacao }. aoCarregar(total, totais) atualiza o resumo. */
export function criarListagem({ getFiltros, aoCarregar, colunas }) {
    $("#grid-lista").html(htmlTabela(colunas));
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    const tabela = $("#datatable-nota-debito").DataTable({
        responsive: true, autoWidth: false, processing: true, serverSide: true, searching: false, pageLength: 25,
        lengthMenu: [[10, 25, 50, 100], [10, 25, 50, 100]], order: [], language: IDIOMA_DATATABLE,
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: [
            { targets: 0, orderable: false, checkboxes: { selectRow: true }, responsivePriority: 3 },
            ...colunas.map((c, i) => ({
                targets: i + 1, orderable: !!c.ordem, responsivePriority: prioridadeColuna(PRIORIDADE, c, i),
                className: DIREITA.has(c.tipo) ? "text-right text-nowrap" : c.tipo === "prazo" ? "text-nowrap" : "",
            })),
            { targets: colunas.length + 1, orderable: false, responsivePriority: 2, className: "text-right text-nowrap" },
        ],
        select: { style: "multi", selector: "td:first-child" },
        ajax: async (data, callback) => {
            const ordem = data.order && data.order[0] ? data.order[0] : null;
            const params = { offset: data.start, limit: data.length, colunas: colunas.map((c) => c.coluna).join(",") };
            if (ordem && ordenacao[ordem.column]) { params.ordem = ordenacao[ordem.column]; params.direcao = ordem.dir; }
            Object.entries(getFiltros()).forEach(([k, v]) => { if (v !== "" && v !== undefined) params[k] = v; });
            const resposta = await api_get("/nota_debito_antecipacao", params).catch(() => "HTTP error: 0");
            if (typeof resposta === "string" || !resposta) {
                callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                const status = (String(resposta).match(/HTTP error: (\d+)/) || [])[1];
                toastr["error"](status === "403" ? "Você não tem permissão para consultar as notas de débito de antecipações (1053.01)."
                    : status === "422" ? "O filtro avançado tem uma condição inválida. Revise o filtro."
                        : "Não foi possível carregar as antecipações. Tente novamente.");
                return;
            }
            const itens = Array.isArray(resposta.data) ? resposta.data : [];
            const total = Number(resposta.total) || 0;
            registros.clear();
            itens.forEach((x) => registros.set(String(x.id), x));
            callback({ draw: data.draw, recordsTotal: total, recordsFiltered: total, data: itens.map((x) => [x.id, ...colunas.map((c) => desenharCelula(c, x)), colunaAcoes(x)]) });
            if (aoCarregar) aoCarregar(total, resposta.totais || null, resposta.instalado !== false);
        },
    });
    return { tabela, ordenacao };
}

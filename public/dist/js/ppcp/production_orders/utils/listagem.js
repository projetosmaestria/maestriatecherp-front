import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";
import { botaoMaisAcoes } from "../../../helpers/acoes_registro.js";
import { itensMenu } from "./acoes.js";

/*
 * Grid da listagem de ordens de produção (GET /ordens_producao/lista), com as colunas escolhidas pelo usuário
 * (catálogo em GET /grid_preferencia/ordens_producao). Primeira coluna com a caixa de seleção (excluir em lote).
 */

export function escapar(texto) {
    return String(texto ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

export const quantidade = (v) => Number(v || 0).toLocaleString("pt-BR", { maximumFractionDigits: 3 });
export const dataHora = (d) => (/^\d{4}-\d{2}-\d{2}/.test(String(d || "")) ? `${String(d).slice(0, 10).split("-").reverse().join("/")}${String(d).length > 10 ? ` ${String(d).slice(11, 16)}` : ""}` : "");

export const SITUACOES = {
    A: ["Não iniciada", "badge-secondary"],
    N: ["Em andamento", "badge-primary"],
    P: ["Pausada", "badge-warning"],
    E: ["Encerrada", "badge-success"],
};

/** Selos da situação: a situação calculada pelas operações, "Atrasada" e "Urgente". */
export function selosSituacao(r) {
    const [texto, classe] = SITUACOES[r.situacao_calc] || SITUACOES.A;
    let html = `<span class="badge ${classe}">${texto}</span>`;
    if (r.atrasada === "S") html += ` <span class="badge badge-danger" title="Previsão de término vencida há ${r.dias_atraso || 0} dia(s)">Atrasada</span>`;
    if (r.urgente === "S" && r.situacao !== "E") html += ' <span class="badge badge-light border border-danger text-danger">Urgente</span>';
    return html;
}

export function progresso(r) {
    const total = Number(r.ops_total) || 0;
    const feitas = Number(r.ops_concluidas) || 0;
    if (!total) return '<span class="grid-subtitulo">Sem operações</span>';
    const pct = Math.round((feitas / total) * 100);
    return `<div class="d-flex align-items-center" style="gap:.4rem;min-width:7rem" title="${feitas} de ${total} operações finalizadas">
        <div class="progress flex-grow-1" style="height:6px"><div class="progress-bar${pct === 100 ? " bg-success" : ""}" style="width:${pct}%"></div></div>
        <span class="grid-numero small">${feitas}/${total}</span></div>`;
}

function colunaAcoes(r) {
    const base = window.base_url || "";
    return `
        <div class="btn-group">
            <a href="${base}/ppcp/production_orders/view/${r.codigo}" class="btn btn-sm btn-light border">Ver</a>
            ${botaoMaisAcoes(itensMenu(r))}
        </div>`;
}

// Desenho das colunas próprias da tela; as demais usam formatarValor() pelo tipo do catálogo
const DESENHOS = {
    ordem: (r) => `<div class="grid-titulo grid-numero">${escapar(r.codigo)}</div>${r.cod_producao && Number(r.cod_producao) !== Number(r.codigo) ? `<div class="grid-subtitulo">Prod. ${escapar(r.cod_producao)}</div>` : ""}`,
    produto: (r) => `<div class="grid-titulo">${escapar(r.produto_descricao || `Produto ${r.produto}`)}</div><div class="grid-subtitulo">Cód. ${escapar(r.produto)}${r.referencia ? ` · Ref. ${escapar(r.referencia)}` : ""}${r.responsavel_nome ? ` · ${escapar(r.responsavel_nome)}` : ""}</div>`,
    quantidade: (r) => `<span class="grid-numero">${quantidade(r.quantidade)}</span>${r.unidade ? ` <small class="text-muted">${escapar(r.unidade)}</small>` : ""}`,
    situacao: selosSituacao,
    progresso,
    inicio: (r) => `<span class="grid-numero">${dataHora(r.inicio) || "—"}</span>`,
    previsao: (r) => (r.situacao === "E"
        ? `<span class="grid-numero">${dataHora(r.previsao) || "—"}</span><div class="grid-subtitulo">Término ${dataHora(r.termino) || "—"}</div>`
        : `<span class="grid-numero${r.atrasada === "S" ? " text-danger font-weight-bold" : ""}">${dataHora(r.previsao) || "—"}</span>`),
    termino: (r) => `<span class="grid-numero">${dataHora(r.termino) || "—"}</span>`,
    // Uma por linha e com largura limitada: o texto corrido empurrava as outras colunas para o "+" da grid responsiva
    caracteristicas: (r) => (r.col_caracteristicas
        ? `<div class="small" style="max-width:14rem">${r.col_caracteristicas.split("; ").map((c) => `<div>${escapar(c)}</div>`).join("")}</div>`
        : '<span class="grid-subtitulo">—</span>'),
};
// Prioridade no celular (menor aparece primeiro)
const PRIORIDADE = { ordem: 1, produto: 1, situacao: 4, previsao: 5, quantidade: 6, progresso: 7, inicio: 8 };
const DIREITA = new Set(["moeda", "quantidade", "numero"]);

function htmlTabela(colunas) {
    return `
        <table id="datatable-ordens-producao" class="table grid-padrao">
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

/** Cria a grid com as colunas escolhidas. Devolve { tabela, ordenacao } (índice da coluna -> campo de ordem da API). */
export function criarListagem({ getFiltros, aoCarregar, colunas }) {
    $("#grid-lista").html(htmlTabela(colunas));
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    const ultima = colunas.length + 1;

    const tabela = $("#datatable-ordens-producao").DataTable({
        responsive: true,
        autoWidth: false,
        processing: true,
        serverSide: true,
        searching: false,
        pageLength: 25,
        lengthMenu: [[10, 25, 50, 100], [10, 25, 50, 100]],
        order: [[1, "desc"]],
        language: IDIOMA_DATATABLE,
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: [
            { targets: 0, orderable: false, checkboxes: { selectRow: true }, responsivePriority: 3 },
            ...colunas.map((c, i) => ({
                targets: i + 1,
                orderable: !!c.ordem,
                responsivePriority: prioridadeColuna(PRIORIDADE, c, i),
                className: DIREITA.has(c.tipo) ? "text-right" : c.tipo === "data" || c.tipo === "previsao" ? "text-nowrap" : "",
            })),
            { targets: ultima, orderable: false, responsivePriority: 2, className: "text-right text-nowrap" },
        ],
        select: { style: "multi", selector: "td:first-child" },
        ajax: (data, callback) => {
            const ordem = data.order && data.order[0] ? data.order[0] : { column: 1, dir: "desc" };
            const params = {
                offset: data.start,
                limit: data.length,
                ordem: JSON.stringify([{ campo: ordenacao[ordem.column] || "codigo", ordem: ordem.dir }]),
                colunas: colunas.map((c) => c.coluna).join(","),
                ...getFiltros(),
            };
            api_get("/ordens_producao/lista", params)
                .then((response) => {
                    const lista = response && Array.isArray(response.data) ? response.data : [];
                    const total = response && response.total ? parseInt(response.total, 10) : 0;
                    callback({
                        draw: data.draw,
                        recordsTotal: total,
                        recordsFiltered: total,
                        data: lista.map((r) => [
                            r.codigo,
                            ...colunas.map((c) => (DESENHOS[c.coluna] ? DESENHOS[c.coluna](r) : formatarValor(c, r[c.dado]))),
                            colunaAcoes(r),
                        ]),
                    });
                    if (aoCarregar) aoCarregar(total);
                })
                .catch(() => {
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    toastr["error"]("Não foi possível carregar as ordens de produção. Tente novamente.");
                });
        },
    });
    return { tabela, ordenacao };
}

import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";
import { botaoMaisAcoes, escapar, dataBr } from "../../../helpers/acoes_registro.js";
import { menuAcoes } from "./acoes.js";

/*
 * Grid de Financeiro > Recebimentos > Links de pagamento, com as colunas escolhidas pelo usuário
 * (GET /grid_preferencia/links_pagamento). Situação com as cores do desktop (aguardando, pago, cancelado) e a liquidação
 * do link pago. Os registros da página ficam em `registros` (id -> linha da API), usados pelo menu "Mais ações".
 */

export const registros = new Map();
export const SITUACOES = {
    WAITING: { texto: "Aguardando", cor: "warning" },
    SUCCESS: { texto: "Pago", cor: "success" },
    CANCELED: { texto: "Cancelado", cor: "danger" },
};
const LIQUIDACOES = {
    liquidado: "success", pendente: "warning", erro: "danger", cancelado: "secondary", sem_titulo: "secondary", agrupado: "info",
};
const moeda = (v) => (Number(v) || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function seloSituacao(r) {
    const s = SITUACOES[r.status] || { texto: r.situacao || r.status, cor: "secondary" };
    return `<span class="badge badge-${s.cor}">${s.texto}</span>`;
}

export function seloLiquidacao(r) {
    if (!r.liquidacao) return "";
    return `<span class="badge badge-${LIQUIDACOES[r.liquidacao] || "secondary"} badge-pill font-weight-normal">${escapar(r.liquidacao_descricao)}</span>`;
}

/** Título ou orçamento do link, com o código. */
export function referencia(r) {
    if (r.origem === "ORCAMENTO") return `<div class="grid-titulo">${r.orcamento_os ? "OS" : "Orçamento"} ${escapar(r.orcamento_id)}</div><div class="grid-subtitulo">${r.ct_receb_id ? `Título gerado ${escapar(r.ct_receb_id)}` : "Título gerado na efetivação"}</div>`;
    if (r.agrupamento) return `<div class="grid-titulo">${escapar(r.titulo_documento || `Título ${r.ct_receb_id}`)}</div><div class="grid-subtitulo">Agrupa vários títulos</div>`;
    return `<div class="grid-titulo">${escapar(r.titulo_documento || "—")}</div><div class="grid-subtitulo">${r.ct_receb_id ? `Título ${escapar(r.ct_receb_id)}` : ""}</div>`;
}

function colunaAcoes(r) {
    return `
        <div class="btn-group">
            <button type="button" class="btn btn-sm btn-light border btn-ver-link" data-id="${r.id}">Ver</button>
            ${botaoMaisAcoes(menuAcoes(r))}
        </div>`;
}

const DESENHOS = {
    situacao: (r) => seloSituacao(r),
    liquidacao: (r) => seloLiquidacao(r) || '<span class="grid-subtitulo">—</span>',
    cliente: (r) => `<div class="grid-titulo">${escapar(r.cliente_nome || "—")}</div><div class="grid-subtitulo">${escapar(r.nome_link || "")}</div>`,
    referencia: (r) => referencia(r),
    data_hora: (r) => (r.criado_em ? `<span class="text-nowrap">${dataBr(r.criado_em)}</span>` : '<span class="grid-subtitulo">—</span>'),
};
const VALORES = {
    valor_cobrado: (r) => (r.valor_cobrado === null || r.valor_cobrado === undefined ? '<span class="grid-subtitulo">—</span>' : `<span class="grid-numero font-weight-bold">${moeda(r.valor_cobrado)}</span>`),
};
// Cliente, situação e valor são os últimos a ir para o "+"
const PRIORIDADE = { cliente: 1, status: 4, valor_cobrado: 5, criado_em: 6, liquidacao: 7, referencia: 8 };
const DIREITA = new Set(["moeda", "quantidade", "numero"]);

function desenharCelula(c, r) {
    if (VALORES[c.coluna]) return VALORES[c.coluna](r);
    if (DESENHOS[c.tipo]) return DESENHOS[c.tipo](r);
    const valor = c.dado ? r[c.dado] : r[`col_${c.coluna}`];
    if (c.tipo === "moeda" && (valor === null || valor === undefined || valor === "")) return '<span class="grid-subtitulo">—</span>';
    if (c.tipo === "numero" && !Number(valor)) return '<span class="grid-subtitulo">—</span>';
    return formatarValor(c, valor);
}

function htmlTabela(colunas) {
    return `
        <table id="datatable-links-lista" class="table grid-padrao">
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

/**
 * Cria a grid com as colunas escolhidas. aoCarregar(total, contagem) recebe a contagem por situação da API.
 * Devolve { tabela, ordenacao } — ordenacao: índice da coluna -> campo de ordenação da API.
 */
export function criarListagem({ getFiltros, aoCarregar, colunas }) {
    $("#grid-lista").html(htmlTabela(colunas));
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    const ultima = colunas.length + 1;
    // Os mais recentes primeiro, como o desktop
    const inicial = colunas.findIndex((c) => c.coluna === "criado_em") + 1 || 1;
    let ultimaContagem = null;

    const tabela = $("#datatable-links-lista").DataTable({
        responsive: true,
        autoWidth: false,
        processing: true,
        serverSide: true,
        searching: false,
        pageLength: 25,
        lengthMenu: [[10, 25, 50, 100], [10, 25, 50, 100]],
        order: [[inicial, "desc"]],
        language: IDIOMA_DATATABLE,
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: [
            { targets: 0, orderable: false, checkboxes: { selectRow: true }, responsivePriority: 3 },
            ...colunas.map((c, i) => ({
                targets: i + 1,
                orderable: !!c.ordem || !!c.sql,
                responsivePriority: prioridadeColuna(PRIORIDADE, c, i),
                className: DIREITA.has(c.tipo) ? "text-right text-nowrap" : c.tipo === "data_hora" ? "text-nowrap" : "",
            })),
            { targets: ultima, orderable: false, responsivePriority: 2, className: "text-right text-nowrap" },
        ],
        select: { style: "multi", selector: "td:first-child" },
        ajax: (data, callback) => {
            const ordem = data.order && data.order[0] ? data.order[0] : { column: inicial, dir: "desc" };
            const coluna = colunas[ordem.column - 1];
            const params = {
                offset: data.start,
                limit: data.length,
                ordem: JSON.stringify([{ campo: ordenacao[ordem.column] || (coluna && coluna.coluna) || "criado_em", ordem: ordem.dir }]),
                colunas: colunas.map((c) => c.coluna).join(","),
            };
            Object.entries(getFiltros()).forEach(([k, v]) => { if (v !== "" && v !== undefined) params[k] = v; });

            api_get("/link_pagamento/", params)
                .then((response) => {
                    if (typeof response === "string") throw new Error(response);
                    const lista = response && Array.isArray(response.data) ? response.data : [];
                    const total = response && response.total ? parseInt(response.total, 10) : 0;
                    ultimaContagem = response && response.contagem ? response.contagem : null;
                    registros.clear();
                    lista.forEach((r) => registros.set(String(r.id), r));
                    callback({
                        draw: data.draw,
                        recordsTotal: total,
                        recordsFiltered: total,
                        data: lista.map((r) => [r.id, ...colunas.map((c) => desenharCelula(c, r)), colunaAcoes(r)]),
                    });
                })
                .catch((erro) => {
                    ultimaContagem = null;
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    const status = erro && erro.message ? (erro.message.match(/HTTP error: (\d+)/) || [])[1] : "";
                    toastr["error"](status === "403"
                        ? "Você não tem permissão para consultar os links de pagamento (1027.01)."
                        : status === "422" ? "O filtro avançado tem uma condição inválida. Revise o filtro." : "Não foi possível carregar os links de pagamento. Tente novamente.");
                });
        },
    });
    if (aoCarregar) tabela.on("draw", () => aoCarregar(tabela.page.info().recordsDisplay, ultimaContagem));
    return { tabela, ordenacao };
}

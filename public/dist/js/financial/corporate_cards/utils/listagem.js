import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";
import { botaoMaisAcoes } from "../../../helpers/acoes_registro.js";
import { menuAcoes } from "./acoes.js";

/*
 * Grid de Financeiro > Cartões corporativos > Cartões, com as colunas escolhidas pelo usuário
 * (GET /grid_preferencia/cartoes_corporativos). Os registros da página ficam em `registros` (id -> linha da API),
 * usados pelo menu "Mais ações".
 */

export const registros = new Map();
export const escapar = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export const moeda = (v) => (Number(v) || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const seloSituacao = (ativo) => (ativo === "N" ? '<span class="badge badge-secondary">Inativo</span>' : '<span class="badge badge-success">Ativo</span>');
export const nomeCartao = (r) => `${r.descricao || `Cartão ${r.id}`}${r.final ? ` •••• ${r.final}` : ""}`;

/** Barra do limite: usado em relação ao limite (vermelha acima de 90%). */
export function barraLimite(limite, usado) {
    const l = Number(limite) || 0;
    const pct = l > 0 ? Math.min(100, Math.max(0, (Number(usado) / l) * 100)) : 0;
    const cor = pct >= 90 ? "bg-danger" : pct >= 70 ? "bg-warning" : "bg-success";
    return `<div class="progress" style="height:6px" title="${pct.toLocaleString("pt-BR", { maximumFractionDigits: 0 })}% do limite usado">
        <div class="progress-bar ${cor}" role="progressbar" style="width:${pct}%" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100"></div></div>`;
}

function colunaAcoes(r) {
    const base = window.base_url || "";
    return `
        <div class="btn-group">
            <a href="${base}/financial/corporate_cards/view/${r.id}" class="btn btn-sm btn-light border">Ver</a>
            ${botaoMaisAcoes(menuAcoes(r))}
        </div>`;
}

// Desenho das colunas próprias da tela (pelo tipo do catálogo); as demais usam formatarValor()
const DESENHOS = {
    cartao: (r) => `<div class="grid-titulo">${escapar(nomeCartao(r))}</div>`
        + `<div class="grid-subtitulo">${escapar([r.bandeira, `cód. ${r.id}`].filter(Boolean).join(" · "))}</div>`,
    disponivel: (r) => `<span class="grid-numero${Number(r.disponivel) < 0 ? " text-danger" : ""}">${moeda(r.disponivel)}</span>${barraLimite(r.limite, r.usado)}`,
    ciclo: (r) => `<span class="text-nowrap">Fecha dia ${escapar(r.dia_fechamento)}</span><div class="grid-subtitulo">vence dia ${escapar(r.dia_vencimento)}</div>`,
    situacao: (r) => seloSituacao(r.ativo),
};
const PRIORIDADE = { descricao: 1, disponivel: 4, situacao: 5, limite: 6, fatura_aberta: 7, codigo: 9 };
const DIREITA = new Set(["moeda", "quantidade", "numero", "disponivel"]);

function desenharCelula(c, r) {
    if (c.coluna === "codigo") return `<span class="grid-numero">${escapar(r.id)}</span>`;
    if (DESENHOS[c.tipo]) return DESENHOS[c.tipo](r);
    return formatarValor(c, r[c.dado]);
}

function htmlTabela(colunas) {
    return `
        <table id="datatable-cartoes-lista" class="table grid-padrao">
            <thead>
                <tr>
                    <th></th>
                    ${colunas.map((c) => `<th${DIREITA.has(c.tipo) && c.coluna !== "codigo" ? ' class="text-right"' : ""}>${escapar(c.rotulo)}</th>`).join("")}
                    <th></th>
                </tr>
            </thead>
            <tbody></tbody>
        </table>`;
}

/** Cria a grid com as colunas escolhidas. Devolve { tabela, ordenacao } (índice da coluna -> campo de ordenação da API). */
export function criarListagem({ getFiltros, aoCarregar, colunas }) {
    $("#grid-lista").html(htmlTabela(colunas));
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    const ultima = colunas.length + 1;
    const inicial = colunas.findIndex((c) => c.coluna === "descricao") + 1 || 1;

    const tabela = $("#datatable-cartoes-lista").DataTable({
        responsive: true,
        autoWidth: false,
        processing: true,
        serverSide: true,
        searching: false,
        pageLength: 25,
        lengthMenu: [[10, 25, 50, 100], [10, 25, 50, 100]],
        order: [[inicial, "asc"]],
        language: IDIOMA_DATATABLE,
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: [
            { targets: 0, orderable: false, checkboxes: { selectRow: true }, responsivePriority: 3 },
            ...colunas.map((c, i) => ({
                targets: i + 1,
                orderable: !!c.ordem,
                responsivePriority: prioridadeColuna(PRIORIDADE, c, i),
                className: DIREITA.has(c.tipo) && c.coluna !== "codigo" ? "text-right text-nowrap" : c.tipo === "data" ? "text-nowrap" : "",
            })),
            { targets: ultima, orderable: false, responsivePriority: 2, className: "text-right text-nowrap" },
        ],
        select: { style: "multi", selector: "td:first-child" },
        ajax: (data, callback) => {
            const ordem = data.order && data.order[0] ? data.order[0] : { column: inicial, dir: "asc" };
            const params = {
                offset: data.start,
                limit: data.length,
                ordem: JSON.stringify([{ campo: ordenacao[ordem.column] || "descricao", ordem: ordem.dir }]),
                colunas: colunas.map((c) => c.coluna).join(","),
            };
            Object.entries(getFiltros()).forEach(([k, v]) => { if (v !== "" && v !== undefined) params[k] = v; });

            api_get("/cartao_corporativo/", params)
                .then((response) => {
                    if (typeof response === "string") throw new Error(response);
                    const lista = response && Array.isArray(response.data) ? response.data : [];
                    const total = response && response.total ? parseInt(response.total, 10) : 0;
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
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    const status = erro && erro.message ? (erro.message.match(/HTTP error: (\d+)/) || [])[1] : "";
                    const mensagem = status === "403"
                        ? "Você não tem permissão para consultar os cartões corporativos (1035.01)."
                        : status === "422"
                            ? "O filtro avançado tem uma condição inválida. Revise o filtro."
                            : "Não foi possível carregar os cartões corporativos. Tente novamente.";
                    toastr["error"](mensagem);
                });
        },
    });
    if (aoCarregar) tabela.on("draw", () => aoCarregar(tabela.page.info().recordsDisplay));
    return { tabela, ordenacao };
}

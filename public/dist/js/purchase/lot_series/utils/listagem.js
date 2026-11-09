import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";
import { botaoMaisAcoes } from "../../../helpers/acoes_registro.js";
import { menuAcoes } from "./acoes.js";

/*
 * Grid de Compras > Estoque > Lotes e séries, com as colunas escolhidas pelo usuário (GET /grid_preferencia/lotes_series).
 * Os registros da página ficam em `registros` (código -> linha da API), usados pelo menu "Mais ações".
 */

export const registros = new Map();
export const escapar = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export const qtd = (v) => (Number(v) || 0).toLocaleString("pt-BR", { maximumFractionDigits: 4 });
const dataBr = (d) => (d ? String(d).slice(0, 10).split("-").reverse().join("/") : "");

export const nomeLote = (r) => [r.lote && `Lote ${r.lote}`, r.serie && `Série ${r.serie}`].filter(Boolean).join(" · ") || `Lote ${r.codigo}`;

/** Selo da validade: vencido (vermelho), vence em até 30 dias (amarelo), válido ou sem validade. */
export function seloValidade(r) {
    if (!r.validade) return '<span class="badge badge-light border">Sem validade</span>';
    const dias = r.dias_para_vencer;
    if (dias !== null && dias < 0) return `<span class="badge badge-danger">Vencido há ${-dias} ${dias === -1 ? "dia" : "dias"}</span>`;
    if (dias !== null && dias <= 30) return `<span class="badge badge-warning">Vence em ${dias} ${dias === 1 ? "dia" : "dias"}</span>`;
    return '<span class="badge badge-success">Válido</span>';
}

function colunaAcoes(r) {
    return `
        <div class="btn-group">
            <button type="button" class="btn btn-sm btn-light border btn-ver-lote" data-codigo="${escapar(r.codigo)}">Ver</button>
            ${botaoMaisAcoes(menuAcoes(r))}
        </div>`;
}

// Desenho das colunas próprias da tela (pelo tipo do catálogo); as demais usam formatarValor()
const DESENHOS = {
    produto: (r) => `<div class="grid-titulo">${escapar(r.produto_descricao)}</div><div class="grid-subtitulo">${escapar(r.produto)}${r.produto_controla === "N" ? " · não controla mais lote" : ""}</div>`,
    lote: (r) => `<div class="grid-titulo">${escapar(nomeLote(r))}</div>${r.ativo === "N" ? '<div class="grid-subtitulo">Inativo</div>' : ""}`,
    validade: (r) => `<div class="grid-numero">${r.validade ? dataBr(r.validade) : "—"}</div><div>${seloValidade(r)}</div>`,
    setores: (r) => (r.setores && r.setores.length
        ? r.setores.map((s) => `<div class="grid-subtitulo text-nowrap">${escapar(s.nome)}: <b>${qtd(s.saldo)}</b></div>`).join("")
        : '<span class="grid-subtitulo">—</span>'),
    divergencia: (r) => (r.divergencia === "S"
        ? '<span class="badge badge-danger" title="Em algum setor o saldo do produto é diferente da soma dos lotes">Produto × lotes</span>'
        : '<span class="grid-subtitulo">—</span>'),
};
const PRIORIDADE = { produto: 1, lote: 2, validade: 4, saldo: 5, setores: 6, divergencia: 7, fornecedor: 8 };
const DIREITA = new Set(["moeda", "quantidade", "numero"]);

function desenharCelula(c, r, setor) {
    if (c.coluna === "saldo") {
        const valor = setor ? r.saldo_setor : r.saldo;
        return `<span class="grid-numero">${qtd(valor)}</span>${setor && r.saldo !== r.saldo_setor ? `<div class="grid-subtitulo">total ${qtd(r.saldo)}</div>` : ""}`;
    }
    if (DESENHOS[c.tipo]) return DESENHOS[c.tipo](r);
    const valor = r[c.dado];
    if (c.tipo === "data" && (!valor || String(valor).startsWith("0000"))) return '<span class="grid-subtitulo">—</span>';
    return formatarValor(c, valor);
}

function htmlTabela(colunas) {
    return `
        <table id="datatable-lotes-lista" class="table grid-padrao">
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

/**
 * Cria a grid com as colunas escolhidas. Devolve { tabela, ordenacao } — ordenacao: índice da coluna -> campo da API.
 * Ordem inicial pela validade (FEFO: vence primeiro em cima, sem validade no fim).
 */
export function criarListagem({ getFiltros, aoCarregar, colunas }) {
    $("#grid-lista").html(htmlTabela(colunas));
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    const ultima = colunas.length + 1;
    const inicial = colunas.findIndex((c) => c.coluna === "validade") + 1 || 1;

    const tabela = $("#datatable-lotes-lista").DataTable({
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
                className: DIREITA.has(c.tipo) && c.coluna !== "codigo" ? "text-right text-nowrap" : c.tipo === "data" || c.tipo === "validade" ? "text-nowrap" : "",
            })),
            { targets: ultima, orderable: false, responsivePriority: 2, className: "text-right text-nowrap" },
        ],
        select: { style: "multi", selector: "td:first-child" },
        ajax: (data, callback) => {
            const ordem = data.order && data.order[0] ? data.order[0] : { column: inicial, dir: "asc" };
            const filtros = getFiltros();
            const params = {
                offset: data.start,
                limit: data.length,
                ordem: JSON.stringify([{ campo: ordenacao[ordem.column] || "validade", ordem: ordem.dir }]),
                colunas: colunas.map((c) => c.coluna).join(","),
            };
            Object.entries(filtros).forEach(([k, v]) => { if (v !== "" && v !== undefined) params[k] = v; });

            api_get("/lotes_series/", params)
                .then((response) => {
                    if (typeof response === "string") throw new Error(response);
                    const lista = response && Array.isArray(response.data) ? response.data : [];
                    const total = response && response.total ? parseInt(response.total, 10) : 0;
                    registros.clear();
                    lista.forEach((r) => registros.set(String(r.codigo), r));
                    callback({
                        draw: data.draw,
                        recordsTotal: total,
                        recordsFiltered: total,
                        data: lista.map((r) => [r.codigo, ...colunas.map((c) => desenharCelula(c, r, filtros.setor)), colunaAcoes(r)]),
                    });
                })
                .catch((erro) => {
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    const status = erro && erro.message ? (erro.message.match(/HTTP error: (\d+)/) || [])[1] : "";
                    toastr["error"](status === "403"
                        ? "Você não tem permissão para consultar os lotes e séries (051.03)."
                        : status === "422" ? "O filtro avançado tem uma condição inválida. Revise o filtro." : "Não foi possível carregar os lotes e séries. Tente novamente.");
                });
        },
    });
    if (aoCarregar) tabela.on("draw", () => aoCarregar(tabela.page.info().recordsDisplay));
    return { tabela, ordenacao };
}

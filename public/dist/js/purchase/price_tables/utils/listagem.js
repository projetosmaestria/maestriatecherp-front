import { botaoMaisAcoes } from "../../../helpers/acoes_registro.js";
import { itensMenu } from "./acoes.js";
import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";

function escapar(texto) {
    return String(texto ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

const vazio = '<span class="grid-subtitulo">—</span>';
const numero = (v, casas = 3) => (Number(v) || 0).toLocaleString("pt-BR", { maximumFractionDigits: casas });

/** Selos da tabela: Padrão, Consulta 1, Consulta 2 e Inativa. */
export function selos(t) {
    return [
        t.padrao === "S" ? '<span class="badge badge-primary">Padrão</span>' : "",
        t.consulta1 === "S" ? '<span class="badge badge-info">Consulta 1</span>' : "",
        t.consulta2 === "S" ? '<span class="badge badge-light border">Consulta 2</span>' : "",
        t.ativo === "N" ? '<span class="badge badge-secondary">Inativa</span>' : "",
    ].filter(Boolean).join(" ");
}

/** Reajuste sobre a base: "+5%" ou "+ R$ 1,50". */
export function textoReajuste(t) {
    const v = Number(t.reajuste) || 0;
    const sinal = v > 0 ? "+" : "";
    return t.tipo_reajuste === "VALOR"
        ? `${sinal}${v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}`
        : `${sinal}${numero(v)}%`;
}

function colunaAcoes(t) {
    const base = window.base_url || "";
    // Sem a permissão Alterar (024.03) o clique mostra o aviso em vez de abrir a edição
    const editar = `<a ${linkPermitido(`${base}/purchase/price_tables/edit/${t.codigo}`, "alterar")} class="btn btn-sm btn-light border" title="Editar"><i class="fas fa-pen"></i></a>`;
    return `
        <div class="btn-group">
            <a href="${base}/purchase/price_tables/view/${t.codigo}" class="btn btn-sm btn-light border">Ver</a>
            ${editar}
            ${botaoMaisAcoes(itensMenu(t))}
        </div>`;
}

// Desenho das colunas próprias da tela (pelo tipo do catálogo); as demais usam formatarValor()
const DESENHOS = {
    tabela: (t) => `<div class="grid-titulo">${escapar(t.descricao)} ${selos(t)}</div><div class="grid-subtitulo">Cód. ${escapar(t.codigo)}${t.codigo_externo ? ` · Externo ${escapar(t.codigo_externo)}` : ""}</div>`,
    base: (t) => (Number(t.tabela_base_id)
        ? `<div>${escapar(t.tabela_base)}</div><div class="grid-subtitulo">Reajuste ${escapar(textoReajuste(t))}</div>`
        : vazio),
};
// Prioridade no celular (menor aparece primeiro)
const PRIORIDADE = { descricao: 1, produtos: 4, tabela_base: 5, clientes: 6 };
const DIREITA = new Set(["moeda", "quantidade"]);

function desenharCelula(c, t) {
    if (DESENHOS[c.tipo]) return DESENHOS[c.tipo](t);
    return formatarValor(c, t[c.dado]);
}

function htmlTabela(colunas) {
    return `
        <table id="datatable-tabelas-lista" class="table grid-padrao">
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
 * Cria a grid com as colunas escolhidas (metadados de GET /grid_preferencia/tabelas_preco, na ordem).
 * Devolve { tabela, ordenacao } — ordenacao: índice da coluna -> campo de ordenação da API.
 */
function criarListagem({ getFiltros, aoCarregar, colunas }) {
    $("#datatable-list-price-tables").html(htmlTabela(colunas));
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    const ultima = colunas.length + 1;

    const tabela = $("#datatable-tabelas-lista").DataTable({
        responsive: true,
        autoWidth: false,
        processing: true,
        serverSide: true,
        searching: false,
        pageLength: 25,
        lengthMenu: [[10, 25, 50, 100], [10, 25, 50, 100]],
        order: [[1, "asc"]],
        language: IDIOMA_DATATABLE,
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: [
            { targets: 0, orderable: false, checkboxes: { selectRow: true }, responsivePriority: 3 },
            ...colunas.map((c, i) => ({
                targets: i + 1,
                orderable: !!c.ordem,
                responsivePriority: prioridadeColuna(PRIORIDADE, c, i),
                className: DIREITA.has(c.tipo) ? "text-right" : c.tipo === "data" ? "text-nowrap" : "",
            })),
            { targets: ultima, orderable: false, responsivePriority: 2, className: "text-right text-nowrap" },
        ],
        select: { style: "multi", selector: "td:first-child" },
        ajax: (data, callback) => {
            const ordem = data.order && data.order[0] ? data.order[0] : { column: 1, dir: "asc" };
            const params = {
                offset: data.start,
                limit: data.length,
                ordem: JSON.stringify([{ campo: ordenacao[ordem.column] || "descricao", ordem: ordem.dir }]),
                colunas: colunas.map((c) => c.coluna).join(","),
                ...getFiltros(),
            };

            api_get("/tabela_preco_cadastro/", params)
                .then((response) => {
                    const lista = response && Array.isArray(response.data) ? response.data : [];
                    const total = response && response.total ? parseInt(response.total, 10) : 0;
                    callback({
                        draw: data.draw,
                        recordsTotal: total,
                        recordsFiltered: total,
                        data: lista.map((t) => [t.codigo, ...colunas.map((c) => desenharCelula(c, t)), colunaAcoes(t)]),
                    });
                    if (aoCarregar) aoCarregar(total);
                })
                .catch(() => {
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    toastr["error"]("Não foi possível carregar as tabelas de preços. Tente novamente.");
                });
        },
    });
    return { tabela, ordenacao };
}

export { criarListagem };

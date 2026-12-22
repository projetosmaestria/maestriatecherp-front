import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";
import { botaoMaisAcoes, dataBr, escapar } from "../../../helpers/acoes_registro.js";
import { documento } from "../../../helpers/buscas/cliente.js";
import { itensMenu } from "./acoes.js";

/*
 * Grid da listagem de locações do Shopping, com as colunas escolhidas pelo usuário (catálogo de
 * GET /grid_preferencia/locacoes_shopping). Clique na linha abre a prévia (index.js); duplo clique ou Enter abre a
 * locação.
 */

export const SITUACOES = {
    S: '<span class="badge badge-success">Ativa</span>',
    N: '<span class="badge badge-secondary">Inativa</span>',
};

const textoValido = (t) => (/[\p{L}\p{N}]/u.test(String(t ?? "")) ? String(t).trim() : "");
export const nomeLocatario = (r) => textoValido(r.locatario_nome) || textoValido(r.locatario_fantasia) || `Cliente ${r.locatario}`;

function colunaAcoes(r) {
    const base = window.base_url || "";
    return `
        <div class="btn-group">
            <a href="${base}/realty/shopping_leases/view/${encodeURIComponent(r.codigo)}" class="btn btn-sm btn-light border">Ver</a>
            ${botaoMaisAcoes(itensMenu(r))}
            <a ${linkPermitido(`${base}/realty/shopping_leases/edit/${encodeURIComponent(r.codigo)}`, "alterar")} class="btn btn-sm btn-light border" title="Editar"><i class="fas fa-pen"></i></a>
        </div>`;
}

function locatario(r) {
    const fantasia = textoValido(r.locatario_fantasia);
    const partes = [documento(r.locatario_documento), fantasia && fantasia !== nomeLocatario(r) ? fantasia : ""].filter(Boolean);
    return `<div class="grid-titulo">${escapar(nomeLocatario(r))}${r.locatario_ativo === "N" ? ' <span class="badge badge-light border">Cliente inativo</span>' : ""}</div>
        <div class="grid-subtitulo">${escapar(partes.join(" · ") || `Cód. ${r.locatario}`)}</div>`;
}

// Desenho das colunas próprias da tela (pelo tipo do catálogo); as demais usam formatarValor()
const DESENHOS = {
    codigo: (r) => `<span class="grid-numero">${escapar(r.numero)}</span>`,
    locatario,
    boxes: (r) => (r.boxes_nomes ? escapar(r.boxes_nomes) : '<span class="grid-subtitulo">Sem box</span>'),
    empresa: (r) => `<div>${escapar(r.empresa_nome || `Empresa ${r.filial}`)}</div><div class="grid-subtitulo">Empresa ${escapar(r.filial)}</div>`,
    termino: (r) => (r.termino
        ? `<span class="grid-numero">${dataBr(r.termino)}</span>${r.vencida === "S" ? ' <span class="badge badge-warning" title="O término já passou e a locação continua ativa">Vencido</span>' : ""}`
        : '<span class="grid-subtitulo">Não informado</span>'),
    situacao: (r) => SITUACOES[r.ativo] || escapar(r.ativo),
};
// Colunas principais (1 a 3) são as últimas a ir para o "+"
const PRIORIDADE = { locatario: 1, boxes: 2, situacao: 3 };
const DIREITA = new Set(["moeda", "quantidade", "numero", "codigo"]);

function desenharCelula(c, r) {
    if (DESENHOS[c.tipo]) return DESENHOS[c.tipo](r, c);
    return formatarValor(c, r[c.dado]);
}

function htmlTabela(colunas) {
    return `
        <table id="datatable-locacoes-lista" class="table grid-padrao">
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
 * Cria a grid com as colunas escolhidas. Devolve { tabela, ordenacao } — ordenacao: índice da coluna -> campo da API.
 * aoCarregar({ total }) recebe a quantidade; aoLinha(registro), cada locação carregada.
 */
export function criarListagem({ getFiltros, aoCarregar, colunas, aoLinha }) {
    $("#datatable-list-locacoes").html(htmlTabela(colunas));
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    const ultima = colunas.length + 1;
    const colunaInicial = Math.max(colunas.findIndex((c) => c.coluna === "codigo"), 0) + 1;

    const tabela = $("#datatable-locacoes-lista").DataTable({
        responsive: true,
        autoWidth: false,
        processing: true,
        serverSide: true,
        searching: false,
        pageLength: 25,
        lengthMenu: [[10, 25, 50, 100], [10, 25, 50, 100]],
        // Locação mais nova primeiro
        order: [[colunaInicial, "desc"]],
        language: IDIOMA_DATATABLE,
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: [
            { targets: 0, orderable: false, checkboxes: { selectRow: true }, responsivePriority: 3 },
            ...colunas.map((c, i) => ({
                targets: i + 1,
                orderable: !!c.ordem || !!c.sql,
                responsivePriority: prioridadeColuna(PRIORIDADE, c, i),
                className: DIREITA.has(c.tipo) ? "text-right text-nowrap" : ["data", "sn", "termino", "situacao"].includes(c.tipo) ? "text-nowrap" : "",
            })),
            { targets: ultima, orderable: false, responsivePriority: 2, className: "text-right text-nowrap" },
        ],
        select: { style: "multi", selector: "td:first-child" },
        ajax: (data, callback) => {
            const ordem = data.order && data.order[0] ? data.order[0] : { column: colunaInicial, dir: "desc" };
            const coluna = colunas[ordem.column - 1];
            const params = {
                offset: data.start,
                limit: data.length,
                ordem: JSON.stringify([{ campo: ordenacao[ordem.column] || (coluna && coluna.coluna) || "codigo", ordem: ordem.dir }]),
                colunas: colunas.map((c) => c.coluna).join(","),
                ...getFiltros(),
            };

            api_get("/shp_locacao/", params)
                .then((response) => {
                    const lista = response && Array.isArray(response.data) ? response.data : [];
                    const total = response && response.total ? parseInt(response.total, 10) : 0;
                    if (aoLinha) lista.forEach(aoLinha);
                    callback({
                        draw: data.draw,
                        recordsTotal: total,
                        recordsFiltered: total,
                        data: lista.map((r) => [r.codigo, ...colunas.map((c) => desenharCelula(c, r)), colunaAcoes(r)]),
                    });
                    if (aoCarregar) aoCarregar({ total });
                })
                .catch(() => {
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    toastr["error"]("Não foi possível carregar as locações. Tente novamente.");
                });
        },
    });
    return { tabela, ordenacao };
}

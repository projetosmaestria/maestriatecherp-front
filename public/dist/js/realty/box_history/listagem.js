import { api_get } from "../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../helpers/datatable_idioma.js";
import { linkPermitido } from "../../helpers/permissao.js";
import { formatarValor, prioridadeColuna } from "../../helpers/colunas_grid.js";
import { dataBr, escapar } from "../../helpers/acoes_registro.js";

/*
 * Grid do histórico de boxes, com as colunas escolhidas pelo usuário (catálogo de GET /grid_preferencia/historico_boxes).
 * Só consulta: o registro inteiro já está na linha.
 */

export const TIPOS = {
    C: ["Cadastro", "badge-light border"],
    L: ["Locação", "badge-info"],
    E: ["Extra", "badge-warning"],
    F: ["Faturamento", "badge-success"],
    B: ["Boleto", "badge-primary"],
    O: ["Outro", "badge-secondary"],
};

// Desenho das colunas próprias da tela (pelo tipo do catálogo); as demais usam formatarValor()
const DESENHOS = {
    data_hora: (r) => `<div class="grid-numero">${dataBr(r.data)}</div><div class="grid-subtitulo">${escapar(r.hora || "")}</div>`,
    box: (r) => (Number(r.box) && r.box_excluido !== "S"
        ? `<a ${linkPermitido(`${window.base_url || ""}/realty/properties/view/${encodeURIComponent(r.box)}`, "box")} class="grid-titulo">${escapar(r.box_nome)}</a>`
        : `<span class="grid-subtitulo">${escapar(r.box_nome || "Box não identificado")}</span>`),
    tipo_registro: (r) => { const [nome, classe] = TIPOS[r.tipo] || TIPOS.O; return `<span class="badge ${classe}">${nome}</span>`; },
    mensagem: (r) => `<div style="white-space:pre-line;min-width:14rem">${escapar(r.historico)}</div>`,
    locatarios: (r) => ((r.locatarios || []).length
        ? r.locatarios.map((l) => `<div>${escapar(l.locatario_nome)}</div>${l.empresa_nome ? `<div class="grid-subtitulo">${escapar(l.empresa_nome)}</div>` : ""}`).join("")
        : '<span class="grid-subtitulo">Sem locação ativa</span>'),
    usuario: (r) => escapar(r.usuario_nome || (r.usuario ? `Usuário ${r.usuario}` : "—")),
    empresa: (r) => (Number(r.filial) ? `<div>${escapar(r.empresa_nome || `Empresa ${r.filial}`)}</div><div class="grid-subtitulo">Empresa ${escapar(r.filial)}</div>` : '<span class="grid-subtitulo">—</span>'),
};
// Colunas principais (1 a 3) são as últimas a ir para o "+"
const PRIORIDADE = { historico: 1, box: 2, data: 3 };
const DIREITA = new Set(["moeda", "quantidade", "numero"]);

function desenharCelula(c, r) {
    if (DESENHOS[c.tipo]) return DESENHOS[c.tipo](r, c);
    return formatarValor(c, r[c.dado]);
}

function htmlTabela(colunas) {
    return `
        <table id="datatable-historico-lista" class="table grid-padrao">
            <thead>
                <tr>
                    <th></th>
                    ${colunas.map((c) => `<th${DIREITA.has(c.tipo) ? ' class="text-right"' : ""}>${escapar(c.rotulo)}</th>`).join("")}
                </tr>
            </thead>
            <tbody></tbody>
        </table>`;
}

/**
 * Cria a grid com as colunas escolhidas. Devolve { tabela, ordenacao } — ordenacao: índice da coluna -> campo da API.
 * aoCarregar({ total }) recebe a quantidade de registros.
 */
export function criarListagem({ getFiltros, aoCarregar, colunas }) {
    $("#datatable-list-historico").html(htmlTabela(colunas));
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    const colunaInicial = Math.max(colunas.findIndex((c) => c.coluna === "data"), 0) + 1;

    const tabela = $("#datatable-historico-lista").DataTable({
        responsive: true,
        autoWidth: false,
        processing: true,
        serverSide: true,
        searching: false,
        pageLength: 25,
        lengthMenu: [[10, 25, 50, 100], [10, 25, 50, 100]],
        // Mais recente primeiro
        order: [[colunaInicial, "desc"]],
        language: IDIOMA_DATATABLE,
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: [
            { targets: 0, orderable: false, checkboxes: { selectRow: true }, responsivePriority: 3 },
            ...colunas.map((c, i) => ({
                targets: i + 1,
                orderable: !!c.ordem || !!c.sql,
                responsivePriority: prioridadeColuna(PRIORIDADE, c, i),
                className: DIREITA.has(c.tipo) ? "text-right text-nowrap" : ["data", "data_hora", "sn", "tipo_registro"].includes(c.tipo) ? "text-nowrap" : "",
            })),
        ],
        select: { style: "multi", selector: "td:first-child" },
        ajax: (data, callback) => {
            const ordem = data.order && data.order[0] ? data.order[0] : { column: colunaInicial, dir: "desc" };
            const coluna = colunas[ordem.column - 1];
            const params = {
                offset: data.start,
                limit: data.length,
                ordem: JSON.stringify([{ campo: ordenacao[ordem.column] || (coluna && coluna.coluna) || "data", ordem: ordem.dir }]),
                colunas: colunas.map((c) => c.coluna).join(","),
                ...getFiltros(),
            };

            api_get("/box_historico/", params)
                .then((response) => {
                    const lista = response && Array.isArray(response.data) ? response.data : [];
                    const total = response && response.total ? parseInt(response.total, 10) : 0;
                    callback({
                        draw: data.draw,
                        recordsTotal: total,
                        recordsFiltered: total,
                        data: lista.map((r) => [r.codigo, ...colunas.map((c) => desenharCelula(c, r))]),
                    });
                    if (aoCarregar) aoCarregar({ total });
                })
                .catch(() => {
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    toastr["error"]("Não foi possível carregar o histórico de boxes. Tente novamente.");
                });
        },
    });
    return { tabela, ordenacao };
}

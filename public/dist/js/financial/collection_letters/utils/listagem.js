import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";
import { itensMenu, botaoMaisAcoes } from "../../../helpers/acoes_registro.js";

export function escapar(texto) {
    return String(texto ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

// Cor e ícone de cada formato
export const FORMATOS = {
    EMAIL_HTML: { cor: "badge-info", icone: "fas fa-envelope" },
    WHATSAPP_TEXT: { cor: "badge-success", icone: "fab fa-whatsapp" },
    WHATSAPP_OFICIAL: { cor: "badge-primary", icone: "fas fa-certificate" },
    WHATSAPP_MODELO_MENSAGEM: { cor: "badge-secondary", icone: "fas fa-comment-dots" },
};

export function seloFormato(m) {
    const f = FORMATOS[m.formato] || { cor: "badge-light border", icone: "fas fa-question" };
    return `<span class="badge ${f.cor}"><i class="${f.icone} mr-1"></i>${escapar(m.formato_nome)}</span>`;
}

/* "Mais ações" da linha: o desktop não tem menu de contexto nesta consulta; ficam os atalhos úteis da web. */
export function menuAcoes(m) {
    return itensMenu([
        ["Modelo", [["novo", "fa-copy", "Duplicar modelo"]]],
        ["Consultas", [["envios", "fab fa-whatsapp", "Envios no MaestriaTech Chat com este modelo"]]],
    ], { atributo: "acao-modelo", codigo: m.codigo });
}

function quantidade(qtd, vazio = "Nenhuma") {
    const n = Number(qtd) || 0;
    return n ? `<span class="grid-numero">${n.toLocaleString("pt-BR")}</span>` : `<span class="grid-subtitulo">${vazio}</span>`;
}

function colunaAcoes(m) {
    const base = window.base_url || "";
    const editar = `<a ${linkPermitido(`${base}/financial/collection_letters/edit/${m.codigo}`, "alterar")} class="btn btn-sm btn-light border" title="Editar"><i class="fas fa-pen"></i></a>`;
    return `
        <div class="btn-group">
            <a href="${base}/financial/collection_letters/view/${m.codigo}" class="btn btn-sm btn-light border">Ver</a>
            ${editar}
            ${botaoMaisAcoes(menuAcoes(m))}
        </div>`;
}

// Desenho das colunas próprias da tela (tipos do catálogo de GET /grid_preferencia/modelos_carta_cobranca)
const DESENHOS = {
    codigo: (m) => `<span class="grid-numero">${escapar(m.codigo)}</span>`,
    modelo_carta: (m) => `<div class="grid-titulo">${escapar(m.descricao)}${m.preenchido ? "" : ' <span class="badge badge-warning">Vazio</span>'}${m.ativo === false ? ' <span class="badge badge-secondary">Inativo</span>' : ""}</div>`
        + `<div class="grid-subtitulo">${escapar(m.resumo || "")}</div>`,
    formato_carta: (m) => seloFormato(m),
    empresa: (m) => `<span class="grid-numero">${escapar(m.filial)}</span> ${escapar(m.empresa_nome)}`,
    contagem: (m, c) => quantidade(m[c.dado], c.coluna === "envios" ? "Nenhum" : "Nenhuma"),
    situacao_modelo: (m) => (m.ativo === false ? '<span class="badge badge-secondary">Inativo</span>' : '<span class="badge badge-success">Ativo</span>'),
};
const PRIORIDADE = { descricao: 1, formato: 2, empresa: 3 };
const DIREITA = new Set(["moeda", "quantidade", "contagem"]);

function desenharCelula(c, m) {
    if (DESENHOS[c.tipo]) return DESENHOS[c.tipo](m, c);
    if (c.coluna === "modelo" && !m.modelo_aprovado) return '<span class="grid-subtitulo">—</span>';
    return formatarValor(c, m[c.dado]);
}

function htmlTabela(colunas) {
    return `
        <table id="datatable-modelos-carta" class="table grid-padrao">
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
 * Grid com as colunas escolhidas (GET /grid_preferencia/modelos_carta_cobranca, na ordem).
 * Devolve { tabela, ordenacao } — ordenacao: índice da coluna -> campo de ordenação da API.
 */
export function criarListagem({ getFiltros, aoCarregar, colunas }) {
    $("#datatable-list-collection-letters").html(htmlTabela(colunas));
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    const ultima = colunas.length + 1;
    const colunaInicial = Math.max(colunas.findIndex((c) => c.coluna === "descricao"), 0) + 1;
    const registros = new Map();

    const tabela = $("#datatable-modelos-carta").DataTable({
        responsive: true,
        autoWidth: false,
        processing: true,
        serverSide: true,
        searching: false,
        pageLength: 25,
        lengthMenu: [[10, 25, 50, 100], [10, 25, 50, 100]],
        order: [[colunaInicial, "asc"]],
        language: IDIOMA_DATATABLE,
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: [
            { targets: 0, orderable: false, checkboxes: { selectRow: true }, responsivePriority: 3 },
            ...colunas.map((c, i) => ({
                targets: i + 1,
                orderable: !!c.ordem,
                responsivePriority: prioridadeColuna(PRIORIDADE, c, i),
                className: DIREITA.has(c.tipo) ? "text-right text-nowrap" : ["codigo", "formato_carta", "situacao_modelo"].includes(c.tipo) ? "text-nowrap" : "",
            })),
            { targets: ultima, orderable: false, responsivePriority: 2, className: "text-right text-nowrap" },
        ],
        select: { style: "multi", selector: "td:first-child" },
        ajax: (data, callback) => {
            const ordem = data.order && data.order[0] ? data.order[0] : { column: colunaInicial, dir: "asc" };
            const params = {
                offset: data.start,
                limit: data.length,
                ordem: JSON.stringify([{ campo: ordenacao[ordem.column] || "descricao", ordem: ordem.dir }]),
                colunas: colunas.map((c) => c.coluna).join(","),
                ...getFiltros(),
            };
            api_get("/modelo_carta/", params)
                .then((response) => {
                    const lista = response && Array.isArray(response.data) ? response.data : [];
                    const total = response && response.total ? parseInt(response.total, 10) : 0;
                    registros.clear();
                    lista.forEach((m) => registros.set(String(m.codigo), m));
                    callback({
                        draw: data.draw,
                        recordsTotal: total,
                        recordsFiltered: total,
                        data: lista.map((m) => [m.codigo, ...colunas.map((c) => desenharCelula(c, m)), colunaAcoes(m)]),
                    });
                    if (aoCarregar) aoCarregar(total);
                })
                .catch(() => {
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    toastr["error"]("Não foi possível carregar os modelos. Tente novamente.");
                });
        },
    });
    return { tabela, ordenacao, registro: (codigo) => registros.get(String(codigo)) };
}

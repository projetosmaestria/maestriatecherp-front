import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";
import { itensMenu, botaoMaisAcoes } from "../../../helpers/acoes_registro.js";

/*
 * Grid de Parâmetros > Modelos de documentos (colunas do usuário: GET /grid_preferencia/modelos_documentos).
 */

export function escapar(texto) {
    return String(texto ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

export const TIPOS = {
    orcamento_venda: { cor: "badge-info", icone: "fas fa-file-invoice-dollar" },
    pedido_venda: { cor: "badge-primary", icone: "fas fa-shopping-cart" },
    contrato_venda: { cor: "badge-secondary", icone: "fas fa-file-contract" },
    ordem_servico: { cor: "badge-warning", icone: "fas fa-tools" },
    devolucao_venda: { cor: "badge-danger", icone: "fas fa-undo" },
    ordem_producao: { cor: "badge-info", icone: "fas fa-industry" },
    termo_livro_fiscal: { cor: "badge-dark", icone: "fas fa-book" },
    recibo_recebimento: { cor: "badge-success", icone: "fas fa-receipt" },
};

export const seloTipo = (m) => {
    const t = TIPOS[m.tipo] || { cor: "badge-light border", icone: "fas fa-file" };
    return `<span class="badge ${t.cor}"><i class="${t.icone} mr-1"></i>${escapar(m.tipo_nome)}</span>`;
};

const dataHora = (d) => (d ? `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)} ${d.slice(11, 16)}` : "");

/* "Mais ações" da linha: o desktop não tem menu de contexto no configurador de impressão; ficam os atalhos da web. */
export function menuAcoes(m) {
    return itensMenu([
        ["Modelo", [
            ["duplicar", "fa-copy", "Duplicar"],
            ["padrao", "fa-star", m.padrao ? "Já é o padrão" : "Definir como padrão"],
        ]],
        ["Documento", [
            ["previa", "fa-file-pdf", "Prévia em PDF (dados fictícios)"],
            ["arquivo", "fa-file-download", "Exportar arquivo do modelo (.json)"],
        ]],
    ], { atributo: "acao-modelo", codigo: m.codigo });
}

function colunaAcoes(m) {
    const b = window.base_url || "";
    return `<div class="btn-group">
        <a href="${b}/param/document_models/view/${m.codigo}" class="btn btn-sm btn-light border">Ver</a>
        <a ${linkPermitido(`${b}/param/document_models/edit/${m.codigo}`, "alterar")} class="btn btn-sm btn-light border" title="Editar"><i class="fas fa-pen"></i></a>
        ${botaoMaisAcoes(menuAcoes(m))}
    </div>`;
}

const DESENHOS = {
    codigo: (m) => `<span class="grid-numero">${escapar(m.codigo)}</span>`,
    modelo_documento: (m) => `<div class="grid-titulo">${escapar(m.descricao)}${m.ativo ? "" : ' <span class="badge badge-secondary">Inativo</span>'}</div>`
        + `<div class="grid-subtitulo">${escapar(m.origem_nome)} · versão ${escapar(m.versao)} · ${escapar(m.liberacao_texto)}</div>`,
    tipo_documento: (m) => seloTipo(m),
    empresa: (m) => (m.filial ? `<span class="grid-numero">${escapar(m.filial)}</span> ${escapar(m.empresa_nome)}` : '<span class="grid-subtitulo">Todas as empresas</span>'),
    padrao: (m) => (m.padrao ? '<span class="badge badge-warning"><i class="fas fa-star mr-1"></i>Padrão</span>' : '<span class="grid-subtitulo">—</span>'),
    situacao_modelo: (m) => (m.ativo ? '<span class="badge badge-success">Ativo</span>' : '<span class="badge badge-secondary">Inativo</span>'),
    atualizacao: (m) => `<div>${escapar(dataHora(m.atualizado_em))}</div><div class="grid-subtitulo">${escapar(m.atualizado_por || "")}</div>`,
};
const PRIORIDADE = { descricao: 1, tipo: 2, padrao: 3 };
const DIREITA = new Set(["numero", "moeda", "quantidade"]);

function desenharCelula(c, m) {
    if (DESENHOS[c.tipo]) return DESENHOS[c.tipo](m, c);
    return formatarValor(c, m[c.dado]);
}

export function criarListagem({ getFiltros, aoCarregar, colunas }) {
    $("#datatable-list-document-models").html(`
        <table id="datatable-modelos-documentos" class="table grid-padrao">
            <thead><tr><th></th>${colunas.map((c) => `<th${DIREITA.has(c.tipo) ? ' class="text-right"' : ""}>${escapar(c.rotulo)}</th>`).join("")}<th></th></tr></thead>
            <tbody></tbody>
        </table>`);
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    const colunaInicial = Math.max(colunas.findIndex((c) => c.coluna === "descricao"), 0) + 1;
    const registros = new Map();
    const tabela = $("#datatable-modelos-documentos").DataTable({
        responsive: true, autoWidth: false, processing: true, serverSide: true, searching: false, pageLength: 25,
        lengthMenu: [[10, 25, 50, 100], [10, 25, 50, 100]],
        order: [[colunaInicial, "asc"]],
        language: IDIOMA_DATATABLE,
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: [
            { targets: 0, orderable: false, checkboxes: { selectRow: true }, responsivePriority: 3 },
            ...colunas.map((c, i) => ({
                targets: i + 1, orderable: !!c.ordem, responsivePriority: prioridadeColuna(PRIORIDADE, c, i),
                className: DIREITA.has(c.tipo) ? "text-right text-nowrap" : ["codigo", "tipo_documento", "padrao", "situacao_modelo"].includes(c.tipo) ? "text-nowrap" : "",
            })),
            { targets: colunas.length + 1, orderable: false, responsivePriority: 2, className: "text-right text-nowrap" },
        ],
        select: { style: "multi", selector: "td:first-child" },
        ajax: (data, callback) => {
            const ordem = data.order && data.order[0] ? data.order[0] : { column: colunaInicial, dir: "asc" };
            api_get("/documento_modelo/", {
                offset: data.start, limit: data.length, colunas: colunas.map((c) => c.coluna).join(","),
                ordem: JSON.stringify([{ campo: ordenacao[ordem.column] || "descricao", ordem: ordem.dir }]), ...getFiltros(),
            }).then((r) => {
                const lista = r && Array.isArray(r.data) ? r.data : [];
                const total = r && r.total ? parseInt(r.total, 10) : 0;
                registros.clear();
                lista.forEach((m) => registros.set(String(m.codigo), m));
                callback({ draw: data.draw, recordsTotal: total, recordsFiltered: total, data: lista.map((m) => [m.codigo, ...colunas.map((c) => desenharCelula(c, m)), colunaAcoes(m)]) });
                if (aoCarregar) aoCarregar(total);
            }).catch(() => {
                callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                toastr["error"]("Não foi possível carregar os modelos. Tente novamente.");
            });
        },
    });
    return { tabela, ordenacao, registro: (codigo) => registros.get(String(codigo)) };
}

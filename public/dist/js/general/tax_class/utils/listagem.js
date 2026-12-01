import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";
import { botaoMaisAcoes } from "../../../helpers/acoes_registro.js";
import { itensMenu } from "./acoes.js";

/*
 * Grid da listagem de Classificações fiscais (API /class_fiscal), com as colunas escolhidas pelo usuário (catálogo
 * em GET /grid_preferencia/classificacoes_fiscais). A busca de outras telas (utils/datatable.js) não muda.
 */

function escapar(texto) {
    return String(texto ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

const dataBr = (d) => (/^\d{4}-\d{2}-\d{2}/.test(String(d || "")) ? String(d).slice(0, 10).split("-").reverse().join("/") : "");

/*
 * A descrição oficial vem do capítulo ao item: os níveis são separados por ".; " (o capítulo e a posição têm
 * ponto e vírgula no próprio texto) e os subitens finais por "; " com traços ("- Outros; Tintas").
 */
// A descrição oficial traz marcação HTML (ex.: <i>Portland</i>): na grid fica só o texto
const semTags = (t) => String(t || "").replace(/<[^>]*>/g, "");

function ultimoTrecho(descricao) {
    const texto = semTags(descricao);
    const resto = texto.split(".; ").pop();
    const partes = resto.split(/;\s*/).map((t) => t.replace(/^[-\s]+/, "").replace(/:$/, "").trim()).filter(Boolean);
    return partes.length ? partes[partes.length - 1] : texto;
}

function capitulo(descricao) {
    const texto = semTags(descricao);
    return texto.includes(".; ") ? texto.split(".; ")[0] : "";
}

function vigencia(c) {
    const inicio = dataBr(c.data_inicio);
    const fim = dataBr(c.data_fim);
    if (inicio && fim) return `${inicio} a ${fim}`;
    if (inicio) return `desde ${inicio}`;
    if (fim) return `até ${fim}`;
    return '<span class="grid-subtitulo">—</span>';
}

function colunaAcoes(c) {
    const base = window.base_url || "";
    // Sem a permissão Alterar (087.03) o clique mostra o aviso em vez de abrir a tela; ▾ = "Mais ações" (utils/acoes.js)
    return `
        <div class="btn-group">
            <a href="${base}/general/tax_class/view/${c.codigo}" class="btn btn-sm btn-light border">Ver</a>
            <a ${linkPermitido(`${base}/general/tax_class/edit/${c.codigo}`, "alterar")} class="btn btn-sm btn-light border" title="Editar"><i class="fas fa-pen"></i></a>
            ${botaoMaisAcoes(itensMenu(c))}
        </div>`;
}

function quantidade(qtd) {
    const n = Number(qtd) || 0;
    return n ? `<span class="grid-numero">${n.toLocaleString("pt-BR")}</span>` : '<span class="grid-subtitulo">—</span>';
}

// Desenho das colunas próprias da tela (pelo tipo do catálogo); as demais usam formatarValor()
const DESENHOS = {
    ncm: (c) => `<div class="grid-titulo grid-numero">${escapar(c.ncm)}</div>${c.ex && c.ex !== "00" ? `<div class="grid-subtitulo">ex ${escapar(c.ex)}</div>` : ""}`,
    descricao: (c) => (semTags(c.descricao).trim()
        ? `<div class="grid-titulo">${escapar(ultimoTrecho(c.descricao))}</div>${capitulo(c.descricao) ? `<div class="grid-subtitulo">${escapar(capitulo(c.descricao))}</div>` : ""}`
        : '<span class="badge badge-warning">Sem descrição</span>'),
    codigo: (c) => `<span class="grid-numero">${escapar(c.codigo)}</span>`,
    contagem: (c, col) => quantidade(c[col.dado]),
    vigencia: (c) => vigencia(c),
};
const PRIORIDADE = { ncm: 1, descricao: 2 };
const DIREITA = new Set(["moeda", "quantidade", "contagem"]);

function desenharCelula(col, c) {
    if (DESENHOS[col.tipo]) return DESENHOS[col.tipo](c, col);
    return formatarValor(col, c[col.dado]);
}

function htmlTabela(colunas) {
    return `
        <table id="datatable-classificacoes-lista" class="table grid-padrao">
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
 * Cria a grid com as colunas escolhidas (na ordem). Devolve { tabela, ordenacao } — ordenacao: índice da coluna ->
 * campo de ordenação da API.
 */
function criarListagem({ getFiltros, aoCarregar, colunas }) {
    $("#datatable-list-classificacoes").html(htmlTabela(colunas));
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    const ultima = colunas.length + 1;
    const colunaInicial = Math.max(colunas.findIndex((c) => c.coluna === "ncm"), colunas.findIndex((c) => c.coluna === "descricao"), 0) + 1;

    const tabela = $("#datatable-classificacoes-lista").DataTable({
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
                className: DIREITA.has(c.tipo) ? "text-right text-nowrap" : ["ncm", "codigo", "data", "vigencia"].includes(c.tipo) ? "text-nowrap" : "",
            })),
            { targets: ultima, orderable: false, responsivePriority: 4, className: "text-right text-nowrap" },
        ],
        select: { style: "multi", selector: "td:first-child" },
        ajax: (data, callback) => {
            const ordem = data.order && data.order[0] ? data.order[0] : { column: colunaInicial, dir: "asc" };
            const params = {
                offset: data.start,
                limit: data.length,
                ordem: JSON.stringify([{ campo: ordenacao[ordem.column] || "ncm", ordem: ordem.dir }]),
                colunas: colunas.map((c) => c.coluna).join(","),
            };
            Object.entries(getFiltros()).forEach(([k, v]) => { if (v !== "") params[k] = v; });

            api_get("/class_fiscal/", params)
                .then((response) => {
                    const lista = response && Array.isArray(response.data) ? response.data : [];
                    const total = response && response.total ? parseInt(response.total, 10) : 0;
                    callback({
                        draw: data.draw,
                        recordsTotal: total,
                        recordsFiltered: total,
                        data: lista.map((c) => [c.codigo, ...colunas.map((col) => desenharCelula(col, c)), colunaAcoes(c)]),
                    });
                })
                .catch(() => {
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    toastr["error"]("Não foi possível carregar as classificações fiscais. Tente novamente.");
                });
        },
    });
    // Resumo pelo desenho da grid: o DataTables descarta respostas antigas quando os filtros mudam rápido
    if (aoCarregar) tabela.on("draw", () => aoCarregar(tabela.page.info().recordsDisplay));
    return { tabela, ordenacao };
}

export { criarListagem, ultimoTrecho, capitulo };

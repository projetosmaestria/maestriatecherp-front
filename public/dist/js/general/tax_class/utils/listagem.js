import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { linkPermitido } from "../../../helpers/permissao.js";

/* Grid da listagem de Classificações fiscais (API /class_fiscal). */

// Índice da coluna na tabela -> campo de ordenação da API
const ORDENACAO = { 1: "ncm", 2: "descricao", 3: "produtos", 4: "data_inicio" };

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
    // Sem a permissão Alterar (087.03) o clique mostra o aviso em vez de abrir a tela
    return `
        <div class="btn-group">
            <a href="${base}/general/tax_class/view/${c.codigo}" class="btn btn-sm btn-light border">Ver</a>
            <a ${linkPermitido(`${base}/general/tax_class/edit/${c.codigo}`, "alterar")} class="btn btn-sm btn-light border" title="Editar"><i class="fas fa-pen"></i></a>
        </div>`;
}

function htmlTabela() {
    return `
        <table id="datatable-classificacoes-lista" class="table grid-padrao">
            <thead>
                <tr>
                    <th></th>
                    <th>NCM</th>
                    <th>Descrição</th>
                    <th>Produtos</th>
                    <th>Vigência</th>
                    <th></th>
                </tr>
            </thead>
            <tbody></tbody>
        </table>`;
}

function criarListagem({ getFiltros, aoCarregar }) {
    $("#datatable-list-classificacoes").html(htmlTabela());
    // Sem a permissão Excluir (087.04) não há seleção na grid; o botão do cabeçalho mostra o aviso
    const selecionavel = $(".tela").data("pode-excluir") !== 0;

    const tabela = $("#datatable-classificacoes-lista").DataTable({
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
            { targets: 0, orderable: false, checkboxes: { selectRow: true }, visible: selecionavel, responsivePriority: 3 },
            { targets: 1, responsivePriority: 1, className: "text-nowrap" },
            { targets: 2, responsivePriority: 2 },
            { targets: 3, responsivePriority: 5, className: "text-right" },
            { targets: 4, responsivePriority: 6, className: "text-nowrap" },
            { targets: 5, orderable: false, responsivePriority: 4, className: "text-right text-nowrap" },
        ],
        select: { style: "multi", selector: "td:first-child" },
        ajax: (data, callback) => {
            const ordem = data.order && data.order[0] ? data.order[0] : { column: 1, dir: "asc" };
            const params = {
                offset: data.start,
                limit: data.length,
                ordem: JSON.stringify([{ campo: ORDENACAO[ordem.column] || "ncm", ordem: ordem.dir }]),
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
                        data: lista.map((c) => [
                            c.codigo,
                            `<div class="grid-titulo grid-numero">${escapar(c.ncm)}</div>${c.ex && c.ex !== "00" ? `<div class="grid-subtitulo">ex ${escapar(c.ex)}</div>` : ""}`,
                            `<div class="grid-titulo">${escapar(ultimoTrecho(c.descricao))}</div>${capitulo(c.descricao) ? `<div class="grid-subtitulo">${escapar(capitulo(c.descricao))}</div>` : ""}`,
                            c.produtos ? `<span class="grid-numero">${Number(c.produtos).toLocaleString("pt-BR")}</span>` : '<span class="grid-subtitulo">—</span>',
                            vigencia(c),
                            colunaAcoes(c),
                        ]),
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
    return tabela;
}

export { criarListagem, ORDENACAO, ultimoTrecho, capitulo };

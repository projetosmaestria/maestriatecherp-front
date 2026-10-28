import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { linkPermitido } from "../../../helpers/permissao.js";

/*
 * Grid da listagem de Formas de pagamento. O utils/datatable.js continua sendo o modal de busca usado
 * por outras telas (nota de entrada e vendas) e não deve ser alterado por esta tela.
 */

// Índice da coluna na tabela -> campo de ordenação da API
const ORDENACAO = { 1: "codigo", 2: "descricao", 3: "prazo_medio", 4: "acrescimo", 6: "ativo" };

function escapar(texto) {
    return String(texto ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

const numero = (v) => parseFloat(v) || 0;

function percentual(v) {
    const n = numero(v);
    return n ? `${n.toLocaleString("pt-BR", { minimumFractionDigits: 0, maximumFractionDigits: 2 })}%` : "";
}

/** "3 parcelas · 1ª em 30 dias · a cada 30 dias" (o mesmo texto da exportação). */
function parcelamento(f) {
    const n = parseInt(f.num_parcelas, 10) || 0;
    const entrada = parseInt(f.dias_entrada, 10) || 0;
    const intervalo = parseInt(f.intervalo, 10) || 0;
    if (n <= 0 || (n === 1 && entrada === 0)) return "À vista";
    const partes = [n === 1 ? "1 parcela" : `${n} parcelas`, entrada === 0 ? "1ª à vista" : `1ª em ${entrada} dias`];
    if (n > 1) partes.push(`a cada ${intervalo} dias`);
    return partes.join(" · ");
}

function prazo(f) {
    const n = numero(f.prazo_medio);
    return `${n.toLocaleString("pt-BR", { maximumFractionDigits: 1 })} dias`;
}

function colunaAjustes(f) {
    const partes = [];
    if (percentual(f.acrescimo)) partes.push(`<span class="badge badge-light border">+${percentual(f.acrescimo)} acréscimo</span>`);
    if (percentual(f.desconto)) partes.push(`<span class="badge badge-light border">−${percentual(f.desconto)} desconto</span>`);
    return partes.length ? partes.join(" ") : '<span class="grid-subtitulo">Nenhum</span>';
}

function colunaAcoes(f) {
    const base = window.base_url || "";
    // Sem a permissão Alterar (004.03) o clique mostra o aviso em vez de abrir a tela
    return `
        <div class="btn-group">
            <a href="${base}/financial/payment_form/view/${f.codigo}" class="btn btn-sm btn-light border">Ver</a>
            <a ${linkPermitido(`${base}/financial/payment_form/edit/${f.codigo}`, "alterar")} class="btn btn-sm btn-light border" title="Editar"><i class="fas fa-pen"></i></a>
        </div>`;
}

function htmlTabela() {
    return `
        <table id="datatable-formas-lista" class="table grid-padrao">
            <thead>
                <tr>
                    <th></th>
                    <th>Cód.</th>
                    <th>Forma de pagamento</th>
                    <th>Prazo médio</th>
                    <th>Acréscimo / desconto</th>
                    <th>Site</th>
                    <th>Situação</th>
                    <th></th>
                </tr>
            </thead>
            <tbody></tbody>
        </table>`;
}

function criarListagem({ getFiltros, aoCarregar }) {
    $("#datatable-list-formas").html(htmlTabela());
    // Sem a permissão Excluir (004.04) não há seleção na grid; o botão do cabeçalho mostra o aviso
    const selecionavel = $(".tela").data("pode-excluir") !== 0;

    const tabela = $("#datatable-formas-lista").DataTable({
        responsive: true,
        autoWidth: false,
        processing: true,
        serverSide: true,
        searching: false,
        pageLength: 25,
        lengthMenu: [[10, 25, 50, 100], [10, 25, 50, 100]],
        order: [[2, "asc"]],
        language: IDIOMA_DATATABLE,
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: [
            { targets: 0, orderable: false, checkboxes: { selectRow: true }, visible: selecionavel, responsivePriority: 3 },
            { targets: 1, responsivePriority: 5, className: "text-nowrap" },
            { targets: 2, responsivePriority: 1 },
            { targets: 3, responsivePriority: 4, className: "text-nowrap" },
            { targets: 4, responsivePriority: 7 },
            { targets: 5, orderable: false, responsivePriority: 8 },
            { targets: 6, responsivePriority: 6 },
            { targets: 7, orderable: false, responsivePriority: 2, className: "text-right text-nowrap" },
        ],
        select: { style: "multi", selector: "td:first-child" },
        ajax: (data, callback) => {
            const ordem = data.order && data.order[0] ? data.order[0] : { column: 2, dir: "asc" };
            const params = {
                offset: data.start,
                limit: data.length,
                ordem: JSON.stringify([{ campo: ORDENACAO[ordem.column] || "descricao", ordem: ordem.dir }]),
            };
            Object.entries(getFiltros()).forEach(([k, v]) => { if (v !== "") params[k] = v; });

            api_get("/forma_pagamento/", params)
                .then((response) => {
                    const lista = response && Array.isArray(response.data) ? response.data : [];
                    const total = response && response.total ? parseInt(response.total, 10) : 0;
                    callback({
                        draw: data.draw,
                        recordsTotal: total,
                        recordsFiltered: total,
                        data: lista.map((f) => [
                            f.codigo,
                            `<span class="grid-numero">${escapar(f.codigo)}</span>`,
                            `<div class="grid-titulo">${escapar(f.descricao)}</div>${parcelamento(f).toLowerCase() === String(f.descricao || "").trim().toLowerCase() ? "" : `<div class="grid-subtitulo">${escapar(parcelamento(f))}</div>`}`,
                            `<span class="grid-numero">${prazo(f)}</span>`,
                            colunaAjustes(f),
                            f.site === "S" ? '<span class="badge badge-info">No site</span>' : '<span class="grid-subtitulo">—</span>',
                            f.ativo === "N" ? '<span class="badge badge-secondary">Inativa</span>' : '<span class="badge badge-success">Ativa</span>',
                            colunaAcoes(f),
                        ]),
                    });
                })
                .catch(() => {
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    toastr["error"]("Não foi possível carregar as formas de pagamento. Tente novamente.");
                });
        },
    });
    // Resumo pelo desenho da grid: o DataTables descarta respostas antigas quando os filtros mudam rápido
    if (aoCarregar) tabela.on("draw", () => aoCarregar(tabela.page.info().recordsDisplay));
    return tabela;
}

export { criarListagem, ORDENACAO, parcelamento };

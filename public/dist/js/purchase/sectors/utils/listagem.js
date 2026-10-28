import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { linkPermitido } from "../../../helpers/permissao.js";

/*
 * Grid de Compras > Cadastros > Setores de Estoque. A versão antiga (utils/datatable.js) continua como modal
 * de busca de outras telas e não muda.
 */

// Índice da coluna na tabela -> campo de ordenação da API
const ORDENACAO = { 1: "nome", 2: "filial", 3: "qtd_produtos_estoque", 5: "ativo" };

function escapar(texto) {
    return String(texto ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

/** Empresa do setor: a API devolve o objeto da empresa (codigo, nome_fantasia, razao_social). */
function empresa(r) {
    const e = r.filial && typeof r.filial === "object" ? r.filial : { codigo: r.filial };
    const nome = String(e.nome_fantasia || e.razao_social || "").trim();
    return { codigo: e.codigo, nome };
}

function marcacoes(r) {
    const itens = [];
    if (r.est_atual === "S") itens.push('<span class="badge badge-light border">Estoque atual</span>');
    if (r.estoque_real_vendas === "S") itens.push('<span class="badge badge-light border">Real nas vendas</span>');
    if (r.considerar_necessidade_compra === "S") itens.push('<span class="badge badge-light border">Necessidade de compra</span>');
    const padroes = [["padrao_venda", "vendas"], ["padrao_compra", "compras"], ["padrao_producao", "produção"]].filter(([c]) => r[c] === "X").map(([, t]) => t);
    if (padroes.length) itens.push(`<span class="badge badge-info">Padrão de ${padroes.join(", ")}</span>`);
    return itens.join(" ") || "—";
}

function colunaAcoes(r) {
    const base = window.base_url || "";
    // Sem a permissão Alterar (050.03) o clique mostra o aviso em vez de abrir a tela
    const editar = `<a ${linkPermitido(`${base}/purchase/sectors/edit/${r.codigo}`, "alterar")} class="btn btn-sm btn-light border" title="Editar"><i class="fas fa-pen"></i></a>`;
    return `
        <div class="btn-group">
            <a href="${base}/purchase/sectors/view/${r.codigo}" class="btn btn-sm btn-light border">Ver</a>
            ${editar}
        </div>`;
}

function htmlTabela() {
    return `
        <table id="datatable-setores-lista" class="table grid-padrao">
            <thead>
                <tr>
                    <th></th>
                    <th>Setor</th>
                    <th>Empresa</th>
                    <th class="text-right">Produtos c/ estoque</th>
                    <th>Marcações</th>
                    <th>Situação</th>
                    <th></th>
                </tr>
            </thead>
            <tbody></tbody>
        </table>`;
}

function criarListagem({ getFiltros, aoCarregar }) {
    $("#grid-lista").html(htmlTabela());
    const selecionavel = $(".tela").data("pode-excluir") !== 0;

    const tabela = $("#datatable-setores-lista").DataTable({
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
            { targets: 1, responsivePriority: 1 },
            { targets: 2, responsivePriority: 4 },
            { targets: 3, responsivePriority: 5, className: "text-right" },
            { targets: 4, orderable: false, responsivePriority: 7 },
            { targets: 5, responsivePriority: 6 },
            { targets: 6, orderable: false, responsivePriority: 2, className: "text-right text-nowrap" },
        ],
        select: { style: "multi", selector: "td:first-child" },
        ajax: (dt, callback) => {
            const ordem = dt.order && dt.order[0] ? dt.order[0] : { column: 1, dir: "asc" };
            const params = {
                offset: dt.start,
                limit: dt.length,
                com_uso: "S",
                ordem: JSON.stringify([{ campo: ORDENACAO[ordem.column] || "nome", ordem: ordem.dir }]),
            };
            Object.entries(getFiltros()).forEach(([k, v]) => { if (v !== "") params[k] = v; });

            api_get("/setor/", params)
                .then((resposta) => {
                    const lista = resposta && Array.isArray(resposta.data) ? resposta.data : [];
                    const total = resposta && resposta.total ? parseInt(resposta.total, 10) : 0;
                    callback({
                        draw: dt.draw,
                        recordsTotal: total,
                        recordsFiltered: total,
                        data: lista.map((r) => {
                            const e = empresa(r);
                            return [
                                r.codigo,
                                `<div class="grid-titulo">${escapar(r.nome)}</div><div class="grid-subtitulo">Cód. ${escapar(r.codigo)}</div>`,
                                `<div>${escapar(e.nome || "—")}</div>${e.codigo ? `<div class="grid-subtitulo">Empresa ${escapar(e.codigo)}</div>` : ""}`,
                                `<span class="grid-numero">${(Number(r.qtd_produtos_estoque) || 0).toLocaleString("pt-BR")}</span>`,
                                marcacoes(r),
                                r.ativo === "N" ? '<span class="badge badge-secondary">Inativo</span>' : '<span class="badge badge-success">Ativo</span>',
                                colunaAcoes(r),
                            ];
                        }),
                    });
                })
                .catch(() => {
                    callback({ draw: dt.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    toastr["error"]("Não foi possível carregar os setores. Tente novamente.");
                });
        },
    });
    // Resumo pelo desenho da grid: o DataTables descarta respostas antigas quando os filtros mudam rápido
    if (aoCarregar) tabela.on("draw", () => aoCarregar(tabela.page.info().recordsDisplay));
    return tabela;
}

export { criarListagem, ORDENACAO, escapar };

import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { linkPermitido } from "../../../helpers/permissao.js";

/* Grid da listagem de Compras > Orçamentos (API /orcamentos_compra). */

// Índice da coluna na tabela -> campo de ordenação da API (a coluna 0 é a caixa de seleção)
const ORDENACAO = { 1: "codigo", 2: "fornecedor", 3: "comprador", 4: "data_recebimento", 6: "total_geral", 7: "situacao" };

const SITUACOES = {
    EA: ["Em aberto", "warning"],
    AI: ["Aprovado", "success"],
    AP: ["Aprovado parcial", "success"],
    FP: ["Faturado parcial", "info"],
    FI: ["Finalizado", "primary"],
    BM: ["Baixado", "secondary"],
    RE: ["Reprovado", "danger"],
    CA: ["Cancelado", "secondary"],
};

function escapar(texto) {
    return String(texto ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

const textoValido = (t) => (/[\p{L}\p{N}]/u.test(String(t ?? "")) ? String(t).trim() : "");
const moeda = (v) => (parseFloat(v) || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const dataBr = (d) => (/^\d{4}-\d{2}-\d{2}/.test(String(d || "")) && String(d) > "1900" ? String(d).slice(0, 10).split("-").reverse().join("/") : "");

// Cor do status do desktop (inteiro BGR) -> #rrggbb
function corStatus(bgr) {
    const n = parseInt(bgr, 10);
    if (!n && n !== 0) return "";
    const hex = (v) => v.toString(16).padStart(2, "0");
    return `#${hex(n & 0xff)}${hex((n >> 8) & 0xff)}${hex((n >> 16) & 0xff)}`;
}

function seloSituacao(o) {
    const [nome, cor] = SITUACOES[o.situacao] || [o.situacao_nome || o.situacao, "secondary"];
    let html = `<span class="badge badge-${cor}">${escapar(nome)}</span>`;
    if (o.status_nome) {
        const cor = corStatus(o.status_cor);
        html += `<div class="grid-subtitulo mt-1">${cor ? `<i class="fas fa-circle mr-1" style="color:${cor}" aria-hidden="true"></i>` : ""}${escapar(o.status_nome)}</div>`;
    }
    return html;
}

function colunaFornecedor(o) {
    const nome = textoValido(o.fornecedor_nome) || `Fornecedor ${o.fornecedor_codigo}`;
    const razao = textoValido(o.fornecedor_razao_social);
    const local = [o.fornecedor_cidade, o.fornecedor_uf].filter(Boolean).join("/");
    const sub = [razao && razao.toLowerCase() !== nome.toLowerCase() ? razao : "", local].filter(Boolean).join(" · ");
    return `<div class="grid-titulo">${escapar(nome)}</div>${sub ? `<div class="grid-subtitulo">${escapar(sub)}</div>` : ""}`;
}

function colunaNumero(o) {
    const dias = o.situacao === "EA" && o.dias_em_aberto > 0 ? ` · há ${o.dias_em_aberto} ${o.dias_em_aberto === 1 ? "dia" : "dias"}` : "";
    return `<div class="grid-titulo grid-numero">${escapar(o.codigo)}</div><div class="grid-subtitulo text-nowrap">${dataBr(o.data_cadastro)}${dias}</div>`;
}

function colunaAcoes(o) {
    const base = window.base_url || "";
    // Só orçamento em aberto pode ser editado; sem a permissão Alterar (027.03) o clique mostra o aviso
    const editar = o.situacao === "EA"
        ? `<a ${linkPermitido(`${base}/purchase/purchase_quotes/edit/${o.codigo}`, "alterar")} class="btn btn-sm btn-light border" title="Editar"><i class="fas fa-pen"></i></a>`
        : "";
    return `
        <div class="btn-group">
            <a href="${base}/purchase/purchase_quotes/view/${o.codigo}" class="btn btn-sm btn-light border">Ver</a>
            ${editar}
        </div>`;
}

function htmlTabela() {
    return `
        <table id="datatable-orcamentos-lista" class="table grid-padrao">
            <thead>
                <tr>
                    <th></th>
                    <th>Nº / data</th>
                    <th>Fornecedor</th>
                    <th>Comprador</th>
                    <th>Entrega</th>
                    <th>Itens</th>
                    <th>Total</th>
                    <th>Situação</th>
                    <th></th>
                </tr>
            </thead>
            <tbody></tbody>
        </table>`;
}

function criarListagem({ getFiltros, aoCarregar }) {
    $("#datatable-list-orcamentos").html(htmlTabela());
    let valorTotal = 0;

    const tabela = $("#datatable-orcamentos-lista").DataTable({
        responsive: true,
        autoWidth: false,
        processing: true,
        serverSide: true,
        searching: false,
        pageLength: 25,
        lengthMenu: [[10, 25, 50, 100], [10, 25, 50, 100]],
        order: [[1, "desc"]],
        language: IDIOMA_DATATABLE,
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: [
            { targets: 0, orderable: false, checkboxes: { selectRow: true }, responsivePriority: 3 },
            { targets: 1, responsivePriority: 4 },
            { targets: 2, responsivePriority: 1 },
            { targets: 3, responsivePriority: 7 },
            { targets: 4, responsivePriority: 8, className: "text-nowrap" },
            { targets: 5, orderable: false, responsivePriority: 9, className: "text-right" },
            { targets: 6, responsivePriority: 5, className: "text-right text-nowrap" },
            { targets: 7, responsivePriority: 6 },
            { targets: 8, orderable: false, responsivePriority: 2, className: "text-right text-nowrap" },
        ],
        select: { style: "multi", selector: "td:first-child" },
        createdRow: (linha, dados) => $(linha).attr("data-codigo", dados.codigo),
        ajax: (data, callback) => {
            const ordem = data.order && data.order[0] ? data.order[0] : { column: 1, dir: "desc" };
            const filtros = getFiltros();
            const params = {
                offset: data.start,
                limit: data.length,
                ordem: JSON.stringify([{ campo: ORDENACAO[ordem.column] || "codigo", ordem: ordem.dir }]),
                situacao: filtros.situacao || "todas",
            };
            ["texto", "filial", "data_inicio", "data_fim"].forEach((k) => { if (filtros[k]) params[k] = filtros[k]; });

            api_get("/orcamentos_compra/", params)
                .then((response) => {
                    const lista = response && Array.isArray(response.data) ? response.data : [];
                    const total = response && response.total ? parseInt(response.total, 10) : 0;
                    valorTotal = response ? parseFloat(response.valor_total) || 0 : 0;
                    callback({
                        draw: data.draw,
                        recordsTotal: total,
                        recordsFiltered: total,
                        data: lista.map((o) => ({
                            codigo: o.codigo,
                            0: o.codigo,
                            1: colunaNumero(o),
                            2: colunaFornecedor(o),
                            3: `<span class="text-nowrap">${escapar(textoValido(o.comprador_nome))}</span>`,
                            4: dataBr(o.data_recebimento) || '<span class="grid-subtitulo">—</span>',
                            5: `<span class="grid-numero">${escapar(o.itens)}</span>`,
                            6: `<span class="grid-numero">${moeda(o.total_geral)}</span>`,
                            7: seloSituacao(o),
                            8: colunaAcoes(o),
                        })),
                    });
                })
                .catch(() => {
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    toastr["error"]("Não foi possível carregar os orçamentos de compra. Tente novamente.");
                });
        },
    });
    // Resumo pelo desenho da grid: o DataTables descarta respostas antigas quando os filtros mudam rápido
    if (aoCarregar) tabela.on("draw", () => aoCarregar(tabela.page.info().recordsDisplay, valorTotal));
    return tabela;
}

export { criarListagem, ORDENACAO, SITUACOES, corStatus };

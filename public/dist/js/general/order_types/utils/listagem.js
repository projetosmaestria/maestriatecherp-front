import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { botaoMercosGrid } from "../../../helpers/mercos_vinculo.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";

// Módulos em que o tipo vale (campos S/N de tipos_pedidos)
const USOS = { vendas: "Vendas", compras: "Compras" };

function escapar(texto) {
    return String(texto ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

// Descrição em destaque com as regras do tipo abaixo
function colunaTipo(t) {
    const detalhes = [];
    if (Number(t.dias_parcela_faturamento) > 0) detalhes.push(`parcela em ${t.dias_parcela_faturamento} dia(s)`);
    if (t.obrigatorio_anexo_pedido === "S") detalhes.push("anexo obrigatório");
    if (t.site === "S") detalhes.push("site");
    return `<div class="grid-titulo">${escapar(t.tipo)}</div>${detalhes.length ? `<div class="grid-subtitulo">${escapar(detalhes.join(" · "))}</div>` : ""}`;
}

function colunaUsos(t) {
    const marcados = Object.keys(USOS).filter((campo) => t[campo] === "S");
    if (!marcados.length) return '<span class="grid-subtitulo">Nenhum</span>';
    return marcados.map((campo) => `<span class="badge badge-light border mr-1">${USOS[campo]}</span>`).join("");
}

function quantidade(qtd) {
    const n = Number(qtd) || 0;
    return n ? `<span class="grid-numero">${n.toLocaleString("pt-BR")}</span>` : '<span class="grid-subtitulo">Nenhum</span>';
}

function colunaAcoes(t) {
    const base = window.base_url || "";
    // Sem a permissão Alterar (432.03) o clique mostra o aviso em vez de abrir a edição
    return `
        <div class="btn-group">
            <a href="${base}/general/order_types/view/${t.codigo}" class="btn btn-sm btn-light border">Ver</a>
            <a ${linkPermitido(`${base}/general/order_types/edit/${t.codigo}`, "alterar")} class="btn btn-sm btn-light border" title="Editar"><i class="fas fa-pen"></i></a>
            ${botaoMercosGrid("tipo_pedido", t.codigo, t.tipo)}
        </div>`;
}

// Desenho das colunas próprias da tela (pelo tipo do catálogo de GET /grid_preferencia/tipos_pedido); as demais usam formatarValor()
const DESENHOS = {
    codigo: (t) => `<span class="grid-numero">${escapar(t.codigo)}</span>`,
    tipo_pedido: (t) => colunaTipo(t),
    usos: (t) => colunaUsos(t),
    ativo: (t) => (Number(t.ativo) === 1 ? '<span class="badge badge-success">Ativo</span>' : '<span class="badge badge-secondary">Inativo</span>'),
    dias: (t) => `<span class="grid-numero">${Number(t.dias_parcela_faturamento) > 0 ? escapar(t.dias_parcela_faturamento) : "—"}</span>`,
    contagem: (t, c) => quantidade(t[c.dado]),
    // A API devolve a data com a hora; o desktop grava "0000-00-00" como data vazia
    data: (t, c) => formatarValor(c, String(t[c.dado] || "").startsWith("0000") ? "" : String(t[c.dado] || "").substring(0, 10)),
};
// Tipo de pedido, caixa de seleção e Ver/Editar são as últimas a ir para o "+" (continuam visíveis no celular)
const PRIORIDADE = { descricao: 1 };
const DIREITA = new Set(["moeda", "quantidade", "contagem", "numero", "dias"]);

function desenharCelula(c, t) {
    if (DESENHOS[c.tipo]) return DESENHOS[c.tipo](t, c);
    return formatarValor(c, t[c.dado]);
}

function htmlTabela(colunas) {
    return `
        <table id="datatable-tipos-lista" class="table grid-padrao">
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
 * Cria a grid com as colunas escolhidas (metadados de GET /grid_preferencia/tipos_pedido, na ordem).
 * Devolve { tabela, ordenacao } — ordenacao: índice da coluna -> campo de ordenação da API.
 */
function criarListagem({ getFiltros, aoCarregar, colunas }) {
    $("#datatable-list-order_types").html(htmlTabela(colunas));
    // Sem a permissão Excluir (432.04) não há seleção na grid; o botão Remover mostra o aviso
    const selecionavel = $(".tela").data("pode-excluir") !== 0;
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    const ultima = colunas.length + 1;
    const colunaInicial = Math.max(colunas.findIndex((c) => c.coluna === "descricao"), 0) + 1;

    const tabela = $("#datatable-tipos-lista").DataTable({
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
            { targets: 0, orderable: false, checkboxes: { selectRow: true }, visible: selecionavel, responsivePriority: 2 },
            ...colunas.map((c, i) => ({
                targets: i + 1,
                orderable: !!c.ordem,
                responsivePriority: prioridadeColuna(PRIORIDADE, c, i),
                className: DIREITA.has(c.tipo) ? "text-right text-nowrap" : ["codigo", "data", "ativo"].includes(c.tipo) ? "text-nowrap" : "",
            })),
            { targets: ultima, orderable: false, responsivePriority: 3, className: "text-right text-nowrap" },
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

            api_get("/tipo_pedido/", params)
                .then((response) => {
                    if (response === "HTTP error: 422") toastr["warning"]("O filtro avançado tem uma condição inválida. Revise o filtro.", "Filtro avançado");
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
                    toastr["error"]("Não foi possível carregar os tipos de pedido. Tente novamente.");
                });
        },
    });
    return { tabela, ordenacao };
}

export { criarListagem, USOS };

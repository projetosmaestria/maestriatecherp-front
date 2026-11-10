import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";

function escapar(texto) {
    return String(texto ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

// Cor do selo de cada tipo de bandeira
const COR_TIPO = { "01": "badge-info", "02": "badge-primary", "03": "badge-warning", "06": "badge-success" };

function quantidade(qtd) {
    const n = Number(qtd) || 0;
    return n ? `<span class="grid-numero">${n.toLocaleString("pt-BR")}</span>` : '<span class="grid-subtitulo">Nenhum</span>';
}

function colunaAcoes(b) {
    const base = window.base_url || "";
    // Sem a permissão Alterar (1025.03) o clique mostra o aviso em vez de abrir a edição
    const editar = `<a ${linkPermitido(`${base}/financial/card_brands/edit/${b.codigo}`, "alterar")} class="btn btn-sm btn-light border" title="Editar"><i class="fas fa-pen"></i></a>`;
    return `
        <div class="btn-group">
            <a href="${base}/financial/card_brands/view/${b.codigo}" class="btn btn-sm btn-light border">Ver</a>
            ${editar}
        </div>`;
}

// Desenho das colunas próprias da tela (pelo tipo do catálogo de GET /grid_preferencia/bandeiras_cartao); as demais usam formatarValor()
const DESENHOS = {
    codigo: (b) => `<span class="grid-numero">${escapar(b.codigo)}</span>`,
    bandeira: (b) => `<div class="grid-titulo">${escapar(b.nome)}</div><div class="grid-subtitulo">${escapar(b.tipo_descricao)}${b.rede ? ` · ${escapar(b.rede)}` : ""}</div>`,
    rede: (b) => (b.rede ? escapar(b.rede) : '<span class="grid-subtitulo">(sem rede)</span>'),
    tipo_cartao: (b) => `<span class="badge ${COR_TIPO[b.tipo] || "badge-light border"}">${escapar(b.tipo_descricao)}</span>`,
    contagem: (b, c) => quantidade(b[c.dado]),
};
// Colunas principais (1 a 3) são as últimas a ir para o "+"; as demais seguem a ordem escolhida (prioridadeColuna)
const PRIORIDADE = { nome: 1, rede: 2, tipo: 3 };
const DIREITA = new Set(["moeda", "quantidade", "contagem"]);

function desenharCelula(c, b) {
    if (DESENHOS[c.tipo]) return DESENHOS[c.tipo](b, c);
    return formatarValor(c, b[c.dado]);
}

function htmlTabela(colunas) {
    return `
        <table id="datatable-bandeiras-lista" class="table grid-padrao">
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
 * Cria a grid com as colunas escolhidas (metadados de GET /grid_preferencia/bandeiras_cartao, na ordem).
 * aoSemTabela(mensagem): o banco da empresa não tem as tabelas (409 da API).
 * Devolve { tabela, ordenacao } — ordenacao: índice da coluna -> campo de ordenação da API.
 */
function criarListagem({ getFiltros, aoCarregar, aoSemTabela, colunas }) {
    $("#datatable-list-card-brands").html(htmlTabela(colunas));
    const selecionavel = $(".tela").data("pode-excluir") !== 0;
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    const ultima = colunas.length + 1;
    // Ordem inicial: pelo nome da bandeira, como o desktop
    const colunaInicial = Math.max(colunas.findIndex((c) => c.coluna === "nome"), 0) + 1;

    const tabela = $("#datatable-bandeiras-lista").DataTable({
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
            { targets: 0, orderable: false, checkboxes: { selectRow: true }, visible: selecionavel, responsivePriority: 3 },
            ...colunas.map((c, i) => ({
                targets: i + 1,
                orderable: !!c.ordem,
                responsivePriority: prioridadeColuna(PRIORIDADE, c, i),
                className: DIREITA.has(c.tipo) ? "text-right text-nowrap" : ["codigo", "tipo_cartao"].includes(c.tipo) ? "text-nowrap" : "",
            })),
            { targets: ultima, orderable: false, responsivePriority: 2, className: "text-right text-nowrap" },
        ],
        select: { style: "multi", selector: "td:first-child" },
        ajax: (data, callback) => {
            const ordem = data.order && data.order[0] ? data.order[0] : { column: colunaInicial, dir: "asc" };
            const params = {
                offset: data.start,
                limit: data.length,
                ordem: JSON.stringify([{ campo: ordenacao[ordem.column] || "nome", ordem: ordem.dir }]),
                colunas: colunas.map((c) => c.coluna).join(","),
                ...getFiltros(),
            };

            api_get("/cartao_bandeira/", params)
                .then((response) => {
                    // 409: o banco da empresa não tem as tabelas de redes e bandeiras (script de atualização não aplicado)
                    if (response === "HTTP error: 409" && aoSemTabela) aoSemTabela();
                    const lista = response && Array.isArray(response.data) ? response.data : [];
                    const total = response && response.total ? parseInt(response.total, 10) : 0;
                    callback({
                        draw: data.draw,
                        recordsTotal: total,
                        recordsFiltered: total,
                        data: lista.map((b) => [b.codigo, ...colunas.map((c) => desenharCelula(c, b)), colunaAcoes(b)]),
                    });
                    if (aoCarregar) aoCarregar(total);
                })
                .catch(() => {
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    toastr["error"]("Não foi possível carregar as bandeiras. Tente novamente.");
                });
        },
    });
    return { tabela, ordenacao };
}

export { criarListagem };

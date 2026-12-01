import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";

function escapar(texto) {
    return String(texto ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

// Nome da empresa como aparece nos filtros e no formulário (GET /empresa devolve só as liberadas ao usuário)
function nomeEmpresa(e) {
    const nome = e.nome_reduz || e.nome_fantasia || e.razao_social || `Empresa ${e.codigo}`;
    return `${nome}${e.cidade ? ` · ${e.cidade}` : ""} (${e.codigo})`;
}

async function carregarEmpresas() {
    const resposta = await api_get("/empresa", { limit: 100 }).catch(() => null);
    const lista = resposta && Array.isArray(resposta.data) ? resposta.data : Array.isArray(resposta) ? resposta : [];
    return lista.map((e) => ({ codigo: String(e.codigo), nome: nomeEmpresa(e) }));
}

const numeroBr = (v, casas = 2) => Number(v).toLocaleString("pt-BR", { maximumFractionDigits: casas });

function seloSituacao(ativo) {
    return ativo === "N" ? '<span class="badge badge-secondary">Inativa</span>' : '<span class="badge badge-success">Ativa</span>';
}

function colunaAcoes(c) {
    const base = window.base_url || "";
    // Sem a permissão Alterar (1036.03) o clique mostra o aviso em vez de abrir a edição
    const editar = `<a ${linkPermitido(`${base}/general/standard_boxes/edit/${c.id}`, "alterar")} class="btn btn-sm btn-light border" title="Editar"><i class="fas fa-pen"></i></a>`;
    return `
        <div class="btn-group">
            <a href="${base}/general/standard_boxes/view/${c.id}" class="btn btn-sm btn-light border">Ver</a>
            ${editar}
        </div>`;
}

// Desenho das colunas próprias da tela (pelo tipo do catálogo de GET /grid_preferencia/caixas_padronizadas); as demais usam formatarValor()
const DESENHOS = {
    caixa: (c) => `<div class="grid-titulo">${escapar(c.nome)}</div>${c.codigo ? `<div class="grid-subtitulo">Código ${escapar(c.codigo)}</div>` : ""}`,
    medidas: (c) => `<span class="grid-numero text-nowrap">${numeroBr(c.comprimento)} × ${numeroBr(c.largura)} × ${numeroBr(c.altura)}</span> <span class="grid-subtitulo">cm</span>`,
    situacao: (c) => seloSituacao(c.ativo),
};
// Colunas principais (1 a 3) são as últimas a ir para o "+"; as demais seguem a ordem escolhida (prioridadeColuna)
const PRIORIDADE = { nome: 1, medidas: 2 };
const DIREITA = new Set(["moeda", "quantidade", "medidas"]);

function desenharCelula(col, c) {
    if (DESENHOS[col.tipo]) return DESENHOS[col.tipo](c, col);
    return formatarValor(col, c[col.dado]);
}

function htmlTabela(colunas) {
    return `
        <table id="datatable-caixas-padrao-lista" class="table grid-padrao">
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
 * Cria a grid com as colunas escolhidas (metadados de GET /grid_preferencia/caixas_padronizadas, na ordem).
 * Devolve { tabela, ordenacao } — ordenacao: índice da coluna -> campo de ordenação da API.
 */
function criarListagem({ getFiltros, aoCarregar, colunas }) {
    $("#datatable-list-standard-boxes").html(htmlTabela(colunas));
    const selecionavel = $(".tela").data("pode-excluir") !== 0;
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    const ultima = colunas.length + 1;
    // Ordem inicial: pelo nome
    const colunaInicial = Math.max(colunas.findIndex((c) => c.coluna === "nome"), 0) + 1;

    const tabela = $("#datatable-caixas-padrao-lista").DataTable({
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
                className: DIREITA.has(c.tipo) ? "text-right text-nowrap" : ["numero", "data", "situacao"].includes(c.tipo) ? "text-nowrap" : "",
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

            api_get("/caixa_padrao/", params)
                .then((response) => {
                    const lista = response && Array.isArray(response.data) ? response.data : [];
                    const total = response && response.total ? parseInt(response.total, 10) : 0;
                    callback({
                        draw: data.draw,
                        recordsTotal: total,
                        recordsFiltered: total,
                        data: lista.map((c) => [c.id, ...colunas.map((col) => desenharCelula(col, c)), colunaAcoes(c)]),
                    });
                    if (aoCarregar) aoCarregar(total);
                })
                .catch(() => {
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    toastr["error"]("Não foi possível carregar as caixas padronizadas. Tente novamente.");
                });
        },
    });
    return { tabela, ordenacao };
}

export { criarListagem, carregarEmpresas, escapar };

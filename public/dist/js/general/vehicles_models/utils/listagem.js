import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";

function escapar(texto) {
    return String(texto ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

// Marcas em ordem alfabética (lista pequena), para o filtro e a busca do formulário
async function carregarMarcas() {
    const resposta = await api_get("/marca_veic/", { limit: -1, ordem: JSON.stringify([{ campo: "descricao", ordem: "asc" }]) }).catch(() => null);
    return resposta && Array.isArray(resposta.data) ? resposta.data : [];
}

function colunaAcoes(m) {
    const base = window.base_url || "";
    // Sem a permissão Alterar (008.03) o clique mostra o aviso em vez de abrir a edição
    const editar = `<a ${linkPermitido(`${base}/general/vehicles_models/edit/${m.codigo}`, "alterar")} class="btn btn-sm btn-light border" title="Editar"><i class="fas fa-pen"></i></a>`;
    return `
        <div class="btn-group">
            <a href="${base}/general/vehicles_models/view/${m.codigo}" class="btn btn-sm btn-light border">Ver</a>
            ${editar}
        </div>`;
}

// Desenho das colunas próprias da tela (pelo tipo do catálogo de GET /grid_preferencia/modelos_veiculos); as demais usam formatarValor()
const DESENHOS = {
    codigo: (m) => `<span class="grid-numero">${escapar(m.codigo)}</span>`,
    modelo: (m) => `<div class="grid-titulo">${escapar(m.descricao)}</div>`,
    marca: (m) => (m.marca ? escapar(m.marca.descricao) : '<span class="grid-subtitulo">Sem marca</span>'),
    veiculos: (m) => {
        const veiculos = Number(m.qtd_veiculos) || 0;
        return veiculos ? `<span class="grid-numero">${veiculos.toLocaleString("pt-BR")}</span>` : '<span class="grid-subtitulo">Nenhum</span>';
    },
};
// Colunas principais (1 a 3) são as últimas a ir para o "+"; as demais seguem a ordem escolhida (prioridadeColuna)
const PRIORIDADE = { descricao: 1, marca: 3 };
const DIREITA = new Set(["moeda", "quantidade"]);

function desenharCelula(c, m) {
    if (DESENHOS[c.tipo]) return DESENHOS[c.tipo](m);
    return formatarValor(c, m[c.dado]);
}

function htmlTabela(colunas) {
    return `
        <table id="datatable-modelos-lista" class="table grid-padrao">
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
 * Cria a grid com as colunas escolhidas (metadados de GET /grid_preferencia/modelos_veiculos, na ordem).
 * Devolve { tabela, ordenacao } — ordenacao: índice da coluna -> campo de ordenação da API.
 */
function criarListagem({ getFiltros, aoCarregar, colunas }) {
    $("#datatable-list-vehicles_models").html(htmlTabela(colunas));
    const selecionavel = $(".tela").data("pode-excluir") !== 0;
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    const ultima = colunas.length + 1;
    // Ordem inicial: pela marca, se estiver na grid; senão pelo modelo
    const inicial = colunas.findIndex((c) => c.coluna === "marca");
    const colunaInicial = (inicial >= 0 ? inicial : Math.max(colunas.findIndex((c) => c.coluna === "descricao"), 0)) + 1;

    const tabela = $("#datatable-modelos-lista").DataTable({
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
                className: DIREITA.has(c.tipo) ? "text-right text-nowrap" : ["codigo", "data"].includes(c.tipo) ? "text-nowrap" : "",
            })),
            { targets: ultima, orderable: false, responsivePriority: 2, className: "text-right text-nowrap" },
        ],
        select: { style: "multi", selector: "td:first-child" },
        ajax: (data, callback) => {
            const ordem = data.order && data.order[0] ? data.order[0] : { column: colunaInicial, dir: "asc" };
            const params = {
                offset: data.start,
                limit: data.length,
                ordem: JSON.stringify([{ campo: ordenacao[ordem.column] || "marca", ordem: ordem.dir }]),
                colunas: colunas.map((c) => c.coluna).join(","),
                ...getFiltros(),
            };

            api_get("/modelo_veic/", params)
                .then((response) => {
                    const lista = response && Array.isArray(response.data) ? response.data : [];
                    const total = response && response.total ? parseInt(response.total, 10) : 0;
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
    return { tabela, ordenacao };
}

export { criarListagem, carregarMarcas };

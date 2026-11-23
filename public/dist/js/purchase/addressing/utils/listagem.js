import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";
import { escapar, botaoMaisAcoes } from "../../../helpers/acoes_registro.js";
import { itensMenu, lembrar } from "./acoes.js";
import { seloSeta } from "./comum.js";

/*
 * Grid de Compras > Estoque > Endereços (API GET /enderecamento, colunas de GET /grid_preferencia/enderecos).
 * O clique na linha abre a prévia (utils/detalhe.js); duplo clique, Enter ou "Abrir cadastro" abre o endereço.
 */

function colunaAcoes(e) {
    const base = window.base_url || "";
    return `
        <div class="btn-group">
            <a href="${base}/purchase/addressing/view/${e.codigo}" class="btn btn-sm btn-light border">Ver</a>
            <a ${linkPermitido(`${base}/purchase/addressing/edit/${e.codigo}`, "alterar")} class="btn btn-sm btn-light border" title="Editar"><i class="fas fa-pen"></i></a>
            ${botaoMaisAcoes(itensMenu(e))}
        </div>`;
}

const contagem = (qtd, destaque = false) => {
    const n = Number(qtd) || 0;
    if (!n) return '<span class="grid-subtitulo">Nenhum</span>';
    return destaque ? `<span class="badge badge-warning grid-numero">${n.toLocaleString("pt-BR")}</span>` : `<span class="grid-numero">${n.toLocaleString("pt-BR")}</span>`;
};

const DESENHOS = {
    codigo: (e) => `<span class="grid-numero">${escapar(e.codigo)}</span>`,
    endereco: (e) => `<div class="grid-titulo">${escapar(e.nome)}</div><div class="grid-subtitulo">${escapar([e.area_descricao, e.setor_descricao].filter(Boolean).join(" / ")) || "Sem área"}</div>`,
    empresa: (e) => escapar(e.empresa_nome) || '<span class="grid-subtitulo">—</span>',
    seta: (e) => seloSeta(e.seta),
    contagem: (e, c) => contagem(e[c.dado], c.coluna === "reposicoes_pendentes"),
    situacao: (e) => (e.ativo ? '<span class="badge badge-success">Ativo</span>' : '<span class="badge badge-secondary">Inativo</span>'),
};
const PRIORIDADE = { nome: 1 };
const DIREITA = new Set(["moeda", "quantidade", "contagem", "numero"]);

function desenharCelula(c, e) {
    if (DESENHOS[c.tipo]) return DESENHOS[c.tipo](e, c);
    return formatarValor(c, e[c.dado]);
}

function htmlTabela(colunas) {
    return `
        <table id="datatable-enderecos-lista" class="table grid-padrao">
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

/** Cria a grid com as colunas escolhidas. Devolve { tabela, ordenacao } (índice da coluna -> campo de ordenação da API). */
function criarListagem({ getFiltros, aoCarregar, colunas }) {
    $("#datatable-list-enderecos").html(htmlTabela(colunas));
    const selecionavel = $(".tela").data("pode-excluir") !== 0;
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    const ultima = colunas.length + 1;
    const colunaInicial = Math.max(colunas.findIndex((c) => c.coluna === "nome"), 0) + 1;

    const tabela = $("#datatable-enderecos-lista").DataTable({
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
                className: DIREITA.has(c.tipo) ? "text-right text-nowrap" : ["codigo", "situacao", "sn", "seta", "data"].includes(c.tipo) ? "text-nowrap" : "",
            })),
            { targets: ultima, orderable: false, responsivePriority: 3, className: "text-right text-nowrap" },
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
            api_get("/enderecamento", params)
                .then((response) => {
                    if (response === "HTTP error: 422") toastr["warning"]("O filtro avançado tem uma condição inválida. Revise o filtro.", "Filtro avançado");
                    const lista = response && Array.isArray(response.data) ? response.data : [];
                    const total = response && response.total ? parseInt(response.total, 10) : 0;
                    lista.forEach(lembrar);
                    callback({
                        draw: data.draw,
                        recordsTotal: total,
                        recordsFiltered: total,
                        data: lista.map((e) => [e.codigo, ...colunas.map((c) => desenharCelula(c, e)), colunaAcoes(e)]),
                    });
                    if (aoCarregar) aoCarregar(total);
                })
                .catch(() => {
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    toastr["error"]("Não foi possível carregar os endereços. Tente novamente.");
                });
        },
    });
    return { tabela, ordenacao };
}

export { criarListagem };

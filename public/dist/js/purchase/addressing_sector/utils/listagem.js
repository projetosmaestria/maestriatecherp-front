import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";
import { escapar, botaoMaisAcoes } from "../../../helpers/acoes_registro.js";
import { itensMenu } from "./acoes.js";

/*
 * Grid de Compras > Estoque > Setores de endereçamento (API GET /enderecamento_setor, colunas de
 * GET /grid_preferencia/setores_enderecamento). Sem prévia (cadastro auxiliar pequeno): o clique na linha abre o setor.
 */

function colunaAcoes(a) {
    const base = window.base_url || "";
    return `
        <div class="btn-group">
            <a href="${base}/purchase/addressing_sector/view/${a.codigo}" class="btn btn-sm btn-light border">Ver</a>
            <a ${linkPermitido(`${base}/purchase/addressing_sector/edit/${a.codigo}`, "alterar")} class="btn btn-sm btn-light border" title="Editar"><i class="fas fa-pen"></i></a>
            ${botaoMaisAcoes(itensMenu(a))}
        </div>`;
}

const contagem = (qtd) => {
    const n = Number(qtd) || 0;
    return n ? `<span class="grid-numero">${n.toLocaleString("pt-BR")}</span>` : '<span class="grid-subtitulo">Nenhum</span>';
};

// Desenho das colunas próprias da tela (pelo tipo do catálogo); as demais usam formatarValor()
const DESENHOS = {
    codigo: (a) => `<span class="grid-numero">${escapar(a.codigo)}</span>`,
    setor: (a) => `<div class="grid-titulo">${escapar(a.descricao)}</div>${a.area_descricao ? `<div class="grid-subtitulo">Área ${escapar(a.area_descricao)}${a.area_ativo === "N" ? " (inativa)" : ""}</div>` : ""}`,
    empresa: (a) => escapar(a.empresa_nome) || '<span class="grid-subtitulo">—</span>',
    contagem: (a, c) => contagem(a[c.dado]),
    situacao: (a) => (a.ativo === "N" ? '<span class="badge badge-secondary">Inativo</span>' : '<span class="badge badge-success">Ativo</span>'),
};
const PRIORIDADE = { descricao: 1 };
const DIREITA = new Set(["moeda", "quantidade", "contagem", "numero"]);

function desenharCelula(c, a) {
    if (DESENHOS[c.tipo]) return DESENHOS[c.tipo](a, c);
    return formatarValor(c, a[c.dado]);
}

function htmlTabela(colunas) {
    return `
        <table id="datatable-setores-lista" class="table grid-padrao">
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
    $("#datatable-list-setores").html(htmlTabela(colunas));
    const selecionavel = $(".tela").data("pode-excluir") !== 0;
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    const ultima = colunas.length + 1;
    const colunaInicial = Math.max(colunas.findIndex((c) => c.coluna === "descricao"), 0) + 1;

    const tabela = $("#datatable-setores-lista").DataTable({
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
                className: DIREITA.has(c.tipo) ? "text-right text-nowrap" : ["codigo", "situacao", "sn"].includes(c.tipo) ? "text-nowrap" : "",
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
            api_get("/enderecamento_setor", params)
                .then((response) => {
                    if (response === "HTTP error: 422") toastr["warning"]("O filtro avançado tem uma condição inválida. Revise o filtro.", "Filtro avançado");
                    const lista = response && Array.isArray(response.data) ? response.data : [];
                    const total = response && response.total ? parseInt(response.total, 10) : 0;
                    callback({
                        draw: data.draw,
                        recordsTotal: total,
                        recordsFiltered: total,
                        data: lista.map((a) => [a.codigo, ...colunas.map((c) => desenharCelula(c, a)), colunaAcoes(a)]),
                    });
                    if (aoCarregar) aoCarregar(total);
                })
                .catch(() => {
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    toastr["error"]("Não foi possível carregar os setores de endereçamento. Tente novamente.");
                });
        },
    });
    return { tabela, ordenacao };
}

export { criarListagem };

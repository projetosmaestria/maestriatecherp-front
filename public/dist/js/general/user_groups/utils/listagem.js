import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";
import { botaoMaisAcoes } from "../../../helpers/acoes_registro.js";
import { itensMenu } from "./acoes.js";

/*
 * Grid de Cadastros > Colaboradores > Grupos de usuários, com as colunas escolhidas pelo usuário (catálogo em
 * GET /grid_preferencia/grupos_usuario). A versão antiga (utils/datatable.js) fica como estava.
 */

function escapar(texto) {
    return String(texto ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

const dataBr = (d) => (/^\d{4}-\d{2}-\d{2}/.test(d || "") && !String(d).startsWith("0000") ? d.slice(0, 10).split("-").reverse().join("/") : "");

function colunaAcoes(g) {
    const base = window.base_url || "";
    // Sem a permissão Alterar (407.03) o clique mostra o aviso em vez de abrir a edição; ▾ = "Mais ações" (utils/acoes.js)
    return `
        <div class="btn-group">
            <a href="${base}/general/user_groups/view/${g.codigo}" class="btn btn-sm btn-light border">Ver</a>
            <a ${linkPermitido(`${base}/general/user_groups/edit/${g.codigo}`, "alterar")} class="btn btn-sm btn-light border" title="Editar"><i class="fas fa-pen"></i></a>
            ${botaoMaisAcoes(itensMenu(g))}
        </div>`;
}

const quantidade = (qtd) => {
    const n = Number(qtd) || 0;
    return n ? `<span class="grid-numero">${n.toLocaleString("pt-BR")}</span>` : '<span class="grid-subtitulo">Nenhum</span>';
};

// Desenho das colunas próprias da tela (pelo tipo do catálogo); as demais usam formatarValor()
const DESENHOS = {
    codigo: (g) => `<span class="grid-numero">${escapar(g.codigo)}</span>`,
    grupo: (g) => {
        const cadastro = dataBr(g.data_cadastro);
        return `<div class="grid-titulo">${escapar(g.descricao)}</div>${cadastro ? `<div class="grid-subtitulo">Cadastrado em ${cadastro}</div>` : ""}`;
    },
    contagem: (g, c) => quantidade(g[c.dado]),
    situacao: (g, c) => (g[c.dado] === "N" ? '<span class="badge badge-secondary">Inativo</span>' : '<span class="badge badge-success">Ativo</span>'),
    data: (g, c) => formatarValor(c, dataBr(g[c.dado]) ? g[c.dado] : ""),
};
// Grupo, caixa de seleção e Ver/Editar são as últimas a ir para o "+" (continuam visíveis no celular)
const PRIORIDADE = { descricao: 1 };
const DIREITA = new Set(["moeda", "quantidade", "contagem", "numero"]);

function desenharCelula(c, g) {
    if (DESENHOS[c.tipo]) return DESENHOS[c.tipo](g, c);
    return formatarValor(c, g[c.dado]);
}

function htmlTabela(colunas) {
    return `
        <table id="datatable-grupos-lista" class="table grid-padrao">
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
 * Cria a grid com as colunas escolhidas (metadados de GET /grid_preferencia/grupos_usuario, na ordem).
 * Devolve { tabela, ordenacao } — ordenacao: índice da coluna -> campo de ordenação da API.
 */
function criarListagem({ getFiltros, aoCarregar, colunas }) {
    $("#datatable-list-user_groups").html(htmlTabela(colunas));
    // Sem a permissão Excluir (407.04) não há seleção na grid; o botão Remover mostra o aviso
    const selecionavel = $(".tela").data("pode-excluir") !== 0;
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    const ultima = colunas.length + 1;
    const colunaInicial = Math.max(colunas.findIndex((c) => c.coluna === "descricao"), 0) + 1;

    const tabela = $("#datatable-grupos-lista").DataTable({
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
                className: DIREITA.has(c.tipo) ? "text-right text-nowrap" : ["codigo", "data", "situacao"].includes(c.tipo) ? "text-nowrap" : "",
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

            api_get("/grupo_usuario/", params)
                .then((response) => {
                    if (response === "HTTP error: 422") toastr["warning"]("O filtro avançado tem uma condição inválida. Revise o filtro.", "Filtro avançado");
                    const lista = response && Array.isArray(response.data) ? response.data : [];
                    const total = response && response.total ? parseInt(response.total, 10) : 0;
                    callback({
                        draw: data.draw,
                        recordsTotal: total,
                        recordsFiltered: total,
                        data: lista.map((g) => [g.codigo, ...colunas.map((c) => desenharCelula(c, g)), colunaAcoes(g)]),
                    });
                    if (aoCarregar) aoCarregar(total);
                })
                .catch(() => {
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    toastr["error"]("Não foi possível carregar os grupos de usuários. Tente novamente.");
                });
        },
    });
    return { tabela, ordenacao };
}

export { criarListagem };

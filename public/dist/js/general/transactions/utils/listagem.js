import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";
import { botaoMaisAcoes } from "../../../helpers/acoes_registro.js";
import { itensMenu } from "./acoes.js";

// Tipo da transação (coluna TIPO) -> texto e cor do selo
const TIPOS = {
    V: ["Venda/Prestação", "success"],
    C: ["Compra/Aquisição", "primary"],
    D: ["Devolução", "warning"],
    T: ["Transferência", "info"],
    O: ["Outras", "secondary"],
    H: ["Conhec. de transporte", "dark"],
    L: ["Complemento", "light"],
    P: ["Permuta", "light"],
};

function escapar(texto) {
    return String(texto ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

function colunaAcoes(t) {
    const base = window.base_url || "";
    // Sem a permissão Alterar (035.03) o clique mostra o aviso em vez de abrir a edição; o Mais ações tem o Duplicar (035.02)
    return `
        <div class="btn-group">
            <a href="${base}/general/transactions/view/${t.id}" class="btn btn-sm btn-light border">Ver</a>
            <a ${linkPermitido(`${base}/general/transactions/edit/${t.id}`, "alterar")} class="btn btn-sm btn-light border" title="Editar"><i class="fas fa-pen"></i></a>
            ${botaoMaisAcoes(itensMenu(t))}
        </div>`;
}

const quantidade = (qtd) => {
    const n = Number(qtd) || 0;
    return n ? `<span class="grid-numero">${n.toLocaleString("pt-BR")}</span>` : '<span class="grid-subtitulo">Nenhum</span>';
};

// Desenho das colunas próprias da tela (pelo tipo do catálogo de GET /grid_preferencia/transacoes); as demais usam formatarValor()
const DESENHOS = {
    codigo: (t) => `<span class="grid-numero">${escapar(t.codigo)}</span><div class="grid-subtitulo">${escapar(t.empresa_nome || `Empresa ${t.filial}`)}</div>`,
    transacao: (t) => `<div class="grid-titulo">${escapar(t.nome)}</div>${t.natureza && t.natureza !== t.nome ? `<div class="grid-subtitulo">${escapar(t.natureza)}</div>` : ""}`,
    tipo: (t) => {
        const [tipo, cor] = TIPOS[t.tipo] || [t.tipo, "secondary"];
        return `<span class="badge badge-${cor} border">${escapar(tipo)}</span>`;
    },
    movimento: (t) => escapar([{ E: "Entrada", S: "Saída" }[t.ent_sai], { C: "de cliente", F: "de fornecedor" }[t.cli_for]].filter(Boolean).join(" ")) || "—",
    ativa: (t) => (t.ativa === "N" ? '<span class="badge badge-secondary">Inativa</span>' : '<span class="badge badge-success">Ativa</span>'),
    contagem: (t, c) => quantidade(t[c.dado]),
};
// Transação, caixa de seleção e Ver/Editar/Mais ações são as últimas a ir para o "+" (continuam visíveis no celular)
const PRIORIDADE = { nome: 1 };
const DIREITA = new Set(["moeda", "quantidade", "contagem", "numero"]);

function desenharCelula(c, t) {
    if (DESENHOS[c.tipo]) return DESENHOS[c.tipo](t, c);
    return formatarValor(c, t[c.dado]);
}

function htmlTabela(colunas) {
    return `
        <table id="datatable-transacoes-lista" class="table grid-padrao">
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
 * Cria a grid com as colunas escolhidas (metadados de GET /grid_preferencia/transacoes, na ordem).
 * Devolve { tabela, ordenacao } — ordenacao: índice da coluna -> campo de ordenação da API.
 */
function criarListagem({ getFiltros, aoCarregar, colunas }) {
    $("#datatable-list-transactions").html(htmlTabela(colunas));
    // Sem a permissão Excluir (035.04) não há seleção na grid; o botão Remover mostra o aviso
    const selecionavel = $(".tela").data("pode-excluir") !== 0;
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    const ultima = colunas.length + 1;
    const colunaInicial = Math.max(colunas.findIndex((c) => c.coluna === "nome"), 0) + 1;

    const tabela = $("#datatable-transacoes-lista").DataTable({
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
                className: DIREITA.has(c.tipo) ? "text-right text-nowrap" : ["codigo", "tipo", "ativa"].includes(c.tipo) ? "text-nowrap" : "",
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

            api_get("/transacoes/", params)
                .then((response) => {
                    if (response === "HTTP error: 422") toastr["warning"]("O filtro avançado tem uma condição inválida. Revise o filtro.", "Filtro avançado");
                    const lista = response && Array.isArray(response.data) ? response.data : [];
                    const total = response && response.total ? parseInt(response.total, 10) : 0;
                    callback({
                        draw: data.draw,
                        recordsTotal: total,
                        recordsFiltered: total,
                        data: lista.map((t) => [t.id, ...colunas.map((c) => desenharCelula(c, t)), colunaAcoes(t)]),
                    });
                    if (aoCarregar) aoCarregar(total);
                })
                .catch(() => {
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    toastr["error"]("Não foi possível carregar as transações. Tente novamente.");
                });
        },
    });
    return { tabela, ordenacao };
}

export { criarListagem, TIPOS };

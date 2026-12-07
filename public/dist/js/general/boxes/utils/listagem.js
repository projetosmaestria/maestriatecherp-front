import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";
import { botaoMaisAcoes, escapar } from "../../../helpers/acoes_registro.js";
import { menuAcoes } from "./acoes.js";

/*
 * Grid de Vendas > Cadastros > Caixas / carrinhos, com as colunas escolhidas pelo usuário
 * (GET /grid_preferencia/caixas_carrinhos). Por padrão em ordem de código.
 */

// Situação gravada em caixa_carrinho (L/U/M/AC) -> texto e cor do selo
const SITUACOES = {
    L: ["Livre", "success"],
    U: ["Em uso", "primary"],
    M: ["Manutenção", "warning"],
    AC: ["Aguardando conferência", "info"],
};

// Linhas carregadas (prévia e Mais ações leem daqui)
export const registros = new Map();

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

function seloSituacao(situacao) {
    const [texto, cor] = SITUACOES[situacao] || [situacao || "—", "secondary"];
    return `<span class="badge badge-${cor}">${escapar(texto)}</span>`;
}

const nomeUsuario = (u) => (u ? u.apelido || u.nome || "" : "");

function colunaUso(c) {
    if (!c.usuario_atual && !c.pedido_atual_id) return '<span class="grid-subtitulo">—</span>';
    return `<div class="grid-titulo">${escapar(nomeUsuario(c.usuario_atual) || "—")}</div>${c.pedido_atual_id ? `<div class="grid-subtitulo">Pedido ${escapar(c.pedido_atual_id)}</div>` : ""}`;
}

function colunaAcoes(c) {
    const base = window.base_url || "";
    return `
        <div class="btn-group">
            <a href="${base}/general/boxes/view/${c.id}" class="btn btn-sm btn-light border">Ver</a>
            ${botaoMaisAcoes(menuAcoes(c))}
        </div>`;
}

// Desenho das colunas próprias da tela (pelo tipo do catálogo); as demais usam formatarValor()
const DESENHOS = {
    codigo: (c) => `<span class="grid-numero">${escapar(c.codigo)}</span>`,
    caixa: (c) => `<div class="grid-titulo">${escapar(c.nome)}</div><div class="grid-subtitulo">${escapar(c.empresa_nome || `Empresa ${c.empresa_id}`)}</div>`,
    situacao: (c) => seloSituacao(c.situacao),
    uso: (c) => colunaUso(c),
    ativo: (c) => (c.ativo === "S" ? '<span class="badge badge-success">Ativo</span>' : '<span class="badge badge-secondary">Inativo</span>'),
};
// Colunas principais são as últimas a ir para o "+"; as demais seguem a ordem escolhida (prioridadeColuna)
const PRIORIDADE = { nome: 1, codigo: 4, situacao: 5, uso: 6 };
const DIREITA = new Set(["moeda", "quantidade"]);

function desenharCelula(col, c) {
    if (DESENHOS[col.tipo]) return DESENHOS[col.tipo](c, col);
    return formatarValor(col, col.dado ? c[col.dado] : c[`col_${col.coluna}`]);
}

function htmlTabela(colunas) {
    return `
        <table id="datatable-caixas-lista" class="table grid-padrao">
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
 * Cria a grid com as colunas escolhidas (metadados de GET /grid_preferencia/caixas_carrinhos, na ordem).
 * Devolve { tabela, ordenacao } — ordenacao: índice da coluna -> campo de ordenação da API.
 */
function criarListagem({ getFiltros, aoCarregar, colunas }) {
    $("#datatable-list-boxes").html(htmlTabela(colunas));
    const selecionavel = $(".tela").data("pode-excluir") !== 0;
    const ordenacao = {};
    colunas.forEach((c, i) => { ordenacao[i + 1] = c.ordem || c.coluna; });
    const ultima = colunas.length + 1;
    // Ordem inicial: pelo código (ou pelo nome, se o código não estiver na grid)
    const indice = (chave) => colunas.findIndex((c) => c.coluna === chave);
    const colunaInicial = (indice("codigo") >= 0 ? indice("codigo") : Math.max(indice("nome"), 0)) + 1;

    const tabela = $("#datatable-caixas-lista").DataTable({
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
                orderable: c.ordem !== false,
                responsivePriority: prioridadeColuna(PRIORIDADE, c, i),
                className: DIREITA.has(c.tipo) ? "text-right text-nowrap" : ["numero", "data", "codigo", "situacao", "ativo"].includes(c.tipo) ? "text-nowrap" : "",
            })),
            { targets: ultima, orderable: false, responsivePriority: 2, className: "text-right text-nowrap" },
        ],
        select: { style: "multi", selector: "td:first-child" },
        ajax: (data, callback) => {
            const ordem = data.order && data.order[0] ? data.order[0] : { column: colunaInicial, dir: "asc" };
            const params = {
                offset: data.start,
                limit: data.length,
                ordem: JSON.stringify([{ campo: ordenacao[ordem.column] || "codigo", ordem: ordem.dir }]),
                colunas: colunas.map((c) => c.coluna).join(","),
                ...getFiltros(),
            };

            api_get("/caixa_carrinho", params)
                .then((response) => {
                    const lista = response && Array.isArray(response.data) ? response.data : [];
                    const total = response && response.total ? parseInt(response.total, 10) : 0;
                    lista.forEach((c) => registros.set(String(c.id), c));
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
                    toastr["error"]("Não foi possível carregar os caixas/carrinhos. Tente novamente.");
                });
        },
    });
    return { tabela, ordenacao };
}

export { criarListagem, carregarEmpresas, seloSituacao, nomeUsuario, SITUACOES };

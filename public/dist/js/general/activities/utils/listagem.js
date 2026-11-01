import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";

// Profissão sem CNAE: o desktop grava 0000-0/00
const SEM_CNAE = "0000-0/00";

function escapar(texto) {
    return String(texto ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

const temCnae = (cnae) => !!cnae && String(cnae).trim() !== "" && cnae !== SEM_CNAE;

function colunaAcoes(r) {
    const base = window.base_url || "";
    // Sem a permissão Alterar (005.03) o clique mostra o aviso em vez de abrir a tela
    const editar = `<a ${linkPermitido(`${base}/general/activities/edit/${r.codigo}`, "alterar")} class="btn btn-sm btn-light border" title="Editar"><i class="fas fa-pen"></i></a>`;
    return `
        <div class="btn-group">
            <a href="${base}/general/activities/view/${r.codigo}" class="btn btn-sm btn-light border">Ver</a>
            ${editar}
        </div>`;
}

// Desenho das colunas próprias da tela (pelo tipo do catálogo); as demais usam formatarValor()
const DESENHOS = {
    atividade: (r) => `<div class="grid-titulo">${escapar(r.nome)}</div>${temCnae(r.cnae) ? "" : '<div class="grid-subtitulo">Profissão (sem CNAE)</div>'}`,
    cnae: (r) => (temCnae(r.cnae) ? `<span class="grid-numero">${escapar(r.cnae)}</span>` : '<span class="grid-subtitulo">—</span>'),
    situacao: (r) => (r.ativo === "N" ? '<span class="badge badge-secondary">Inativa</span>' : '<span class="badge badge-success">Ativa</span>'),
};
// Colunas principais (1 a 3) são as últimas a ir para o "+"; as demais seguem a ordem escolhida (prioridadeColuna)
const PRIORIDADE = { nome: 1, cnae: 4, qtd_clientes: 5, ativo: 6, codigo: 7 };
const DIREITA = new Set(["moeda", "quantidade"]);

function desenharCelula(c, r) {
    if (c.coluna === "codigo") return `<span class="grid-numero">${escapar(r.codigo)}</span>`;
    if (c.coluna === "qtd_clientes") return `<span class="grid-numero">${Number(r.qtd_clientes) || 0}</span>`;
    if (DESENHOS[c.tipo]) return DESENHOS[c.tipo](r);
    return formatarValor(c, r[c.dado]);
}

function htmlTabela(colunas) {
    return `
        <table id="datatable-atividades-lista" class="table grid-padrao">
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
 * Cria a grid com as colunas escolhidas (metadados de GET /grid_preferencia/atividades, na ordem).
 * Devolve { tabela, ordenacao } — ordenacao: índice da coluna -> campo de ordenação da API.
 */
function criarListagem({ getFiltros, aoCarregar, colunas }) {
    $("#grid-atividades").html(htmlTabela(colunas));
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    const ultima = colunas.length + 1;
    const inicial = colunas.findIndex((c) => c.coluna === "nome") + 1 || 1;

    // Caixa de seleção sempre visível (padrão de telas); sem a permissão Excluir o botão Remover mostra o aviso
    // Só a resposta do último pedido vale (troca rápida de filtros não deixa contagem/linhas antigas)
    let ultimoPedido = 0;
    const tabela = $("#datatable-atividades-lista").DataTable({
        responsive: true,
        autoWidth: false,
        processing: true,
        serverSide: true,
        searching: false,
        pageLength: 25,
        lengthMenu: [[10, 25, 50, 100], [10, 25, 50, 100]],
        order: [[inicial, "asc"]],
        language: IDIOMA_DATATABLE,
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: [
            { targets: 0, orderable: false, checkboxes: { selectRow: true }, responsivePriority: 3 },
            ...colunas.map((c, i) => ({
                targets: i + 1,
                orderable: !!c.ordem,
                responsivePriority: prioridadeColuna(PRIORIDADE, c, i),
                className: DIREITA.has(c.tipo) ? "text-right text-nowrap" : c.tipo === "data" || c.tipo === "cnae" ? "text-nowrap" : "",
            })),
            { targets: ultima, orderable: false, responsivePriority: 2, className: "text-right text-nowrap" },
        ],
        select: { style: "multi", selector: "td:first-child" },
        ajax: (data, callback) => {
            const pedido = ++ultimoPedido;
            const ordem = data.order && data.order[0] ? data.order[0] : { column: inicial, dir: "asc" };
            const params = {
                offset: data.start,
                limit: data.length,
                ordem: JSON.stringify([{ campo: ordenacao[ordem.column] || "nome", ordem: ordem.dir }]),
                colunas: colunas.map((c) => c.coluna).join(","),
                ...getFiltros(),
            };

            api_get("/atividade/", params)
                .then((response) => {
                    if (pedido !== ultimoPedido) return; // resposta de um filtro anterior: a grid já pediu de novo
                    const lista = response && Array.isArray(response.data) ? response.data : [];
                    const total = response && response.total ? parseInt(response.total, 10) : 0;
                    callback({
                        draw: data.draw,
                        recordsTotal: total,
                        recordsFiltered: total,
                        data: lista.map((r) => [r.codigo, ...colunas.map((c) => desenharCelula(c, r)), colunaAcoes(r)]),
                    });
                    if (aoCarregar) aoCarregar(total);
                })
                .catch(() => {
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    toastr["error"]("Não foi possível carregar as atividades e profissões. Tente novamente.");
                });
        },
    });
    return { tabela, ordenacao };
}

export { criarListagem, escapar, temCnae, SEM_CNAE };

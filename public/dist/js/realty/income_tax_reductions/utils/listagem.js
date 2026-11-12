import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";

function escapar(texto) {
    return String(texto ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

const dataBr = (iso) => (iso && /^\d{4}-\d{2}-\d{2}/.test(iso) ? iso.slice(0, 10).split("-").reverse().join("/") : "—");
const indice = (v) => Number(v || 0).toLocaleString("pt-BR", { minimumFractionDigits: 6, maximumFractionDigits: 6 });

export const SELOS_SITUACAO = {
    V: '<span class="badge badge-success">Vigente</span>',
    F: '<span class="badge badge-info">Futura</span>',
    E: '<span class="badge badge-light border">Encerrada</span>',
};

function colunaAcoes(t) {
    const base = window.base_url || "";
    // Sem a permissão Alterar (447.03) / Novo (447.02) o clique mostra o aviso em vez de abrir a tela
    const editar = `<a ${linkPermitido(`${base}/realty/income_tax_reductions/edit/${t.codigo}`, "alterar")} class="btn btn-sm btn-light border" title="Editar"><i class="fas fa-pen"></i></a>`;
    const duplicar = `<a ${linkPermitido(`${base}/realty/income_tax_reductions/create?origem=${encodeURIComponent(t.codigo)}`, "novo")} class="btn btn-sm btn-light border" title="Duplicar: nova tabela com estes valores"><i class="fas fa-copy"></i></a>`;
    return `
        <div class="btn-group">
            <a href="${base}/realty/income_tax_reductions/view/${t.codigo}" class="btn btn-sm btn-light border">Ver</a>
            ${editar}
            ${duplicar}
        </div>`;
}

// Desenho das colunas próprias da tela (pelo tipo do catálogo de GET /grid_preferencia/tabelas_reducao); as demais usam formatarValor()
const DESENHOS = {
    codigo: (t) => `<span class="grid-numero">${escapar(t.codigo)}</span>`,
    vigencia: (t) => `<div class="grid-titulo">${dataBr(t.data_vigencia_inicial)} a ${dataBr(t.data_vigencia_final)}</div><div class="grid-subtitulo">Tabela ${escapar(t.codigo)}</div>`,
    situacao_vigencia: (t) => SELOS_SITUACAO[t.situacao] || escapar(t.situacao_nome),
    indice: (t, c) => `<span class="grid-numero">${indice(t[c.dado])}</span>`,
    contagem: (t, c) => (Number(t[c.dado]) ? `<span class="grid-numero">${Number(t[c.dado]).toLocaleString("pt-BR")}</span>` : '<span class="grid-subtitulo text-danger">Nenhuma</span>'),
};
// Colunas principais (1 a 3) são as últimas a ir para o "+"; as demais seguem a ordem escolhida (prioridadeColuna)
const PRIORIDADE = { vigencia: 1, situacao: 2 };
const DIREITA = new Set(["moeda", "quantidade", "contagem", "indice"]);

function desenharCelula(c, t) {
    if (DESENHOS[c.tipo]) return DESENHOS[c.tipo](t, c);
    return formatarValor(c, t[c.dado]);
}

function htmlTabela(colunas) {
    return `
        <table id="datatable-tabelas-reducao-lista" class="table grid-padrao">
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
 * Cria a grid com as colunas escolhidas (metadados de GET /grid_preferencia/tabelas_reducao, na ordem).
 * Devolve { tabela, ordenacao } — ordenacao: índice da coluna -> campo de ordenação da API.
 */
function criarListagem({ getFiltros, aoCarregar, colunas }) {
    $("#datatable-list-income_tax_reductions").html(htmlTabela(colunas));
    const selecionavel = $(".tela").data("pode-excluir") !== 0;
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    const ultima = colunas.length + 1;
    // Ordem inicial: vigência mais recente primeiro
    const colunaInicial = Math.max(colunas.findIndex((c) => c.coluna === "vigencia"), 0) + 1;

    const tabela = $("#datatable-tabelas-reducao-lista").DataTable({
        responsive: true,
        autoWidth: false,
        processing: true,
        serverSide: true,
        searching: false,
        pageLength: 25,
        lengthMenu: [[10, 25, 50, 100], [10, 25, 50, 100]],
        order: [[colunaInicial, "desc"]],
        language: IDIOMA_DATATABLE,
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: [
            { targets: 0, orderable: false, checkboxes: { selectRow: true }, visible: selecionavel, responsivePriority: 3 },
            ...colunas.map((c, i) => ({
                targets: i + 1,
                orderable: !!c.ordem,
                responsivePriority: prioridadeColuna(PRIORIDADE, c, i),
                className: DIREITA.has(c.tipo) ? "text-right text-nowrap" : ["codigo", "data", "vigencia", "situacao_vigencia"].includes(c.tipo) ? "text-nowrap" : "",
            })),
            { targets: ultima, orderable: false, responsivePriority: 2, className: "text-right text-nowrap" },
        ],
        select: { style: "multi", selector: "td:first-child" },
        ajax: (data, callback) => {
            const ordem = data.order && data.order[0] ? data.order[0] : { column: colunaInicial, dir: "desc" };
            const params = {
                offset: data.start,
                limit: data.length,
                ordem: JSON.stringify([{ campo: ordenacao[ordem.column] || "vigencia_inicial", ordem: ordem.dir }]),
                colunas: colunas.map((c) => c.coluna).join(","),
                ...getFiltros(),
            };

            api_get("/tabela_reducao/", params)
                .then((response) => {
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
                    toastr["error"]("Não foi possível carregar as tabelas de redução do IR. Tente novamente.");
                });
        },
    });
    return { tabela, ordenacao };
}

export { criarListagem };

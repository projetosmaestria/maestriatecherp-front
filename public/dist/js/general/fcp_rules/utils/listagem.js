import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";

// 409 na listagem: banco da empresa sem a tabela de regras de FCP
const AVISO_SEM_TABELA = "O banco desta empresa não tem o cadastro de regras de FCP. Atualize o banco pelo SAX desktop e tente de novo.";
let avisouSemTabela = false;

function escapar(texto) {
    return String(texto ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

function colunaAcoes(r) {
    const base = window.base_url || "";
    // Sem a permissão (391.03 / 391.02) o clique mostra o aviso em vez de abrir a tela
    const editar = `<a ${linkPermitido(`${base}/general/fcp_rules/edit/${r.codigo}`, "alterar")} class="btn btn-sm btn-light border" title="Editar"><i class="fas fa-pen"></i></a>`;
    const duplicar = `<a ${linkPermitido(`${base}/general/fcp_rules/duplicate/${r.codigo}`, "novo")} class="btn btn-sm btn-light border" title="Duplicar (nova regra a partir desta)"><i class="fas fa-copy"></i></a>`;
    return `
        <div class="btn-group">
            <a href="${base}/general/fcp_rules/view/${r.codigo}" class="btn btn-sm btn-light border">Ver</a>
            ${editar}
            ${duplicar}
        </div>`;
}

// Selos de prioridade, como as cores do desktop: específica (1) antes da condicional (2) e da geral (3)
const TIPOS_ITEM = { C: "classificações fiscais", G: "grupos", P: "produtos" };
function selosAplicacao(r) {
    if (r.aplic_prod === "E") return `<div><span class="badge badge-info">Específica: ${TIPOS_ITEM[r.subaplic_prod] || "itens"}</span></div>`;
    if (r.aplic_prod === "C") return '<div><span class="badge badge-warning">Condicional</span></div>';
    return '<div><span class="badge badge-light border">Geral</span></div>';
}

// Desenho das colunas próprias da tela (pelo tipo do catálogo de GET /grid_preferencia/regras_fcp); as demais usam formatarValor()
const DESENHOS = {
    codigo: (r) => `<span class="grid-numero">${escapar(r.codigo)}</span>`,
    regra: (r) => `<div class="grid-titulo">${escapar(r.descricao)}</div>${selosAplicacao(r)}`,
    contagem: (r, c) => `<span class="grid-numero">${Number(r[c.dado] || 0).toLocaleString("pt-BR")}</span>`,
};
// Colunas principais (1 a 3) são as últimas a ir para o "+"; as demais seguem a ordem escolhida (prioridadeColuna)
const PRIORIDADE = { descricao: 1, aliquota: 3 };
const DIREITA = new Set(["moeda", "quantidade", "numero", "contagem"]);

function desenharCelula(c, r) {
    if (DESENHOS[c.tipo]) return DESENHOS[c.tipo](r, c);
    if (c.coluna === "aliquota") {
        return `<span class="grid-numero">${Number(r.aliquota || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>`;
    }
    return formatarValor(c, r[c.dado]);
}

function htmlTabela(colunas) {
    return `
        <table id="datatable-regras-fcp-lista" class="table grid-padrao">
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
 * Cria a grid com as colunas escolhidas (metadados de GET /grid_preferencia/regras_fcp, na ordem).
 * Sem ordenação escolhida, a API devolve na prioridade do SAX desktop (específicas antes das gerais).
 * Devolve { tabela, ordenacao } — ordenacao: índice da coluna -> campo de ordenação da API.
 */
function criarListagem({ getFiltros, aoCarregar, colunas }) {
    $("#datatable-list-fcp_rules").html(htmlTabela(colunas));
    const selecionavel = $(".tela").data("pode-excluir") !== 0;
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    const ultima = colunas.length + 1;

    const tabela = $("#datatable-regras-fcp-lista").DataTable({
        responsive: true,
        autoWidth: false,
        processing: true,
        serverSide: true,
        searching: false,
        pageLength: 25,
        lengthMenu: [[10, 25, 50, 100], [10, 25, 50, 100]],
        order: [],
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
            const ordem = data.order && data.order[0];
            const params = {
                offset: data.start,
                limit: data.length,
                colunas: colunas.map((c) => c.coluna).join(","),
                ...getFiltros(),
            };
            if (ordem && ordenacao[ordem.column]) params.ordem = JSON.stringify([{ campo: ordenacao[ordem.column], ordem: ordem.dir }]);

            api_get("/regra_fcp/", params)
                .then((response) => {
                    if (response === "HTTP error: 409" && !avisouSemTabela) {
                        avisouSemTabela = true;
                        toastr["warning"](AVISO_SEM_TABELA, "Regras de FCP", { timeOut: 0, extendedTimeOut: 0 });
                    }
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
                    toastr["error"]("Não foi possível carregar as regras de FCP. Tente novamente.");
                });
        },
    });
    return { tabela, ordenacao };
}

export { criarListagem };

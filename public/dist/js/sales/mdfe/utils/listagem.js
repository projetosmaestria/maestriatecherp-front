import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";
import { botaoMaisAcoes } from "../../../helpers/acoes_registro.js";
import { menuAcoes } from "./acoes.js";

// 409 na listagem: banco da empresa sem o MDF-e
const AVISO_SEM_TABELA = "O banco desta empresa não tem o MDF-e. Atualize o banco pelo SAX desktop e tente de novo.";
let avisouSemTabela = false;

// Cor do selo de cada situação (cad_mdfe.situacao_mdfe)
const CORES = { N: "secondary", P: "warning", T: "info", R: "danger", A: "success", E: "primary", D: "dark", C: "dark" };

function escapar(texto) {
    return String(texto ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

function colunaAcoes(m) {
    const base = window.base_url || "";
    const ver = `<a href="${base}/sales/mdfe/view/${m.codigo}" class="btn btn-sm btn-light border">Ver</a>`;
    // Alterar: só o MDF-e não transmitido ou rejeitado, sem protocolo (a mesma regra da exclusão); no celular fica no "Mais ações"
    const alterar = m.pode_excluir
        ? `<a href="${base}/sales/mdfe/edit/${m.codigo}" class="btn btn-sm btn-light border d-none d-md-inline-flex" title="Alterar" aria-label="Alterar o MDF-e ${escapar(m.numero)}"><i class="fas fa-pen"></i></a>` : "";
    return `<div class="btn-group">${ver}${alterar}${botaoMaisAcoes(menuAcoes(m))}</div>`;
}

/** Selo da situação; MDF-e encerrado e depois cancelado mostra os dois. */
export function seloSituacao(situacao, nome, cancelada) {
    const selo = `<span class="badge badge-${CORES[situacao] || "secondary"}">${escapar(nome)}</span>`;
    return cancelada && situacao !== "C" ? `${selo} <span class="badge badge-dark">Cancelado</span>` : selo;
}

// Desenho das colunas próprias da tela (pelo tipo do catálogo de GET /grid_preferencia/mdfe); as demais usam formatarValor()
const DESENHOS = {
    codigo: (m) => `<span class="grid-numero">${escapar(m.codigo)}</span>`,
    mdfe: (m) => `<div class="grid-titulo">${escapar(m.serie_nome || "")} ${escapar(m.serie ? `série ${m.serie}` : "")} nº ${escapar(m.numero)}</div>
        ${m.erro_gravacao === "S" ? '<div class="text-danger small">Erro na gravação: exclua e refaça o MDF-e</div>' : ""}`,
    situacao: (m) => seloSituacao(m.situacao, m.situacao_nome, m.cancelada === "S"),
    chave: (m, c) => `<span class="text-monospace small">${escapar(m[c.dado])}</span>`,
};
// Colunas principais (1 a 3) são as últimas a ir para o "+"; as demais seguem a ordem escolhida (prioridadeColuna)
const PRIORIDADE = { numero: 1, situacao: 2, data_emissao: 3 };
const DIREITA = new Set(["moeda", "quantidade", "numero"]);

function desenharCelula(c, m) {
    if (DESENHOS[c.tipo]) return DESENHOS[c.tipo](m, c);
    return formatarValor(c, m[c.dado]);
}

function htmlTabela(colunas) {
    return `
        <table id="datatable-mdfe-lista" class="table grid-padrao">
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
 * Cria a grid com as colunas escolhidas (metadados de GET /grid_preferencia/mdfe, na ordem).
 * Devolve { tabela, ordenacao } — ordenacao: índice da coluna -> campo de ordenação da API.
 */
function criarListagem({ getFiltros, aoCarregar, colunas }) {
    $("#datatable-list-mdfe").html(htmlTabela(colunas));
    const selecionavel = $(".tela").data("pode-excluir") !== 0;
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    const ultima = colunas.length + 1;
    // Ordem inicial: emissão mais recente primeiro, como o desktop
    const indiceEmissao = colunas.findIndex((c) => c.coluna === "data_emissao");
    const colunaInicial = (indiceEmissao >= 0 ? indiceEmissao : Math.max(colunas.findIndex((c) => c.coluna === "numero"), 0)) + 1;

    const tabela = $("#datatable-mdfe-lista").DataTable({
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
                className: DIREITA.has(c.tipo) ? "text-right text-nowrap" : ["codigo", "data", "situacao"].includes(c.tipo) ? "text-nowrap" : "",
            })),
            { targets: ultima, orderable: false, responsivePriority: 2, className: "text-right text-nowrap" },
        ],
        select: { style: "multi", selector: "td:first-child" },
        ajax: (data, callback) => {
            const ordem = data.order && data.order[0] ? data.order[0] : { column: colunaInicial, dir: "desc" };
            const params = {
                offset: data.start,
                limit: data.length,
                ordem: JSON.stringify([{ campo: ordenacao[ordem.column] || "data_emissao", ordem: ordem.dir }]),
                colunas: colunas.map((c) => c.coluna).join(","),
                ...getFiltros(),
            };

            api_get("/mdfe/", params)
                .then((response) => {
                    if (response === "HTTP error: 409" && !avisouSemTabela) {
                        avisouSemTabela = true;
                        toastr["warning"](AVISO_SEM_TABELA, "MDF-e", { timeOut: 0, extendedTimeOut: 0 });
                    }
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
                    toastr["error"]("Não foi possível carregar os MDF-e. Tente novamente.");
                });
        },
    });
    return { tabela, ordenacao };
}

export { criarListagem };

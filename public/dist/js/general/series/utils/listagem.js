import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";
import { botaoMaisAcoes } from "../../../helpers/acoes_registro.js";
import { itensMenu } from "./inutilizar.js";

// 409 na listagem: banco da empresa desatualizado para o cadastro de séries
const AVISO_BANCO = "O banco desta empresa está desatualizado para o cadastro de séries. Atualize o banco pelo SAX desktop e tente de novo.";
let avisouBanco = false;

function escapar(texto) {
    return String(texto ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

function colunaAcoes(s) {
    const base = window.base_url || "";
    // Sem a permissão Alterar (037.03) o clique mostra o aviso em vez de abrir a edição
    const editar = `<a ${linkPermitido(`${base}/general/series/edit/${s.codigo}`, "alterar")} class="btn btn-sm btn-light border" title="Editar"><i class="fas fa-pen"></i></a>`;
    return `
        <div class="btn-group">
            <a href="${base}/general/series/view/${s.codigo}" class="btn btn-sm btn-light border">Ver</a>
            ${editar}
            ${botaoMaisAcoes(itensMenu(s))}
        </div>`;
}

// Desenho das colunas próprias da tela (pelo tipo do catálogo de GET /grid_preferencia/series); as demais usam formatarValor()
const DESENHOS = {
    codigo: (s) => `<span class="grid-numero">${escapar(s.codigo)}</span>`,
    serie: (s) => `<div class="grid-titulo">${escapar(s.nome)}</div><div class="grid-subtitulo">Série ${escapar(s.serie)}</div>`,
    modelo: (s) => `<div>${escapar(s.mod_sintegra)}${s.modelo && s.modelo !== s.mod_sintegra ? ` <span class="grid-subtitulo">(${escapar(s.modelo)})</span>` : ""}</div>
        <div class="grid-subtitulo">${escapar(s.modelo_nome)}</div>`,
};
// Colunas principais (1 a 3) são as últimas a ir para o "+"; as demais seguem a ordem escolhida (prioridadeColuna)
const PRIORIDADE = { nome: 1, modelo: 2, ult_nf: 3 };
const DIREITA = new Set(["moeda", "quantidade", "numero"]);

function desenharCelula(c, s) {
    if (DESENHOS[c.tipo]) return DESENHOS[c.tipo](s, c);
    return formatarValor(c, s[c.dado]);
}

function htmlTabela(colunas) {
    return `
        <table id="datatable-series-lista" class="table grid-padrao">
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
 * Cria a grid com as colunas escolhidas (metadados de GET /grid_preferencia/series, na ordem).
 * Devolve { tabela, ordenacao } — ordenacao: índice da coluna -> campo de ordenação da API.
 */
function criarListagem({ getFiltros, aoCarregar, colunas }) {
    $("#datatable-list-series").html(htmlTabela(colunas));
    const selecionavel = $(".tela").data("pode-excluir") !== 0;
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    const ultima = colunas.length + 1;
    // Ordem inicial: empresa e nome, como o desktop
    const colunaEmpresa = colunas.findIndex((c) => c.coluna === "empresa");
    const colunaInicial = (colunaEmpresa >= 0 ? colunaEmpresa : Math.max(colunas.findIndex((c) => c.coluna === "nome"), 0)) + 1;

    const tabela = $("#datatable-series-lista").DataTable({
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
                ordem: JSON.stringify([{ campo: ordenacao[ordem.column] || "empresa", ordem: ordem.dir }]),
                colunas: colunas.map((c) => c.coluna).join(","),
                ...getFiltros(),
            };

            api_get("/serie/cadastro", params)
                .then((response) => {
                    if (response === "HTTP error: 409" && !avisouBanco) {
                        avisouBanco = true;
                        toastr["warning"](AVISO_BANCO, "Séries", { timeOut: 0, extendedTimeOut: 0 });
                    }
                    const lista = response && Array.isArray(response.data) ? response.data : [];
                    const total = response && response.total ? parseInt(response.total, 10) : 0;
                    callback({
                        draw: data.draw,
                        recordsTotal: total,
                        recordsFiltered: total,
                        data: lista.map((s) => [s.codigo, ...colunas.map((c) => desenharCelula(c, s)), colunaAcoes(s)]),
                    });
                    if (aoCarregar) aoCarregar(total);
                })
                .catch(() => {
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    toastr["error"]("Não foi possível carregar as séries. Tente novamente.");
                });
        },
    });
    return { tabela, ordenacao };
}

export { criarListagem };

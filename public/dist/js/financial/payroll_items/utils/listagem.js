import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";
import { escapar, seloTipo, alertaConflito } from "./evento.js";

const AVISO_SEM_TABELA = "O banco desta empresa não tem o cadastro de vencimentos/descontos. Atualize o banco pelo SAX desktop e tente de novo.";
let avisouSemTabela = false;

function quantidade(qtd) {
    const n = Number(qtd) || 0;
    return n ? `<span class="grid-numero">${n.toLocaleString("pt-BR")}</span>` : '<span class="grid-subtitulo">Nenhum</span>';
}

/** Códigos nos sistemas de folha (a sub-grid "Referências" do desktop), um por linha. */
function codigosSistemas(referencias) {
    if (!referencias || !referencias.length) return '<span class="grid-subtitulo">Nenhum</span>';
    return referencias.map((r) => `<div class="text-nowrap">
            <span class="badge badge-light border">${escapar(r.sistema_nome || "Sistema " + r.sistema)}</span>
            <span class="grid-numero">${escapar(r.codigo)}</span>
            <span class="grid-subtitulo">${escapar(r.descricao)}</span>${alertaConflito(r.outros)}
        </div>`).join("");
}

function colunaAcoes(e) {
    const base = window.base_url || "";
    // Sem a permissão Alterar (139.03) o clique mostra o aviso em vez de abrir a edição
    const editar = `<a ${linkPermitido(`${base}/financial/payroll_items/edit/${e.codigo}`, "alterar")} class="btn btn-sm btn-light border" title="Editar"><i class="fas fa-pen"></i></a>`;
    return `
        <div class="btn-group">
            <a href="${base}/financial/payroll_items/view/${e.codigo}" class="btn btn-sm btn-light border">Ver</a>
            ${editar}
        </div>`;
}

// Desenho das colunas próprias da tela (pelo tipo do catálogo de GET /grid_preferencia/vencimentos_descontos)
const DESENHOS = {
    codigo: (e) => `<span class="grid-numero">${escapar(e.codigo)}</span>`,
    evento: (e) => `<div class="grid-titulo${e.tipo === "D" ? " text-danger" : ""}">${escapar(e.descricao)}</div>`,
    tipo: (e) => seloTipo(e.tipo),
    sistemas: (e) => codigosSistemas(e.referencias),
    contagem: (e, c) => quantidade(e[c.dado]),
    alerta: (e, c) => (e[c.dado] === "S"
        ? '<span class="badge badge-warning"><i class="fas fa-exclamation-triangle mr-1" aria-hidden="true"></i>Repetido</span>'
        : '<span class="grid-subtitulo">Não</span>'),
};
// Colunas principais são as últimas a ir para o "+"; as demais seguem a ordem escolhida (prioridadeColuna).
// O tipo vai cedo para o "+" no celular: a descrição dos descontos já aparece em vermelho
const PRIORIDADE = { descricao: 1, sistemas: 4 };
const DIREITA = new Set(["moeda", "quantidade", "contagem"]);

function desenharCelula(c, e) {
    if (DESENHOS[c.tipo]) return DESENHOS[c.tipo](e, c);
    return formatarValor(c, e[c.dado]);
}

function htmlTabela(colunas) {
    return `
        <table id="datatable-vencimentos-lista" class="table grid-padrao">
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
 * Cria a grid com as colunas escolhidas (metadados de GET /grid_preferencia/vencimentos_descontos, na ordem).
 * Devolve { tabela, ordenacao } — ordenacao: índice da coluna -> campo de ordenação da API.
 * aoCarregar(total, resumo) recebe o resumo por tipo da API.
 */
function criarListagem({ getFiltros, aoCarregar, colunas }) {
    $("#datatable-list-payroll-items").html(htmlTabela(colunas));
    const selecionavel = $(".tela").data("pode-excluir") !== 0;
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    const ultima = colunas.length + 1;
    // Ordem inicial: pela descrição, como o desktop
    const colunaInicial = Math.max(colunas.findIndex((c) => c.coluna === "descricao"), 0) + 1;

    const tabela = $("#datatable-vencimentos-lista").DataTable({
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
                className: DIREITA.has(c.tipo) ? "text-right text-nowrap" : ["codigo", "tipo", "alerta"].includes(c.tipo) ? "text-nowrap" : "",
            })),
            { targets: ultima, orderable: false, responsivePriority: 2, className: "text-right text-nowrap" },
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

            api_get("/vencimento_desconto/", params)
                .then((response) => {
                    // 409: o banco da empresa não tem a tabela cad_venc_desc (desktop desatualizado)
                    if (response === "HTTP error: 409" && !avisouSemTabela) {
                        avisouSemTabela = true;
                        toastr["warning"](AVISO_SEM_TABELA, "Vencimentos/descontos", { timeOut: 0, extendedTimeOut: 0 });
                    }
                    const lista = response && Array.isArray(response.data) ? response.data : [];
                    const total = response && response.total ? parseInt(response.total, 10) : 0;
                    callback({
                        draw: data.draw,
                        recordsTotal: total,
                        recordsFiltered: total,
                        data: lista.map((e) => [e.codigo, ...colunas.map((c) => desenharCelula(c, e)), colunaAcoes(e)]),
                    });
                    if (aoCarregar) aoCarregar(total, response && response.resumo);
                })
                .catch(() => {
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    toastr["error"]("Não foi possível carregar os vencimentos/descontos. Tente novamente.");
                });
        },
    });
    return { tabela, ordenacao };
}

export { criarListagem };

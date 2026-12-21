import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";
import { botaoMaisAcoes, escapar } from "../../../helpers/acoes_registro.js";
import { menuAcoes } from "./acoes.js";

/* Grid de Créditos de CBS/IBS, com as colunas escolhidas pelo usuário (GET /grid_preferencia/creditos_ibscbs). */

export const registros = new Map();

const COR_SITUACAO = {
    CONFERE: "badge-success", AGUARDANDO_FORNECEDOR: "badge-warning", A_APROPRIAR: "badge-info", VALOR_DIFERENTE: "badge-danger", FALTA_NA_RECEITA: "badge-danger", FALTA_NO_SAX: "badge-danger",
    CANCELADO: "badge-secondary",
};
export const seloSituacao = (r) => `<span class="badge ${COR_SITUACAO[r.situacao] || "badge-light border"}">${escapar(r.situacao_rotulo)}</span>`;
export const numeroDocumento = (r) => `${r.numero}${r.serie ? `/${r.serie}` : ""}`;
export const chaveFormatada = (c) => String(c || "").replace(/(\d{4})(?=\d)/g, "$1 ");
export const periodoBr = (p) => (p ? p.split("-").reverse().join("/") : "");

const VAZIO = '<span class="grid-subtitulo">—</span>';
const DESENHOS = {
    documento: (r) => `<div class="grid-numero">${escapar(numeroDocumento(r))}</div><div class="grid-subtitulo">${escapar(r.modelo_rotulo)}</div>`,
    emitente: (r) => `<div class="grid-titulo">${escapar(r.emitente || "Fornecedor sem cadastro")}</div><div class="grid-subtitulo grid-numero">${escapar(r.emitente_doc)}</div>`,
    situacao: seloSituacao,
    chave: (r) => (r.chave ? `<span class="grid-numero small">${escapar(chaveFormatada(r.chave))}</span>` : VAZIO),
    periodo: (r) => (r.periodo ? periodoBr(r.periodo) : VAZIO),
    // Sem retorno do fisco aparece o traço, e não zero
    moeda_fisco: (r, c) => formatarValor({ ...c, tipo: "moeda" }, r[c.dado]),
};
const DIREITA = new Set(["moeda", "numero", "moeda_fisco"]);
const PRIORIDADE = { emitente: 1, situacao: 4, esperado: 5, destacado: 6, emissao: 7, documento: 8 };

// Sem o XML (ou sem a nota) o valor não é conhecido: traço, e não zero
const SEM_VALOR = { destacado: (r) => r.origem_xml === "SEM_XML", presumido: (r) => r.origem_xml === "SEM_XML", sem_direito: (r) => r.origem_xml === "SEM_XML", esperado: (r) => r.situacao === "SEM_XML", valor: (r) => !r.nota && !r.valor };

const desenharCelula = (c, r) => (SEM_VALOR[c.dado] && SEM_VALOR[c.dado](r) ? VAZIO : DESENHOS[c.tipo] ? DESENHOS[c.tipo](r, c) : formatarValor(c, c.dado ? r[c.dado] : r[`col_${c.coluna}`]));
const colunaAcoes = (r) => `<div class="btn-group"><button type="button" class="btn btn-sm btn-light border btn-ver-previa" data-codigo="${r.id}">Ver</button>${botaoMaisAcoes(menuAcoes(r))}</div>`;

/** Cria a grid. Devolve { tabela, ordenacao }. */
export function criarListagem({ getFiltros, aoCarregar, colunas }) {
    $("#grid-lista").html(`
        <table id="datatable-creditos" class="table grid-padrao">
            <thead><tr><th></th>${colunas.map((c) => `<th${DIREITA.has(c.tipo) ? ' class="text-right"' : ""}>${escapar(c.rotulo)}</th>`).join("")}<th></th></tr></thead>
            <tbody></tbody>
        </table>`);
    const ordenacao = {};
    colunas.forEach((c, i) => { ordenacao[i + 1] = c.ordem || (c.dado ? "" : c.coluna); });
    const inicial = colunas.findIndex((c) => c.coluna === "emissao") + 1 || 1;
    const tabela = $("#datatable-creditos").DataTable({
        responsive: true, autoWidth: false, processing: true, serverSide: true, searching: false, pageLength: 25,
        lengthMenu: [[10, 25, 50, 100], [10, 25, 50, 100]], order: [[inicial, "desc"]], language: IDIOMA_DATATABLE,
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: [
            { targets: 0, orderable: false, checkboxes: { selectRow: true }, responsivePriority: 3 },
            ...colunas.map((c, i) => ({
                targets: i + 1, orderable: !!ordenacao[i + 1], responsivePriority: prioridadeColuna(PRIORIDADE, c, i), className: DIREITA.has(c.tipo) ? "text-right text-nowrap" : "",
            })),
            { targets: colunas.length + 1, orderable: false, responsivePriority: 2, className: "text-right text-nowrap" },
        ],
        select: { style: "multi", selector: "td:first-child" },
        ajax: (data, callback) => {
            const ordem = data.order && data.order[0] ? data.order[0] : { column: inicial, dir: "desc" };
            const params = {
                offset: data.start, limit: data.length, colunas: colunas.map((c) => c.coluna).join(","),
                ordem: JSON.stringify([{ campo: ordenacao[ordem.column] || "emissao", ordem: ordem.dir }]),
            };
            Object.entries(getFiltros()).forEach(([k, v]) => { if (v !== "" && v !== undefined) params[k] = v; });
            api_get("/credito_ibscbs", params)
                .then((resposta) => {
                    if (typeof resposta === "string") throw new Error(resposta);
                    const itens = resposta && Array.isArray(resposta.data) ? resposta.data : [];
                    const total = Number(resposta.total) || 0;
                    registros.clear();
                    itens.forEach((r) => registros.set(String(r.id), r));
                    callback({ draw: data.draw, recordsTotal: total, recordsFiltered: total, data: itens.map((r) => [r.id, ...colunas.map((c) => desenharCelula(c, r)), colunaAcoes(r)]) });
                    aoCarregar(total, resposta.totais);
                })
                .catch((erro) => {
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    const status = (String((erro && erro.message) || "").match(/HTTP error: (\d+)/) || [])[1];
                    toastr["error"](status === "403" ? "Você não tem permissão para consultar os créditos de CBS/IBS (1052.01)."
                        : status === "422" ? "O filtro avançado tem uma condição inválida. Revise o filtro."
                            : status === "409" ? "O banco desta empresa ainda não recebeu a atualização dos créditos de CBS/IBS. Fale com o suporte da MaestriaTech."
                                : "Não foi possível carregar os créditos. Tente novamente.");
                });
        },
    });
    return { tabela, ordenacao };
}

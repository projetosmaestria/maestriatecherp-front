import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";
import { botaoMaisAcoes, escapar } from "../../../helpers/acoes_registro.js";
import { menuAcoes } from "./acoes.js";

/* Grid de Débitos de CBS, com as colunas escolhidas pelo usuário (GET /grid_preferencia/debitos_cbs). */

export const registros = new Map();

const COR_SITUACAO = {
    CONFERE: "badge-success", VALOR_DIFERENTE: "badge-danger", INCONSISTENCIA: "badge-danger", CANCELADA_COM_DEBITO: "badge-danger", FALTA_NA_RECEITA: "badge-danger", NAO_EMITIDA_SAX: "badge-danger",
    NAO_CONSULTADO: "badge-warning", AJUSTE_RECEITA: "badge-info", CANCELADA: "badge-secondary",
};
/** Selo da situação; justificada aparece em cinza, com a situação real no texto. */
export const seloSituacao = (r) => (r.justificado
    ? `<span class="badge badge-light border" title="Divergência justificada"><i class="fas fa-comment-dots mr-1"></i>${escapar(r.situacao_rotulo)}</span>`
    : `<span class="badge ${COR_SITUACAO[r.situacao] || "badge-light border"}">${escapar(r.situacao_rotulo)}</span>`);
/** Selos dos valores que a Receita separou do saldo (não são divergência). */
export const selosValores = (r) => [
    r.suspenso ? '<span class="badge badge-light border ml-1" title="Exigibilidade suspensa">Suspenso</span>' : "",
    r.inexigivel ? '<span class="badge badge-light border ml-1">Inexigível</span>' : "",
    r.pgto_antecipado ? '<span class="badge badge-light border ml-1">Pago antecipado</span>' : "",
    r.ajustes && r.ajustes.length && r.situacao !== "AJUSTE_RECEITA" ? `<span class="badge badge-info ml-1" title="${escapar(r.ajustes_rotulo)}">Ajuste da Receita</span>` : "",
    // Pagamentos de CBS: o cliente recolheu a CBS desta nota (RAD)
    r.recolhido_cliente ? '<span class="badge badge-success ml-1" title="O cliente recolheu a CBS desta nota (segundo a Receita)">Recolhido pelo cliente</span>' : "",
    r.recolhido_cliente && (r.recolhido_cliente.receber_aberto || r.receber_aberto) ? '<span class="badge badge-warning ml-1" title="O título a receber da nota está em aberto sem o desconto da CBS recolhida">Título a receber em aberto</span>' : "",
].join("");
export const numeroDocumento = (r) => `${r.numero}${r.serie ? `/${r.serie}` : ""}`;
export const chaveFormatada = (c) => String(c || "").replace(/(\d{4})(?=\d)/g, "$1 ");
export const periodoBr = (p) => (p ? p.split("-").reverse().join("/") : "");
export const nomeDestinatario = (r) => r.destinatario || (r.origem_linha === "RECEITA" ? "Informado só pela Receita" : "Sem destinatário");

const VAZIO = '<span class="grid-subtitulo">—</span>';
const DESENHOS = {
    documento: (r) => `<div class="grid-numero">${escapar(numeroDocumento(r))}</div><div class="grid-subtitulo">${escapar(r.modelo_rotulo)}</div>`,
    destinatario: (r) => `<div class="grid-titulo">${escapar(nomeDestinatario(r))}</div><div class="grid-subtitulo grid-numero">${escapar(r.destinatario_doc)}</div>`,
    situacao: (r) => `${seloSituacao(r)}${selosValores(r)}`,
    chave: (r) => (r.chave ? `<span class="grid-numero small">${escapar(chaveFormatada(r.chave))}</span>` : VAZIO),
    periodo: (r) => (r.periodo ? periodoBr(r.periodo) : VAZIO),
    // Sem retorno da Receita aparece o traço, e não zero
    moeda_receita: (r, c) => (r.informado || c.dado === "diferenca" ? formatarValor({ ...c, tipo: "moeda" }, r[c.dado]) : VAZIO),
};
const DIREITA = new Set(["moeda", "numero", "moeda_receita"]);
const PRIORIDADE = { destinatario: 1, situacao: 4, saldo: 5, destacado: 6, emissao: 7, documento: 8 };

// Sem o XML o valor da CBS não é conhecido; documento só da Receita não tem valor no Maestria ERP
const SEM_VALOR = { destacado: (r) => r.origem_xml === "SEM_XML", valor: (r) => r.origem_linha === "RECEITA" };

const desenharCelula = (c, r) => (SEM_VALOR[c.dado] && SEM_VALOR[c.dado](r) ? VAZIO : DESENHOS[c.tipo] ? DESENHOS[c.tipo](r, c) : formatarValor(c, c.dado ? r[c.dado] : r[`col_${c.coluna}`]));
const colunaAcoes = (r) => `<div class="btn-group"><button type="button" class="btn btn-sm btn-light border btn-ver-previa" data-codigo="${r.id}">Ver</button>${botaoMaisAcoes(menuAcoes(r))}</div>`;

/** Cria a grid. Devolve { tabela, ordenacao }. */
export function criarListagem({ getFiltros, aoCarregar, colunas }) {
    $("#grid-lista").html(`
        <table id="datatable-debitos" class="table grid-padrao">
            <thead><tr><th></th>${colunas.map((c) => `<th${DIREITA.has(c.tipo) ? ' class="text-right"' : ""}>${escapar(c.rotulo)}</th>`).join("")}<th></th></tr></thead>
            <tbody></tbody>
        </table>`);
    const ordenacao = {};
    colunas.forEach((c, i) => { ordenacao[i + 1] = c.ordem || (c.dado ? "" : c.coluna); });
    const inicial = colunas.findIndex((c) => c.coluna === "emissao") + 1 || 1;
    const tabela = $("#datatable-debitos").DataTable({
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
            api_get("/debito_cbs", params)
                .then((resposta) => {
                    if (typeof resposta === "string") throw new Error(resposta);
                    const itens = resposta && Array.isArray(resposta.data) ? resposta.data : [];
                    const total = Number(resposta.total) || 0;
                    registros.clear();
                    itens.forEach((r) => registros.set(String(r.id), r));
                    callback({ draw: data.draw, recordsTotal: total, recordsFiltered: total, data: itens.map((r) => [r.id, ...colunas.map((c) => desenharCelula(c, r)), colunaAcoes(r)]) });
                    aoCarregar(total, resposta.totais, resposta.periodos || []);
                })
                .catch((erro) => {
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    const status = (String((erro && erro.message) || "").match(/HTTP error: (\d+)/) || [])[1];
                    toastr["error"](status === "403" ? "Você não tem permissão para consultar os débitos de CBS (1060.01)."
                        : status === "422" ? "O filtro avançado tem uma condição inválida. Revise o filtro."
                            : status === "409" ? "O banco desta empresa ainda não recebeu a atualização dos débitos de CBS. Fale com o suporte da MaestriaTech."
                                : "Não foi possível carregar os débitos. Tente novamente.");
                });
        },
    });
    return { tabela, ordenacao };
}

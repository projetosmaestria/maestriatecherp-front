import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";
import { botaoMaisAcoes, escapar, moeda, dataBr } from "../../../helpers/acoes_registro.js";
import { menuAcoes } from "./acoes.js";

/*
 * Grid de Venda e Faturamento > Documentos fiscais recebidos (NF-e e CT-e), com as colunas escolhidas pelo usuário
 * (GET /grid_preferencia/documentos_recebidos). Mais recentes primeiro.
 */

export const registros = new Map();

const SELO_SITUACAO = { A: ["Autorizada", "badge-success"], C: ["Cancelada", "badge-danger"], D: ["Denegada", "badge-dark"] };
const COR_MANIFESTO = { 0: "badge-light border", 1: "badge-success", 2: "badge-info", 3: "badge-warning", 4: "badge-secondary" };

export const seloTipo = (t) => `<span class="badge ${t === "CTE" ? "badge-primary" : "badge-info"}">${t === "CTE" ? "CT-e" : "NF-e"}</span>`;
export const seloSituacao = (s) => { const [t, c] = SELO_SITUACAO[s] || [s, "badge-light border"]; return `<span class="badge ${c}">${escapar(t)}</span>`; };
export const seloManifesto = (r) => `<span class="badge ${COR_MANIFESTO[r.situacao_manifesto] || "badge-light border"}">${escapar(r.manifesto_rotulo || "")}</span>`;
export const chaveFormatada = (c) => String(c || "").replace(/(\d{4})(?=\d)/g, "$1 ");

/** Prazo pendente: { texto, classe } (ou null). */
export function prazoPendente(p) {
    // Ciência fora dos 10 dias: não é pendência (a SEFAZ recusa a ciência), mas a lista mostra que venceu
    if (p && !p.pendente && p.ciencia_vencida) return { texto: `Ciência vencida em ${dataBr(p.ciencia_ate)}`, classe: "text-muted" };
    if (!p || !p.pendente) return null;
    const mapa = { ciencia: ["Ciência", p.ciencia_ate, p.dias_ciencia], conclusiva: ["Conclusiva", p.conclusiva_ate, p.dias_conclusiva], desacordo: ["Desacordo", p.desacordo_ate, p.dias_desacordo] };
    const [rotulo, ate, dias] = mapa[p.pendente] || [];
    if (!rotulo) return null;
    if (dias < 0) return { texto: `${rotulo}: vencido em ${dataBr(ate)}`, classe: "text-danger font-weight-bold" };
    return { texto: `${rotulo} até ${dataBr(ate)} (${dias} ${dias === 1 ? "dia" : "dias"})`, classe: dias <= 5 ? "text-danger font-weight-bold" : dias <= 15 ? "text-warning font-weight-bold" : "" };
}
export const htmlPrazo = (p) => { const x = prazoPendente(p); return x ? `<span class="${x.classe}">${escapar(x.texto)}</span>` : '<span class="grid-subtitulo">—</span>'; };

function colunaAcoes(r) {
    return `
        <div class="btn-group">
            <button type="button" class="btn btn-sm btn-light border btn-ver-previa" data-codigo="${r.id}">Ver</button>
            ${botaoMaisAcoes(menuAcoes(r))}
        </div>`;
}

const DESENHOS = {
    tipo_doc: (r) => seloTipo(r.tipo),
    emitente: (r) => `<div class="grid-titulo">${escapar(r.emitente || "(sem nome)")}</div><div class="grid-subtitulo">${escapar(r.emitente_doc)} · nº <span class="grid-numero">${escapar(r.numero)}</span>${r.serie ? `/${escapar(r.serie)}` : ""}</div>`,
    situacao_doc: (r) => seloSituacao(r.situacao),
    manifesto: (r) => seloManifesto(r),
    prazo: (r) => htmlPrazo(r.prazos),
    chave: (r) => `<span class="grid-numero small">${escapar(chaveFormatada(r.chave))}</span>`,
    nota_lancada: (r) => (r.nota_lancada ? `<span class="badge badge-success">Lançada</span>` : '<span class="grid-subtitulo">—</span>'),
};
const VALORES = { valor: (r) => `<span class="grid-numero">${moeda(r.valor)}</span>` };
const PRIORIDADE = { emitente: 1, valor: 4, manifesto: 5, prazo: 6, emissao: 7 };
const DIREITA = new Set(["moeda", "numero"]);

function desenharCelula(c, r) {
    if (VALORES[c.coluna]) return VALORES[c.coluna](r);
    if (DESENHOS[c.tipo]) return DESENHOS[c.tipo](r, c);
    return formatarValor(c, c.dado ? r[c.dado] : r[`col_${c.coluna}`]);
}

function htmlTabela(colunas) {
    return `
        <table id="datatable-documentos-recebidos" class="table grid-padrao">
            <thead><tr><th></th>${colunas.map((c) => `<th${DIREITA.has(c.tipo) ? ' class="text-right"' : ""}>${escapar(c.rotulo)}</th>`).join("")}<th></th></tr></thead>
            <tbody></tbody>
        </table>`;
}

/** Cria a grid. Devolve { tabela, ordenacao }. */
export function criarListagem({ getFiltros, aoCarregar, colunas }) {
    $("#grid-lista").html(htmlTabela(colunas));
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    const inicial = colunas.findIndex((c) => c.coluna === "emissao") + 1 || 1;
    const tabela = $("#datatable-documentos-recebidos").DataTable({
        responsive: true, autoWidth: false, processing: true, serverSide: true, searching: false, pageLength: 25,
        lengthMenu: [[10, 25, 50, 100], [10, 25, 50, 100]], order: [[inicial, "desc"]], language: IDIOMA_DATATABLE,
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: [
            { targets: 0, orderable: false, checkboxes: { selectRow: true }, responsivePriority: 3 },
            ...colunas.map((c, i) => ({
                targets: i + 1, orderable: !!c.ordem, responsivePriority: prioridadeColuna(PRIORIDADE, c, i),
                className: DIREITA.has(c.tipo) ? "text-right text-nowrap" : "",
            })),
            { targets: colunas.length + 1, orderable: false, responsivePriority: 2, className: "text-right text-nowrap" },
        ],
        select: { style: "multi", selector: "td:first-child" },
        ajax: (data, callback) => {
            const ordem = data.order && data.order[0] ? data.order[0] : { column: inicial, dir: "desc" };
            const coluna = colunas[ordem.column - 1];
            const params = {
                offset: data.start, limit: data.length, colunas: colunas.map((c) => c.coluna).join(","),
                ordem: JSON.stringify([{ campo: ordenacao[ordem.column] || (coluna && coluna.coluna) || "emissao", ordem: ordem.dir }]),
            };
            Object.entries(getFiltros()).forEach(([k, v]) => { if (v !== "" && v !== undefined) params[k] = v; });
            api_get("/dfe/documentos", params)
                .then((response) => {
                    if (typeof response === "string") throw new Error(response);
                    const itens = response && Array.isArray(response.data) ? response.data : [];
                    const total = response && response.total ? parseInt(response.total, 10) : 0;
                    registros.clear();
                    itens.forEach((r) => registros.set(String(r.id), r));
                    callback({ draw: data.draw, recordsTotal: total, recordsFiltered: total, data: itens.map((r) => [r.id, ...colunas.map((c) => desenharCelula(c, r)), colunaAcoes(r)]) });
                    if (aoCarregar) aoCarregar(total, response.total_valor);
                })
                .catch((erro) => {
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    const status = erro && erro.message ? (erro.message.match(/HTTP error: (\d+)/) || [])[1] : "";
                    toastr["error"](status === "403" ? "Você não tem permissão para consultar os documentos fiscais recebidos (1043.01)."
                        : status === "422" ? "O filtro avançado tem uma condição inválida. Revise o filtro."
                            : status === "409" ? "O banco desta empresa ainda não recebeu a atualização dos documentos fiscais recebidos. Fale com o suporte da MaestriaTech."
                                : "Não foi possível carregar os documentos recebidos. Tente novamente.");
                });
        },
    });
    return { tabela, ordenacao };
}

import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";
import { botaoMaisAcoes } from "../../../helpers/acoes_registro.js";
import { menuAcoes } from "./acoes.js";

/*
 * Grid de Financeiro > Cartões corporativos > Compras, com as colunas escolhidas pelo usuário
 * (GET /grid_preferencia/cartoes_corporativos_compras). Os registros da página ficam em `registros` (código -> linha
 * da API), usados pelo menu "Mais ações". A resposta traz também `soma` (valor das compras filtradas) e
 * `restrito_ao_portador` (sem 1035.10 o usuário vê só as compras dele).
 */

export const registros = new Map();
export const escapar = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const moeda = (v) => (Number(v) || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const competenciaBr = (c) => (c ? `${String(c).slice(5, 7)}/${String(c).slice(0, 4)}` : "");

export const SITUACOES = {
    aberta: { texto: "Fatura aberta", cor: "info" },
    fechada: { texto: "Fatura fechada", cor: "warning" },
    paga: { texto: "Paga", cor: "success" },
};
export const ORIGENS = { M: { texto: "Tela", cor: "secondary" }, N: { texto: "Nota/título", cor: "primary" }, A: { texto: "Arquivo da fatura", cor: "dark" } };
export const seloSituacao = (s) => { const x = SITUACOES[s] || { texto: s || "—", cor: "light" }; return `<span class="badge badge-${x.cor}">${x.texto}</span>`; };
export const seloOrigem = (o) => { const x = ORIGENS[o] || ORIGENS.M; return `<span class="badge badge-${x.cor}">${x.texto}</span>`; };
export const textoParcelas = (n) => (Number(n) > 1 ? `${Number(n)}x` : "À vista");

function colunaAcoes(r) {
    const base = window.base_url || "";
    return `
        <div class="btn-group">
            <a href="${base}/financial/corporate_card_purchases/view/${r.id}" class="btn btn-sm btn-light border">Ver</a>
            ${botaoMaisAcoes(menuAcoes(r))}
        </div>`;
}

// Desenho das colunas próprias da tela (pelo tipo do catálogo); as demais usam formatarValor()
const DESENHOS = {
    compra: (r) => `<div class="grid-titulo">${escapar(r.descricao || `Compra ${r.id}`)}</div>`
        + `<div class="grid-subtitulo">${escapar([r.loja, r.documento ? `doc. ${r.documento}` : ""].filter(Boolean).join(" · "))}</div>`,
    parcelas: (r) => `<span class="grid-numero">${textoParcelas(r.parcelas)}</span>${Number(r.parcelas) > 1 ? `<div class="grid-subtitulo">${moeda(r.valor / r.parcelas)} cada</div>` : ""}`,
    competencia: (r) => (r.primeira_fatura ? `<span class="grid-numero">${competenciaBr(r.primeira_fatura)}</span>` : '<span class="grid-subtitulo">—</span>'),
    comprovante: (r) => (Number(r.comprovantes) > 0
        ? `<span class="badge badge-success"><i class="fas fa-paperclip mr-1"></i>${Number(r.comprovantes)}</span>`
        : `<span class="badge badge-${r.comprovante_obrigatorio === "S" ? "danger" : "light border"}">${r.comprovante_obrigatorio === "S" ? "Falta" : "Sem"}</span>`),
    situacao_compra: (r) => seloSituacao(r.situacao),
    origem: (r) => seloOrigem(r.origem),
};
const VALORES = {
    valor: (r) => `<span class="grid-numero">${moeda(r.valor)}</span>`,
    portador: (r) => (r.portador_nome ? escapar(r.portador_nome) : '<span class="grid-subtitulo">Sem portador</span>'),
};
// Colunas principais são as últimas a ir para o "+"; as demais seguem a ordem escolhida
const PRIORIDADE = { descricao: 1, valor: 4, data: 5, situacao: 6, primeira_fatura: 7 };
const DIREITA = new Set(["moeda", "quantidade", "numero"]);

function desenharCelula(c, r) {
    if (c.coluna === "codigo") return `<span class="grid-numero">${escapar(r.id)}</span>`;
    if (VALORES[c.coluna]) return VALORES[c.coluna](r);
    if (DESENHOS[c.tipo]) return DESENHOS[c.tipo](r);
    const valor = r[c.dado] !== undefined ? r[c.dado] : r[`col_${c.coluna}`];
    if (c.tipo === "data" && (!valor || String(valor).startsWith("0000"))) return '<span class="grid-subtitulo">—</span>';
    return formatarValor(c, valor);
}

function htmlTabela(colunas) {
    return `
        <table id="datatable-compras-cartao" class="table grid-padrao">
            <thead>
                <tr>
                    <th></th>
                    ${colunas.map((c) => `<th${DIREITA.has(c.tipo) && c.coluna !== "codigo" ? ' class="text-right"' : ""}>${escapar(c.rotulo)}</th>`).join("")}
                    <th></th>
                </tr>
            </thead>
            <tbody></tbody>
        </table>`;
}

/**
 * Cria a grid com as colunas escolhidas. aoCarregar(total, resposta) recebe a última resposta da API (soma e restrição).
 * Devolve { tabela, ordenacao } — ordenacao: índice da coluna -> campo de ordenação da API.
 */
export function criarListagem({ getFiltros, aoCarregar, colunas }) {
    $("#grid-lista").html(htmlTabela(colunas));
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    const ultima = colunas.length + 1;
    const inicial = colunas.findIndex((c) => c.coluna === "data") + 1 || colunas.findIndex((c) => c.coluna === "codigo") + 1 || 1;
    let ultimaResposta = null;

    const tabela = $("#datatable-compras-cartao").DataTable({
        responsive: true,
        autoWidth: false,
        processing: true,
        serverSide: true,
        searching: false,
        pageLength: 25,
        lengthMenu: [[10, 25, 50, 100], [10, 25, 50, 100]],
        order: [[inicial, "desc"]],
        language: IDIOMA_DATATABLE,
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: [
            { targets: 0, orderable: false, checkboxes: { selectRow: true }, responsivePriority: 3 },
            ...colunas.map((c, i) => ({
                targets: i + 1,
                orderable: !!c.ordem,
                responsivePriority: prioridadeColuna(PRIORIDADE, c, i),
                className: (DIREITA.has(c.tipo) || c.coluna === "valor") && c.coluna !== "codigo" ? "text-right text-nowrap" : ["data", "competencia", "parcelas"].includes(c.tipo) ? "text-nowrap" : "",
            })),
            { targets: ultima, orderable: false, responsivePriority: 2, className: "text-right text-nowrap" },
        ],
        select: { style: "multi", selector: "td:first-child" },
        ajax: (data, callback) => {
            const ordem = data.order && data.order[0] ? data.order[0] : { column: inicial, dir: "desc" };
            const params = {
                offset: data.start,
                limit: data.length,
                ordem: JSON.stringify([{ campo: ordenacao[ordem.column] || "data", ordem: ordem.dir }]),
                colunas: colunas.map((c) => c.coluna).join(","),
            };
            Object.entries(getFiltros()).forEach(([k, v]) => { if (v !== "" && v !== undefined) params[k] = v; });

            api_get("/cartao_corporativo/compras", params)
                .then((response) => {
                    if (typeof response === "string") throw new Error(response);
                    const lista = response && Array.isArray(response.data) ? response.data : [];
                    const total = response && response.total ? parseInt(response.total, 10) : 0;
                    ultimaResposta = response || null;
                    registros.clear();
                    lista.forEach((r) => registros.set(String(r.id), r));
                    callback({
                        draw: data.draw,
                        recordsTotal: total,
                        recordsFiltered: total,
                        data: lista.map((r) => [r.id, ...colunas.map((c) => desenharCelula(c, r)), colunaAcoes(r)]),
                    });
                })
                .catch((erro) => {
                    ultimaResposta = null;
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    const status = erro && erro.message ? (erro.message.match(/HTTP error: (\d+)/) || [])[1] : "";
                    const mensagem = status === "403"
                        ? "Você não tem permissão para consultar as compras no cartão corporativo (1035.01)."
                        : status === "422"
                            ? "O filtro avançado tem uma condição inválida. Revise o filtro."
                            : status === "409"
                                ? "O banco desta empresa ainda não tem as tabelas dos cartões corporativos."
                                : "Não foi possível carregar as compras. Tente novamente.";
                    toastr["error"](mensagem);
                });
        },
    });
    if (aoCarregar) tabela.on("draw", () => aoCarregar(tabela.page.info().recordsDisplay, ultimaResposta));
    return { tabela, ordenacao };
}

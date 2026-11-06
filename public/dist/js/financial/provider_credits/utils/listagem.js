import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";
import { botaoMaisAcoes } from "../../../helpers/acoes_registro.js";
import { menuAcoes } from "./acoes.js";

/*
 * Grid de Financeiro > Fornecedores > Créditos de fornecedores, com as colunas escolhidas pelo usuário
 * (GET /grid_preferencia/creditos_fornecedores). Os registros da página ficam em `registros` (código -> linha da API),
 * usados pelo menu "Mais ações".
 */

export const registros = new Map();
export const escapar = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const moeda = (v) => (Number(v) || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const ORIGENS = {
    manual: { texto: "Manual", cor: "secondary" },
    baixa: { texto: "Baixa", cor: "info" },
    nota: { texto: "Nota fiscal", cor: "primary" },
};
export const seloOrigem = (o) => { const x = ORIGENS[o] || ORIGENS.manual; return `<span class="badge badge-${x.cor}">${x.texto}</span>`; };

/** Moeda de um lançamento feito em outra moeda no desktop: "US$ 100,00 (cotação 5,1234)". */
export const textoMoeda = (m) => (m ? `${m.simbolo} ${m.valor_moeda === null ? "" : moeda(m.valor_moeda)} (cotação ${(Number(m.indice) || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 4 })})` : "");

function colunaAcoes(r) {
    const base = window.base_url || "";
    return `
        <div class="btn-group">
            <a href="${base}/financial/provider_credits/view/${r.codigo}" class="btn btn-sm btn-light border">Ver</a>
            ${botaoMaisAcoes(menuAcoes(r))}
        </div>`;
}

// Desenho das colunas próprias da tela (pelo tipo do catálogo); as demais usam formatarValor()
const DESENHOS = {
    fornecedor: (r) => `<div class="grid-titulo">${escapar(r.fornecedor_nome || `Fornecedor ${r.fornecedor}`)}</div>`
        + `<div class="grid-subtitulo">${escapar([r.fornecedor, r.fornecedor_fantasia && r.fornecedor_fantasia !== r.fornecedor_nome ? r.fornecedor_fantasia : ""].filter(Boolean).join(" · "))}</div>`,
    origem: (r) => seloOrigem(r.origem),
    historico: (r) => `<span class="grid-subtitulo" title="${escapar(r.historico)}">${escapar(r.historico.length > 90 ? r.historico.slice(0, 90) + "…" : r.historico) || "—"}</span>`,
    moeda_lanc: (r) => (r.moeda ? `<span class="grid-subtitulo">${escapar(textoMoeda(r.moeda))}</span>` : ""),
};
// Crédito e débito em cores; zero fica em branco, como as colunas do desktop
const VALORES = {
    credito: (r) => (r.credito ? `<span class="grid-numero text-success">${moeda(r.credito)}</span>` : ""),
    debito: (r) => (r.debito ? `<span class="grid-numero text-danger">${moeda(r.debito)}</span>` : ""),
    saldo_apos: (r) => (r.saldo_apos === null || r.saldo_apos === undefined ? "" : `<span class="grid-numero${r.saldo_apos < 0 ? " text-danger" : ""}">${moeda(r.saldo_apos)}</span>`),
};
// Colunas principais são as últimas a ir para o "+"; as demais seguem a ordem escolhida
const PRIORIDADE = { fornecedor: 1, credito: 4, debito: 5, data: 6, saldo_apos: 7, codigo: 8 };
const DIREITA = new Set(["moeda", "quantidade", "numero"]);

function desenharCelula(c, r) {
    if (c.coluna === "codigo") return `<span class="grid-numero">${escapar(r.codigo)}</span>`;
    if (VALORES[c.coluna]) return VALORES[c.coluna](r);
    if (DESENHOS[c.tipo]) return DESENHOS[c.tipo](r);
    const valor = r[c.dado];
    if (c.tipo === "data" && (!valor || String(valor).startsWith("0000"))) return '<span class="grid-subtitulo">—</span>';
    return formatarValor(c, valor);
}

function htmlTabela(colunas) {
    return `
        <table id="datatable-creditos-lista" class="table grid-padrao">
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
 * Cria a grid com as colunas escolhidas. aoCarregar(total, resumo) recebe também o resumo de saldos da API.
 * Devolve { tabela, ordenacao } — ordenacao: índice da coluna -> campo de ordenação da API.
 */
export function criarListagem({ getFiltros, aoCarregar, colunas }) {
    $("#grid-lista").html(htmlTabela(colunas));
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    const ultima = colunas.length + 1;
    // Mais recentes primeiro (como a API)
    const inicial = colunas.findIndex((c) => c.coluna === "data") + 1 || colunas.findIndex((c) => c.coluna === "codigo") + 1 || 1;
    let ultimoResumo = null;

    const tabela = $("#datatable-creditos-lista").DataTable({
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
                className: DIREITA.has(c.tipo) && c.coluna !== "codigo" ? "text-right text-nowrap" : c.tipo === "data" ? "text-nowrap" : "",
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

            api_get("/credito_fornecedor/", params)
                .then((response) => {
                    // api_get devolve "HTTP error: <status>" em vez de rejeitar
                    if (typeof response === "string") throw new Error(response);
                    const lista = response && Array.isArray(response.data) ? response.data : [];
                    const total = response && response.total ? parseInt(response.total, 10) : 0;
                    ultimoResumo = response && response.resumo ? response.resumo : null;
                    registros.clear();
                    lista.forEach((r) => registros.set(String(r.codigo), r));
                    callback({
                        draw: data.draw,
                        recordsTotal: total,
                        recordsFiltered: total,
                        data: lista.map((r) => [r.codigo, ...colunas.map((c) => desenharCelula(c, r)), colunaAcoes(r)]),
                    });
                })
                .catch((erro) => {
                    ultimoResumo = null;
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    const status = erro && erro.message ? (erro.message.match(/HTTP error: (\d+)/) || [])[1] : "";
                    const mensagem = status === "403"
                        ? "Você não tem permissão para consultar os créditos de fornecedores (111.01)."
                        : status === "422"
                            ? "O filtro avançado tem uma condição inválida. Revise o filtro."
                            : "Não foi possível carregar os créditos de fornecedores. Tente novamente.";
                    toastr["error"](mensagem);
                });
        },
    });
    // Resumo pelo desenho da grid: o DataTables descarta respostas antigas quando os filtros mudam rápido
    if (aoCarregar) tabela.on("draw", () => aoCarregar(tabela.page.info().recordsDisplay, ultimoResumo));
    return { tabela, ordenacao };
}

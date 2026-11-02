import { botaoMaisAcoes, escapar, moeda } from "../../../helpers/acoes_registro.js";
import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";
import { itensMenu, acoesDaLinha } from "./acoes.js";
import { seloSituacao, dataHora, ESPECIES } from "./comum.js";

/*
 * Grid do Resumo de caixa/balcão (GET /caixa_balcao) com as colunas escolhidas pelo usuário
 * (GET /grid_preferencia/caixa_balcao) e os indicadores com os totais por espécie dos filtros.
 */

let permissoes = {};
export const permissoesDaListagem = () => permissoes;

function colunaAcoes(s) {
    const base = window.base_url || "";
    return `
        <div class="btn-group">
            <a href="${base}/financial/cash_summary/view/${encodeURIComponent(s.codigo)}" class="btn btn-sm btn-light border">Ver</a>
            ${botaoMaisAcoes(itensMenu(s, acoesDaLinha(s, permissoes, $(".tela").data("usuario"))))}
        </div>`;
}

const DESENHOS = {
    sessao: (s) => `<div class="grid-titulo">${escapar(s.caixa_nome || `Caixa ${s.caixa}`)}</div><div class="grid-subtitulo">Sessão <span class="grid-numero">${escapar(s.codigo)}</span>${s.empresa ? ` · ${escapar(s.empresa)}` : ""}</div>`,
    operador: (s) => `${escapar(s.operador_nome || `Colaborador ${s.operador}`)}`,
    situacao: (s) => seloSituacao(s.situacao),
    data_hora: (s, c) => {
        // Caixa reaberto guarda o fechamento anterior: aberto não tem fechamento
        const texto = c.dado === "data_fechamento" && s.situacao === "A" ? "" : dataHora(s[c.dado], s[c.dado.replace("data_", "hora_")]);
        return texto ? `<span class="grid-numero">${texto}</span>` : '<span class="grid-subtitulo">—</span>';
    },
};
const PRIORIDADE = { sessao: 1, total: 2, situacao: 3 };
const DIREITA = new Set(["moeda", "numero"]);

function valorDaColuna(c, s) {
    return s[c.dado] !== undefined ? s[c.dado] : s[`col_${c.coluna}`];
}

function desenharCelula(c, s) {
    if (DESENHOS[c.tipo]) return DESENHOS[c.tipo](s, c);
    if (c.tipo === "moeda") {
        const v = valorDaColuna(c, s);
        if (v === null || v === undefined) return s.saldos_bloqueados ? '<i class="fas fa-lock text-muted" title="Sem permissão para ver os saldos"></i>' : '<span class="grid-subtitulo">—</span>';
        return `<span class="grid-numero${Number(v) < 0 ? " text-danger" : ""}${c.coluna === "total" ? " font-weight-bold" : ""}">${moeda(v)}</span>`;
    }
    return formatarValor(c, valorDaColuna(c, s));
}

function htmlTabela(colunas) {
    return `
        <table id="datatable-caixas-lista" class="table grid-padrao">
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

export function parametros(getFiltros, extras = {}) {
    const f = getFiltros();
    const p = { ...extras };
    Object.entries(f).forEach(([k, v]) => { if (v !== "" && v !== undefined && v !== null) p[k] = v; });
    if (!f.data_inicial && !f.data_final) delete p.tipo_data;
    return p;
}

function kpi(icone, nome, valor, extra = "", cor = "") {
    return `<div class="kpi">
        <div class="kpi-topo"><span class="kpi-icone" aria-hidden="true"${cor ? ` style="background:${cor}"` : ""}><i class="fas ${icone}"></i></span><span class="kpi-titulo">${nome}</span></div>
        <div class="kpi-valor">${valor}</div>${extra ? `<div class="kpi-var kpi-neutro">${extra}</div>` : ""}
    </div>`;
}

/** Indicadores com os totais por espécie dos caixas filtrados (as espécies zeradas ficam de fora, menos dinheiro, Pix e cartão). */
export function desenharKpis(totais, total) {
    if (!totais) { $("#kpis_caixas").html(""); return; }
    const principais = ["dinheiro", "pix", "cartao"];
    const itens = ESPECIES.filter(([k]) => principais.includes(k) || Number(totais[k]) !== 0)
        .map(([k, rotulo, icone, cor]) => kpi(icone, rotulo, moeda(totais[k]),
            // Caixas encerrados: o dinheiro já vem descontado do que foi transferido para a conta
            k === "dinheiro" && Number(totais.transferido_encerramento) ? `${moeda(totais.transferido_encerramento)} transferido no encerramento` : "", cor));
    $("#kpis_caixas").html([
        kpi("fa-cash-register", "Total dos caixas", moeda(totais.total), `${Number(total).toLocaleString("pt-BR")} ${total === 1 ? "caixa" : "caixas"} nos filtros`),
        ...itens,
    ].join(""));
}

/** Grid com as colunas escolhidas. Devolve { tabela, ordenacao } (índice da coluna -> campo de ordenação da API). */
export function criarGrade({ getFiltros, aoCarregar, colunas }) {
    $("#datatable-list-caixas").html(htmlTabela(colunas));
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    const ultima = colunas.length + 1;
    const inicial = colunas.findIndex((c) => c.coluna === "data_abertura") + 1;

    const tabela = $("#datatable-caixas-lista").DataTable({
        responsive: true,
        autoWidth: false,
        processing: true,
        serverSide: true,
        searching: false,
        deferLoading: 0,
        pageLength: 25,
        lengthMenu: [[10, 25, 50, 100], [10, 25, 50, 100]],
        order: inicial ? [[inicial, "desc"]] : [],
        language: IDIOMA_DATATABLE,
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: [
            { targets: 0, orderable: false, checkboxes: { selectRow: true }, responsivePriority: 4 },
            ...colunas.map((c, i) => ({
                targets: i + 1,
                orderable: !!c.ordem,
                responsivePriority: prioridadeColuna(PRIORIDADE, c, i),
                className: DIREITA.has(c.tipo) ? "text-right text-nowrap" : c.tipo === "data_hora" ? "text-nowrap" : "",
            })),
            { targets: ultima, orderable: false, responsivePriority: 2, className: "text-right text-nowrap" },
        ],
        select: { style: "multi", selector: "td:first-child" },
        ajax: (dt, callback) => {
            const ordem = dt.order && dt.order[0] ? dt.order[0] : null;
            const p = parametros(getFiltros, {
                offset: dt.start, limit: dt.length, colunas: colunas.map((c) => c.coluna).join(","),
                ordem: JSON.stringify([{ campo: (ordem && ordenacao[ordem.column]) || "codigo", ordem: ordem ? ordem.dir : "desc" }]),
            });
            api_get("/caixa_balcao/", p)
                .then((resposta) => {
                    if (!resposta || typeof resposta !== "object") throw new Error(String(resposta));
                    const lista = Array.isArray(resposta.data) ? resposta.data : [];
                    const total = parseInt(resposta.total, 10) || 0;
                    permissoes = resposta.permissoes || {};
                    desenharKpis(resposta.totais, total);
                    callback({
                        draw: dt.draw, recordsTotal: total, recordsFiltered: total,
                        data: lista.map((s) => [s.codigo, ...colunas.map((c) => desenharCelula(c, s)), colunaAcoes(s)]),
                    });
                })
                .catch(() => {
                    callback({ draw: dt.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    toastr["error"]("Não foi possível carregar os caixas. Confira o filtro avançado e tente novamente.");
                });
        },
    });
    if (aoCarregar) tabela.on("draw", () => aoCarregar(tabela.page.info().recordsDisplay));
    return { tabela, ordenacao };
}

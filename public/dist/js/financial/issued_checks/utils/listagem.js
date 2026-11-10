import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";
import { botaoMaisAcoes, escapar } from "../../../helpers/acoes_registro.js";
import { menuAcoes } from "./acoes.js";

/*
 * Grid de Financeiro > Cheques emitidos, com as colunas escolhidas pelo usuário (GET /grid_preferencia/cheques_emitidos).
 * A cor da situação é a da grid do desktop (aberto, baixado, cancelado, descontado, devolvido, substituído). Os
 * registros da página ficam em `registros` (código -> linha da API), usados pelo menu "Mais ações".
 */

export const registros = new Map();
export const SITUACOES = {
    A: { texto: "Aberto", cor: "primary" },
    B: { texto: "Baixado", cor: "success" },
    C: { texto: "Cancelado", cor: "secondary" },
    D: { texto: "Descontado", cor: "warning" },
    R: { texto: "Devolvido", cor: "danger" },
    S: { texto: "Substituído", cor: "dark" },
};
const moeda = (v) => (Number(v) || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Selo da situação; folha do talão sem preencher aparece como "Em branco". */
export function seloSituacao(r) {
    if (r.em_branco) return '<span class="badge badge-light border">Folha em branco</span>';
    const s = SITUACOES[r.situacao] || { texto: r.situacao, cor: "secondary" };
    return `<span class="badge badge-${s.cor}">${s.texto}</span>`;
}

function colunaAcoes(r) {
    const base = window.base_url || "";
    return `
        <div class="btn-group">
            <a href="${base}/financial/issued_checks/view/${r.codigo}" class="btn btn-sm btn-light border">Ver</a>
            ${botaoMaisAcoes(menuAcoes(r))}
        </div>`;
}

const DESENHOS = {
    situacao: (r) => seloSituacao(r),
    favorecido: (r) => (r.favorecido
        ? `<div class="grid-titulo">${escapar(r.favorecido)}</div><div class="grid-subtitulo">${r.tipo_favorecido === "C" ? "Cliente" : "Fornecedor"} ${escapar(r.fornecedor || r.cliente)}</div>`
        : '<span class="grid-subtitulo">—</span>'),
    alinea: (r) => (r.alinea ? `<span title="${escapar(r.alinea_texto)}">${String(r.alinea).padStart(2, "0")}</span>` : ""),
    historico: (r) => `<span class="grid-subtitulo" title="${escapar(r.historico)}">${escapar(r.historico.length > 90 ? r.historico.slice(0, 90) + "…" : r.historico) || "—"}</span>`,
};
const VALORES = {
    valor: (r) => (r.valor ? `<span class="grid-numero">${moeda(r.valor)}</span>` : '<span class="grid-subtitulo">—</span>'),
    numero: (r) => `<span class="grid-numero font-weight-bold">${escapar(r.numero)}</span>`,
};
// Número, valor e fornecedor são os últimos a ir para o "+"
const PRIORIDADE = { numero: 1, valor: 4, situacao: 5, favorecido: 6, vencimento: 7, conta_nome: 8 };
const DIREITA = new Set(["moeda", "quantidade", "numero"]);

function desenharCelula(c, r) {
    if (VALORES[c.coluna]) return VALORES[c.coluna](r);
    if (DESENHOS[c.tipo]) return DESENHOS[c.tipo](r);
    const valor = c.dado ? r[c.dado] : r[`col_${c.coluna}`];
    if (c.tipo === "data" && (!valor || String(valor).startsWith("0000"))) return '<span class="grid-subtitulo">—</span>';
    return formatarValor(c, valor);
}

function htmlTabela(colunas) {
    return `
        <table id="datatable-cheques-lista" class="table grid-padrao">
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
 * Cria a grid com as colunas escolhidas. aoCarregar(total, resumo) recebe o resumo da API (quantidade, valor e a
 * contagem por situação). Devolve { tabela, ordenacao } — ordenacao: índice da coluna -> campo de ordenação da API.
 */
export function criarListagem({ getFiltros, aoCarregar, colunas }) {
    $("#grid-lista").html(htmlTabela(colunas));
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    const ultima = colunas.length + 1;
    // Por vencimento, como o desktop
    const inicial = colunas.findIndex((c) => c.coluna === "vencimento") + 1 || 1;
    let ultimoResumo = null;

    const tabela = $("#datatable-cheques-lista").DataTable({
        responsive: true,
        autoWidth: false,
        processing: true,
        serverSide: true,
        searching: false,
        pageLength: 25,
        lengthMenu: [[10, 25, 50, 100], [10, 25, 50, 100]],
        order: [[inicial, "asc"]],
        language: IDIOMA_DATATABLE,
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: [
            { targets: 0, orderable: false, checkboxes: { selectRow: true }, responsivePriority: 3 },
            ...colunas.map((c, i) => ({
                targets: i + 1,
                orderable: !!c.ordem || !!c.sql,
                responsivePriority: prioridadeColuna(PRIORIDADE, c, i),
                className: (DIREITA.has(c.tipo) && c.coluna !== "codigo") || c.coluna === "valor" ? "text-right text-nowrap" : c.tipo === "data" ? "text-nowrap" : "",
            })),
            { targets: ultima, orderable: false, responsivePriority: 2, className: "text-right text-nowrap" },
        ],
        select: { style: "multi", selector: "td:first-child" },
        ajax: (data, callback) => {
            const ordem = data.order && data.order[0] ? data.order[0] : { column: inicial, dir: "asc" };
            const coluna = colunas[ordem.column - 1];
            const params = {
                offset: data.start,
                limit: data.length,
                ordem: JSON.stringify([{ campo: ordenacao[ordem.column] || (coluna && coluna.coluna) || "vencimento", ordem: ordem.dir }]),
                colunas: colunas.map((c) => c.coluna).join(","),
            };
            Object.entries(getFiltros()).forEach(([k, v]) => { if (v !== "" && v !== undefined) params[k] = v; });

            api_get("/cheque_emitido/", params)
                .then((response) => {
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
                    toastr["error"](status === "403"
                        ? "Você não tem permissão para consultar os cheques emitidos (117.01)."
                        : status === "422" ? "O filtro avançado tem uma condição inválida. Revise o filtro." : "Não foi possível carregar os cheques emitidos. Tente novamente.");
                });
        },
    });
    if (aoCarregar) tabela.on("draw", () => aoCarregar(tabela.page.info().recordsDisplay, ultimoResumo));
    return { tabela, ordenacao };
}

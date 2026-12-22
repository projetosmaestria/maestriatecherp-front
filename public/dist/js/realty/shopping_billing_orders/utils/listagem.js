import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";
import { base, botaoMaisAcoes, escapar, moeda } from "../../../helpers/acoes_registro.js";
import { itensMenu } from "./acoes.js";

/*
 * Grid da listagem de ordens de faturamento do Shopping, com as colunas escolhidas pelo usuário (catálogo de
 * GET /grid_preferencia/ordens_shopping). Clique na linha abre a prévia (index.js); duplo clique ou Enter abre a ordem.
 */

export const TIPOS = { C: "Condomínio", P: "Publicidade" };
const SITUACOES = { A: ["warning", "Sem prévia"], P: ["info", "Com prévia"], F: ["success", "Faturada"] };

export function seloSituacao(r) {
    const [cor, texto] = SITUACOES[r.situacao] || ["light", r.situacao];
    return `<span class="badge badge-${cor}">${escapar(texto)}</span>`;
}

/** "Valor das ordens R$ x · Extras R$ y · Total cobrado R$ z" dos registros dos filtros. */
export const textoTotais = (t) => `Valor das ordens <b class="grid-numero">${moeda(t.valor)}</b> · Extras <b class="grid-numero">${moeda(t.extras)}</b> · Total cobrado <b class="grid-numero">${moeda(t.cobrado)}</b>`;

/** Por que a ordem não pode ser alterada nem excluída. */
export const motivoFechado = (r) => (r.situacao === "F" ? "A ordem já foi faturada. Para mudar, estorne a ordem." : "");

function colunaAcoes(r) {
    const editar = `${base()}/realty/shopping_billing_orders/edit/${encodeURIComponent(r.codigo)}`;
    const motivo = motivoFechado(r);
    return `
        <div class="btn-group">
            <a href="${base()}/realty/shopping_billing_orders/view/${encodeURIComponent(r.codigo)}" class="btn btn-sm btn-light border">Ver</a>
            ${botaoMaisAcoes(itensMenu(r))}
            <a ${motivo ? `href="#" data-indisponivel="${escapar(motivo)}"` : linkPermitido(editar, "alterar")} class="btn btn-sm btn-light border${motivo ? " text-muted" : ""}" title="Editar"><i class="fas fa-pen"></i></a>
        </div>`;
}

// Desenho das colunas próprias da tela (pelo tipo do catálogo); as demais usam formatarValor()
const DESENHOS = {
    ordem: (r) => `<div class="grid-titulo">${escapar(r.descricao || `Ordem ${r.numero}`)}</div><div class="grid-subtitulo">Ordem ${escapar(r.numero)}</div>`,
    tipo_ordem: (r) => escapar(TIPOS[r.servico] || r.servico),
    empresa: (r) => `<div>${escapar(r.empresa_nome || `Empresa ${r.filial}`)}</div><div class="grid-subtitulo">Empresa ${escapar(r.filial)}</div>`,
    situacao_ordem: seloSituacao,
};
// Colunas principais (1 a 3) são as últimas a ir para o "+"
const PRIORIDADE = { descricao: 1, total: 2, situacao: 3, vencimento: 4 };
const DIREITA = new Set(["moeda", "quantidade", "numero"]);
const SEM_QUEBRA = new Set(["data", "sn", "tipo_ordem", "situacao_ordem"]);

const desenharCelula = (c, r) => (DESENHOS[c.tipo] ? DESENHOS[c.tipo](r, c) : formatarValor(c, r[c.dado]));

function htmlTabela(colunas) {
    return `
        <table id="datatable-ordens-lista" class="table grid-padrao">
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
 * Cria a grid com as colunas escolhidas. Devolve { tabela, ordenacao } — ordenacao: índice da coluna -> campo da API.
 * aoCarregar({ total, totais }) recebe a quantidade e os valores de todos os registros dos filtros; aoLinha(registro),
 * cada ordem carregada.
 */
export function criarListagem({ getFiltros, aoCarregar, colunas, aoLinha }) {
    $("#datatable-list-ordens").html(htmlTabela(colunas));
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    const ultima = colunas.length + 1;
    const colunaInicial = Math.max(colunas.findIndex((c) => c.coluna === "vencimento"), 0) + 1;

    const tabela = $("#datatable-ordens-lista").DataTable({
        responsive: true,
        autoWidth: false,
        processing: true,
        serverSide: true,
        searching: false,
        pageLength: 25,
        lengthMenu: [[10, 25, 50, 100], [10, 25, 50, 100]],
        // Vencimento mais novo primeiro
        order: [[colunaInicial, "desc"]],
        language: IDIOMA_DATATABLE,
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: [
            { targets: 0, orderable: false, checkboxes: { selectRow: true }, responsivePriority: 3 },
            ...colunas.map((c, i) => ({
                targets: i + 1,
                orderable: !!c.ordem || !!c.sql,
                responsivePriority: prioridadeColuna(PRIORIDADE, c, i),
                className: DIREITA.has(c.tipo) ? "text-right text-nowrap" : SEM_QUEBRA.has(c.tipo) ? "text-nowrap" : "",
            })),
            { targets: ultima, orderable: false, responsivePriority: 2, className: "text-right text-nowrap" },
        ],
        select: { style: "multi", selector: "td:first-child" },
        ajax: (data, callback) => {
            const ordem = data.order && data.order[0] ? data.order[0] : { column: colunaInicial, dir: "desc" };
            const coluna = colunas[ordem.column - 1];
            const params = {
                offset: data.start,
                limit: data.length,
                ordem: JSON.stringify([{ campo: ordenacao[ordem.column] || (coluna && coluna.coluna) || "vencimento", ordem: ordem.dir }]),
                colunas: colunas.map((c) => c.coluna).join(","),
                ...getFiltros(),
            };

            api_get("/shp_ordem_fatur/", params)
                .then((response) => {
                    if (!response || !Array.isArray(response.data)) throw new Error("resposta inválida");
                    const total = Number(response.total) || 0;
                    if (aoLinha) response.data.forEach(aoLinha);
                    callback({
                        draw: data.draw,
                        recordsTotal: total,
                        recordsFiltered: total,
                        data: response.data.map((r) => [r.codigo, ...colunas.map((c) => desenharCelula(c, r)), colunaAcoes(r)]),
                    });
                    if (aoCarregar) aoCarregar({ total, totais: response.totais });
                })
                .catch(() => {
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    toastr["error"]("Não foi possível carregar as ordens. Tente novamente.");
                });
        },
    });
    return { tabela, ordenacao };
}

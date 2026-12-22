import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";
import { base, botaoMaisAcoes, dataBr, escapar, moeda } from "../../../helpers/acoes_registro.js";
import { itensMenu } from "./acoes.js";

/*
 * Grid da listagem de extras do Shopping, com as colunas escolhidas pelo usuário (catálogo de
 * GET /grid_preferencia/extras_shopping). Clique na linha abre a prévia (index.js); duplo clique ou Enter abre o extra.
 */

export const TIPOS = { C: "Condomínio", P: "Publicidade", M: "Individual" };

export function seloSituacao(r) {
    if (r.situacao === "F") return `<span class="badge badge-success">${r.nota ? `Nota ${escapar(r.nota)}` : "Faturado"}</span>`;
    if (r.situacao === "O") return `<span class="badge badge-info">Ordem ${escapar(r.ordem)}</span>`;
    return '<span class="badge badge-warning">Em aberto</span>';
}

/** Crédito em destaque e com o sinal: abate da cobrança. */
export const valorDc = (r) => (r.deb_cre === "C"
    ? `<span class="grid-numero text-success" title="Crédito: abate da cobrança">− ${moeda(r.valor)}</span>`
    : `<span class="grid-numero">${moeda(r.valor)}</span>`);

/** "R$ x de débitos · R$ y de créditos · saldo R$ z" dos registros dos filtros. */
export const textoTotais = (t) => `Débitos <b class="grid-numero">${moeda(t.debitos)}</b> · Créditos <b class="grid-numero text-success">${moeda(t.creditos)}</b> · Saldo <b class="grid-numero">${moeda(t.saldo)}</b>`;

function colunaAcoes(r) {
    const editar = `${base()}/realty/shopping_extras/edit/${encodeURIComponent(r.codigo)}`;
    return `
        <div class="btn-group">
            <a href="${base()}/realty/shopping_extras/view/${encodeURIComponent(r.codigo)}" class="btn btn-sm btn-light border">Ver</a>
            ${botaoMaisAcoes(itensMenu(r))}
            <a ${r.situacao === "A" ? linkPermitido(editar, "alterar") : `href="#" data-indisponivel="${escapar(motivoFechado(r))}"`} class="btn btn-sm btn-light border${r.situacao === "A" ? "" : " text-muted"}" title="Editar"><i class="fas fa-pen"></i></a>
        </div>`;
}

/** Por que o extra não pode ser alterado nem excluído. */
export function motivoFechado(r) {
    if (r.situacao === "F") return r.nota ? `O extra já está na nota ${r.nota}.` : "O extra já foi faturado.";
    if (r.situacao === "O") return `O extra está na ordem de faturamento ${r.ordem}.`;
    return "";
}

// Desenho das colunas próprias da tela (pelo tipo do catálogo); as demais usam formatarValor()
const DESENHOS = {
    codigo: (r) => `<span class="grid-numero">${escapar(r.numero)}</span>`,
    vencimento: (r) => (r.vencimento ? `<span class="grid-numero">${dataBr(r.vencimento)}</span>` : '<span class="badge badge-light border">Sem vencimento</span>'),
    box: (r) => `<div class="grid-titulo">${escapar(r.box_nome)}</div><div class="grid-subtitulo">${escapar(r.locatario_nome || "Sem locatário nesta empresa")}</div>`,
    servico: (r) => `<div>${escapar(r.servico_nome)}</div><div class="grid-subtitulo">${escapar(r.observacao)}</div>`,
    valor_dc: valorDc,
    tipo_extra: (r) => escapar(TIPOS[r.tipo] || r.tipo),
    empresa: (r) => `<div>${escapar(r.empresa_nome || `Empresa ${r.filial}`)}</div><div class="grid-subtitulo">Empresa ${escapar(r.filial)}</div>`,
    situacao_extra: seloSituacao,
    nota: (r) => (r.nota ? `<span class="grid-numero">${escapar(r.nota)}</span>${r.nota_cancelada === "S" ? ' <span class="badge badge-danger">Cancelada</span>' : ""}` : '<span class="grid-subtitulo">—</span>'),
};
// Colunas principais (1 a 3) são as últimas a ir para o "+"
const PRIORIDADE = { box: 1, valor: 2, situacao: 3, vencimento: 4 };
const DIREITA = new Set(["moeda", "quantidade", "numero", "codigo", "valor_dc", "coeficiente", "nota"]);
const SEM_QUEBRA = new Set(["data", "sn", "vencimento", "situacao_extra", "tipo_extra"]);

function desenharCelula(c, r) {
    if (DESENHOS[c.tipo]) return DESENHOS[c.tipo](r, c);
    if (c.tipo === "coeficiente") return `<span class="grid-numero">${(Number(r[c.dado]) || 0).toLocaleString("pt-BR", { minimumFractionDigits: 6, maximumFractionDigits: 6 })}</span>`;
    return formatarValor(c, r[c.dado]);
}

function htmlTabela(colunas) {
    return `
        <table id="datatable-extras-lista" class="table grid-padrao">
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
 * cada extra carregado.
 */
export function criarListagem({ getFiltros, aoCarregar, colunas, aoLinha }) {
    $("#datatable-list-extras").html(htmlTabela(colunas));
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    const ultima = colunas.length + 1;
    const colunaInicial = Math.max(colunas.findIndex((c) => c.coluna === "vencimento"), 0) + 1;

    const tabela = $("#datatable-extras-lista").DataTable({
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

            api_get("/shp_extra/", params)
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
                    toastr["error"]("Não foi possível carregar os extras. Tente novamente.");
                });
        },
    });
    return { tabela, ordenacao };
}

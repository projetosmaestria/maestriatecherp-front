import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";
import { botaoMaisAcoes, escapar, base } from "../../../helpers/acoes_registro.js";
import { seloSituacao, seloTermo, nomeCliente, cidadeUf } from "./comum.js";
import { menuAcoes } from "./acoes.js";

/*
 * Grid de PPCP > Retrabalhos, com as colunas escolhidas pelo usuário (GET /grid_preferencia/retrabalhos).
 * Tipos próprios do catálogo: retrabalho (número + ID da planilha), pedido, cliente (com cidade/UF), situacao (selo) e
 * termo (selo da situação do último termo de entrega); "Despesas a aprovar" vira um selo quando há alguma.
 * Os registros da página ficam em `registros` (código -> linha da API).
 */

export const registros = new Map();
const vazio = '<span class="grid-subtitulo">—</span>';

function colunaAcoes(r) {
    return `
        <div class="btn-group">
            <a href="${base()}/ppcp/reworks/view/${r.codigo}" class="btn btn-sm btn-light border">Ver</a>
            ${botaoMaisAcoes(menuAcoes(r))}
        </div>`;
}

const DESENHOS = {
    retrabalho: (r) => `<div class="grid-titulo grid-numero">${escapar(r.codigo)}${r.qtd_anexos ? ` <i class="fas fa-camera text-muted small" title="${escapar(r.qtd_anexos)} foto(s)/arquivo(s)"></i>` : ""}</div>${r.id_origem ? `<div class="grid-subtitulo">Planilha ${escapar(r.id_origem)}</div>` : ""}`,
    pedido: (r) => (r.pedido ? `<div class="grid-numero">${escapar(r.pedido_numero)}</div>${r.op ? `<div class="grid-subtitulo">OP ${escapar(r.op)}</div>` : ""}` : (r.op ? `<div class="grid-numero">OP ${escapar(r.op)}</div>` : vazio)),
    cliente: (r) => (nomeCliente(r) ? `<div class="grid-titulo">${escapar(nomeCliente(r))}</div>${cidadeUf(r) ? `<div class="grid-subtitulo">${escapar(cidadeUf(r))}</div>` : ""}` : vazio),
    situacao: (r) => seloSituacao(r.situacao),
    termo: (r) => seloTermo(r.termo_situacao),
};
const VALORES = {
    classificacao: (r) => (r.classificacao_nome ? escapar(r.classificacao_nome) : '<span class="grid-subtitulo">Sem classificação</span>'),
    descricao: (r) => `<span title="${escapar(r.descricao)}">${escapar(String(r.descricao || "").slice(0, 120))}${String(r.descricao || "").length > 120 ? "…" : ""}</span>`,
    produto: (r) => (r.produto ? `<div>${escapar(r.produto_descricao || "")}</div><div class="grid-subtitulo">Cód. ${escapar(r.produto)}</div>` : vazio),
    op: (r) => (r.op ? `<span class="grid-numero">${escapar(r.op)}</span>` : vazio),
    op_retrabalho: (r) => (r.op_retrabalho ? `<span class="grid-numero">${escapar(r.op_retrabalho)}</span>` : vazio),
    // Despesas aguardando aprovação: selo quando há alguma (o clique abre o cadastro na seção de despesas)
    despesas_pendentes: (r) => (Number(r.despesas_pendentes)
        ? `<a href="${base()}/ppcp/reworks/view/${r.codigo}#despesas" class="badge badge-warning" title="Abrir as despesas do retrabalho">${Number(r.despesas_pendentes)} a aprovar</a>` : vazio),
};
const PRIORIDADE = { codigo: 1, cliente: 4, situacao: 5, pedido: 6, classificacao: 7, data_ocorrencia: 8, dealer: 9 };
const DIREITA = new Set(["moeda", "quantidade"]);

function desenharCelula(c, r) {
    if (VALORES[c.coluna]) return VALORES[c.coluna](r);
    if (DESENHOS[c.tipo]) return DESENHOS[c.tipo](r);
    const v = c.dado ? r[c.dado] : r[`col_${c.coluna}`];
    return formatarValor(c, v);
}

function htmlTabela(colunas) {
    return `
        <table id="datatable-retrabalhos-lista" class="table grid-padrao">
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
 * Cria a grid com as colunas escolhidas. aoCarregar(total, indicadores) recebe os totais por situação da API.
 * Devolve { tabela, campoOrdem } — campoOrdem: índice da coluna da grid -> campo de ordenação da API.
 */
export function criarListagem({ getFiltros, aoCarregar, colunas }) {
    $("#grid-lista").html(htmlTabela(colunas));
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    const campoOrdem = (i) => ordenacao[i] || (colunas[i - 1] && colunas[i - 1].coluna) || "codigo";
    const ultima = colunas.length + 1;
    // Os mais recentes primeiro
    const inicial = colunas.findIndex((c) => c.coluna === "codigo") + 1 || 1;
    let indicadores = null;

    const tabela = $("#datatable-retrabalhos-lista").DataTable({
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
                className: DIREITA.has(c.tipo) ? "text-right text-nowrap" : c.tipo === "data" ? "text-nowrap" : "",
            })),
            { targets: ultima, orderable: false, responsivePriority: 2, className: "text-right text-nowrap" },
        ],
        select: { style: "multi", selector: "td:first-child" },
        ajax: (data, callback) => {
            const ordem = data.order && data.order[0] ? data.order[0] : { column: inicial, dir: "desc" };
            const params = {
                offset: data.start,
                limit: data.length,
                ordem: JSON.stringify([{ campo: campoOrdem(ordem.column), ordem: ordem.dir }]),
                colunas: colunas.map((c) => c.coluna).join(","),
            };
            Object.entries(getFiltros()).forEach(([k, v]) => { if (v !== "" && v !== undefined) params[k] = v; });

            api_get("/retrabalho", params)
                .then((response) => {
                    if (typeof response === "string") throw new Error(response);
                    const lista = response && Array.isArray(response.data) ? response.data : [];
                    const total = response && response.total ? parseInt(response.total, 10) : 0;
                    indicadores = response && response.indicadores ? response.indicadores : null;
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
                    indicadores = null;
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    const status = erro && erro.message ? (erro.message.match(/HTTP error: (\d+)/) || [])[1] : "";
                    toastr["error"](status === "403"
                        ? "Você não tem permissão para consultar os retrabalhos (1048.01)."
                        : status === "422" ? "O filtro avançado tem uma condição inválida. Revise o filtro." : "Não foi possível carregar os retrabalhos. Tente novamente.");
                });
        },
    });
    if (aoCarregar) tabela.on("draw", () => aoCarregar(tabela.page.info().recordsDisplay, indicadores));
    return { tabela, campoOrdem };
}

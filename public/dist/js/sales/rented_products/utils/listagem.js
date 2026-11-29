import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";
import { botaoMaisAcoes, itensMenu, escapar, dataBr } from "../../../helpers/acoes_registro.js";

/*
 * Grid de Vendas > Relatórios gerenciais > Produtos locados, nas três visões:
 *   itens            uma linha por série locada (GET /grid_preferencia/produtos_locados); o clique na linha abre o
 *                    rastreio da série;
 *   produto/cliente  uma linha por produto ou por cliente (GET /grid_preferencia/produtos_locados_resumo); a coluna
 *                    do agrupamento vem antes das escolhidas, e o clique na linha mostra as séries daquele produto/cliente.
 * Coluna 0: caixa de seleção (padrão das listagens). A API responde 403 com o caminho da permissão sem 1042.01: o
 * aviso aparece no lugar da grid.
 */

export const ID_GRID = "datatable-produtos-locados";

export const SELOS = { L: "badge-primary", D: "badge-success", R: "badge-warning", N: "badge-secondary", V: "badge-dark" };
const DICAS = {
    R: "Não há devolução registrada, mas a série voltou depois numa nota de entrada (transação de retorno sem o controle de locação)",
    N: "A série foi locada de novo depois, sem a devolução desta locação registrada",
    V: "Saída por transação de venda: não é uma locação",
};
const vazio = '<span class="grid-subtitulo">—</span>';
const numero = (v) => (v === null || v === undefined ? vazio : `<span class="grid-numero">${(Number(v) || 0).toLocaleString("pt-BR")}</span>`);

/** Texto da nota da devolução/retorno ("NF 123 · sem registro (transação 83)"). */
export function textoRetorno(r) {
    const ret = r.retorno;
    if (!ret || !ret.numero) return "";
    return `NF ${ret.numero}${ret.tipo === "nota" ? ` · sem registro${ret.transacao ? ` (transação ${ret.transacao})` : ""}` : ""}`;
}

function desenharCelula(c, r) {
    switch (c.tipo) {
        case "serie":
            return `<div class="grid-titulo grid-numero">${escapar(r.serie)}</div>${r.lote ? `<div class="grid-subtitulo">Lote ${escapar(r.lote)}</div>` : ""}`;
        case "produto":
            return `<div class="grid-titulo">${escapar(r.produto_descricao)}</div><div class="grid-subtitulo"><span class="grid-numero">${escapar(r.produto || "")}</span>${r.num_fabricante ? ` · ${escapar(r.num_fabricante)}` : ""}</div>`;
        case "situacao_locacao": {
            const dica = DICAS[r.situacao] || (r.devolucao_invalida ? "A devolução gravada é de uma nota cancelada ou que não existe mais: não vale" : "");
            return `<span class="badge ${SELOS[r.situacao] || "badge-light border"}"${dica ? ` title="${escapar(dica)}"` : ""}>${escapar(r.situacao_texto || r.situacao)}</span>${r.devolucao_invalida ? ' <i class="fas fa-exclamation-triangle text-warning" title="A devolução gravada é de uma nota cancelada ou que não existe mais: não vale"></i>' : ""}`;
        }
        case "nota":
            return `<div class="grid-numero">${escapar(r.numero_nf || "")}</div><div class="grid-subtitulo">${escapar(r.empresa_nome || "")}</div>`;
        case "retorno": {
            if (!r.data_retorno && !r.retorno) return vazio;
            const nota = textoRetorno(r);
            return `<div class="grid-numero">${dataBr(r.data_retorno) || "—"}</div>${nota ? `<div class="grid-subtitulo">${escapar(nota)}</div>` : ""}`;
        }
        case "numero":
            return numero(r[c.dado]);
        default:
            if (c.coluna === "cliente") {
                if (!r.cliente_nome) return vazio;
                return `<div class="grid-titulo">${escapar(r.cliente_nome)}${r.cliente_ativo === false ? ' <span class="badge badge-light border">inativo</span>' : ""}</div>${r.cidade_uf ? `<div class="grid-subtitulo">${escapar(r.cidade_uf)}</div>` : ""}`;
            }
            if (c.coluna === "agrupamento") {
                const sub = r.num_fabricante || r.cidade_uf || "";
                return `<div class="grid-titulo">${escapar(r.agrupamento_nome)}</div><div class="grid-subtitulo"><span class="grid-numero">${escapar(r.agrupamento || "")}</span>${sub ? ` · ${escapar(sub)}` : ""}</div>`;
            }
            if (!r[c.dado] && c.tipo === "texto") return vazio;
            return formatarValor(c, r[c.dado]);
    }
}

export function menuDaLinha(r, visao) {
    const consultar = [];
    const filtrar = [];
    if (visao === "itens") {
        consultar.push(["rastreio", "fa-route", "Rastreio da série"]);
        consultar.push(["abrir-nota", "fa-file-invoice", "Abrir a nota de locação"]);
        if (r.retorno && r.retorno.nota_id) consultar.push(["abrir-retorno", "fa-file-import", "Abrir a nota de devolução/retorno"]);
        if (r.cliente) consultar.push(["abrir-cliente", "fa-user", "Abrir o cliente"]);
        if (r.produto) consultar.push(["abrir-produto", "fa-box", "Abrir o produto"]);
        filtrar.push(["serie-historico", "fa-history", "Todas as locações desta série"]);
        if (r.cliente) filtrar.push(["filtrar-cliente", "fa-user-tag", "Só deste cliente"]);
        if (r.produto) filtrar.push(["filtrar-produto", "fa-tag", "Só deste produto"]);
    } else if (visao === "produto") {
        if (r.agrupamento) consultar.push(["abrir-produto", "fa-box", "Abrir o produto"]);
        filtrar.push(["filtrar-produto", "fa-list", "Ver as séries deste produto"]);
    } else {
        if (r.agrupamento) consultar.push(["abrir-cliente", "fa-user", "Abrir o cliente"]);
        filtrar.push(["filtrar-cliente", "fa-list", "Ver as séries deste cliente"]);
    }
    return itensMenu([["Consultar", consultar], ["Filtrar o relatório", filtrar]], { atributo: "acao-pl", codigo: r.id });
}

function colunaAcoes(r, visao) {
    const ver = visao === "itens"
        ? `<button type="button" class="btn btn-sm btn-light border" data-acao-pl="rastreio" data-codigo="${escapar(r.id)}" title="Rastreio da série (todos os movimentos)">Rastreio</button>`
        : `<button type="button" class="btn btn-sm btn-light border" data-acao-pl="${visao === "produto" ? "filtrar-produto" : "filtrar-cliente"}" data-codigo="${escapar(r.id)}" title="Ver as séries">Séries</button>`;
    return `<div class="btn-group">${ver}${botaoMaisAcoes(menuDaLinha(r, visao))}</div>`;
}

const ehNumero = (c) => ["numero", "quantidade", "moeda"].includes(c.tipo);

function htmlTabela(colunas) {
    return `
        <table id="${ID_GRID}" class="table grid-padrao">
            <thead>
                <tr>
                    <th></th>
                    ${colunas.map((c) => `<th${ehNumero(c) ? ' class="text-right"' : ""}>${escapar(c.rotulo)}</th>`).join("")}
                    <th></th>
                </tr>
            </thead>
            <tbody></tbody>
        </table>`;
}

// Ordem em que as colunas ficam quando falta espaço (celular): série, produto/agrupamento, situação, cliente...
const PRIORIDADE = { serie: 1, agrupamento: 1, produto: 4, situacao: 5, locados: 5, cliente: 6, series: 6, dias: 7, data_locacao: 8, nota: 9 };

/**
 * Cria a grid da visão. Devolve { tabela, ordenacao } (índice da coluna -> campo de ordenação da API) e lembra as
 * linhas da página em `registros` (id -> linha) para as ações.
 */
export function criarListagem({ visao, agruparRotulo, getFiltros, aoCarregar, colunas: escolhidas, registros }) {
    const colunas = [
        ...(visao !== "itens" ? [{ coluna: "agrupamento", rotulo: agruparRotulo, tipo: "texto", dado: "agrupamento_nome", ordem: "agrupamento_nome" }] : []),
        ...escolhidas,
    ];
    $("#grid-lista").html(htmlTabela(colunas));
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    const ultima = colunas.length + 1;
    // Série a série: as locações mais recentes primeiro; somadas: pelo nome do produto/cliente
    const indiceData = colunas.findIndex((c) => c.coluna === "data_locacao");
    const ordemInicial = visao === "itens" ? (indiceData >= 0 ? [[indiceData + 1, "desc"]] : [[1, "asc"]]) : [[1, "asc"]];

    const tabela = $(`#${ID_GRID}`).DataTable({
        responsive: true,
        autoWidth: false,
        processing: true,
        serverSide: true,
        searching: false,
        pageLength: 25,
        lengthMenu: [[10, 25, 50, 100], [10, 25, 50, 100]],
        order: ordemInicial,
        language: IDIOMA_DATATABLE,
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: [
            { targets: 0, orderable: false, checkboxes: { selectRow: true }, responsivePriority: 3 },
            ...colunas.map((c, i) => ({
                targets: i + 1,
                orderable: !!c.ordem,
                responsivePriority: prioridadeColuna(PRIORIDADE, c, i),
                className: ehNumero(c) ? "text-right text-nowrap" : ["produto", "cliente", "agrupamento"].includes(c.coluna) ? "grid-quebra" : "",
            })),
            { targets: ultima, orderable: false, responsivePriority: 2, className: "text-right text-nowrap" },
        ],
        select: { style: "multi", selector: "td:first-child" },
        ajax: async (data, callback) => {
            const ordem = data.order && data.order[0] ? data.order[0] : { column: 1, dir: "asc" };
            const params = new URLSearchParams({
                offset: data.start,
                limit: data.length,
                ordem: JSON.stringify([{ campo: ordenacao[ordem.column] || (visao === "itens" ? "data_locacao" : "agrupamento_nome"), ordem: ordem.dir }]),
                colunas: escolhidas.map((c) => c.coluna).join(","),
            });
            for (const [k, v] of Object.entries(getFiltros())) if (v !== "" && v !== undefined && v !== null) params.set(k, v);
            const r = await api_requisicao("GET", `/produtos_locados/?${params}`);
            if (!r.ok) {
                callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                // Sem 1042.01: o aviso da API com o caminho da liberação no lugar da grid
                const aviso = r.status === 403 ? r.mensagem : escapar(r.mensagem || "Não foi possível carregar o relatório. Tente novamente.");
                $(`#${ID_GRID} tbody`).html(`<tr><td colspan="${ultima + 1}"><div class="alert alert-warning mb-0"><i class="fas fa-lock mr-1"></i>${aviso}</div></td></tr>`);
                if (aoCarregar) aoCarregar(0, null, null);
                return;
            }
            const lista = Array.isArray(r.dados.data) ? r.dados.data : [];
            const total = Number(r.dados.total) || 0;
            registros.clear();
            lista.forEach((o) => registros.set(String(o.id), o));
            callback({
                draw: data.draw,
                recordsTotal: total,
                recordsFiltered: total,
                data: lista.map((o) => [o.id, ...colunas.map((c) => desenharCelula(c, o)), colunaAcoes(o, visao)]),
            });
            if (aoCarregar) aoCarregar(total, r.dados.totais || null, r.dados.avisos || null);
        },
    });
    return { tabela, ordenacao };
}

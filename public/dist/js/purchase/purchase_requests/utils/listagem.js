import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";
import { botaoMaisAcoes, escapar } from "../../../helpers/acoes_registro.js";
import { itensMenu } from "./acoes.js";

/* Grid da listagem de Compras > Solicitações de compra (API /solicitacoes_compra), com as colunas escolhidas pelo usuário. */

export const SITUACOES = {
    W: ["Aguardando", "warning"],
    A: ["Atendida", "success"],
    R: ["Rejeitada", "danger"],
};

const dataBr = (d) => (/^\d{4}-\d{2}-\d{2}/.test(String(d || "")) && String(d) > "1900" ? String(d).slice(0, 10).split("-").reverse().join("/") : "");
const qtd = (v) => (parseFloat(v) || 0).toLocaleString("pt-BR", { maximumFractionDigits: 5 });
const base = () => window.base_url || "";

/** Selo da situação; rejeitada mostra o motivo abaixo. */
export function seloSituacao(o) {
    const [nome, cor] = SITUACOES[o.situacao] || [o.situacao_nome || o.situacao, "secondary"];
    let html = `<span class="badge badge-${cor}">${escapar(nome)}</span>`;
    if (o.situacao === "R" && o.motivo_rejeicao) html += `<div class="grid-subtitulo mt-1 grid-quebra">${escapar(o.motivo_rejeicao)}</div>`;
    else if (o.situacao === "W" && o.em_cotacao) html += '<div class="grid-subtitulo mt-1">em cotação</div>';
    return html;
}

const colunaNumero = (o) => `<div class="grid-titulo grid-numero">${escapar(o.codigo)}</div><div class="grid-subtitulo text-nowrap">${dataBr(o.data)}</div>`;

function colunaProduto(o) {
    const codigos = [`<span class="grid-numero">${escapar(o.produto)}</span>`];
    if (o.referencia) codigos.push(`ref. <span class="grid-numero">${escapar(o.referencia)}</span>`);
    else if (o.num_fabricante) codigos.push(`fab. <span class="grid-numero">${escapar(o.num_fabricante)}</span>`);
    return `<div class="grid-titulo">${escapar(o.descricao || `Produto ${o.produto}`)}</div><div class="grid-subtitulo">${codigos.join(" · ")}${o.produto_ativo === "N" ? ' · <span class="text-danger">inativo</span>' : ""}</div>`;
}

const colunaQuantidade = (o) => `<span class="grid-numero text-nowrap">${qtd(o.quantidade)}</span> <span class="grid-subtitulo">${escapar(o.unidade || "")}</span>`;

function colunaDataEsperada(o) {
    if (!o.data_expec_receb) return '<span class="grid-subtitulo">—</span>';
    return `<span class="text-nowrap">${dataBr(o.data_expec_receb)}</span>${o.data_vencida ? '<div class="grid-subtitulo text-danger"><i class="fas fa-exclamation-circle mr-1"></i>vencida</div>' : ""}`;
}

function colunaCotacao(o) {
    if (!o.cotacao) return '<span class="grid-subtitulo">—</span>';
    const nomes = { EA: "em aberto", AP: "aprovada", RE: "cancelada" };
    return `<a href="${base()}/purchase/quotations/view/${encodeURIComponent(o.cotacao)}" class="grid-numero" title="Abrir a cotação ${escapar(o.cotacao)}">${escapar(o.cotacao)}</a>${o.cotacao_situacao ? `<div class="grid-subtitulo">${nomes[o.cotacao_situacao] || ""}</div>` : ""}`;
}

const colunaGeracao = (o) => (o.geracao === "A" ? '<span class="badge badge-info">Automática</span>' : '<span class="grid-subtitulo">Manual</span>');

function colunaAcoes(o) {
    const editar = o.situacao === "W" && !o.em_cotacao
        ? `<a ${linkPermitido(`${base()}/purchase/purchase_requests/edit/${o.codigo}`, "alterar")} class="btn btn-sm btn-light border" title="Editar"><i class="fas fa-pen"></i></a>`
        : "";
    return `
        <div class="btn-group">
            <a href="${base()}/purchase/purchase_requests/view/${o.codigo}" class="btn btn-sm btn-light border">Ver</a>
            ${editar}
            ${botaoMaisAcoes(itensMenu(o))}
        </div>`;
}

// Desenho das colunas próprias da tela (pelo tipo do catálogo); as demais usam formatarValor()
const DESENHOS = {
    numero_solicitacao: colunaNumero,
    produto_solicitado: colunaProduto,
    quantidade_unidade: colunaQuantidade,
    cotacao_ligada: colunaCotacao,
    situacao_solicitacao: seloSituacao,
    geracao: colunaGeracao,
};
const PRIORIDADE = { numero: 4, produto: 1, situacao: 5, quantidade: 6, solicitante: 7, data_expec_receb: 8, cotacao: 9 };
const DIREITA = new Set(["moeda", "quantidade", "quantidade_unidade"]);

function desenharCelula(c, o) {
    if (DESENHOS[c.tipo]) return DESENHOS[c.tipo](o);
    if (c.coluna === "data_expec_receb") return colunaDataEsperada(o);
    if (c.coluna === "solicitante") return escapar(o.solicitante_nome || "");
    if (c.coluna === "empresa") return escapar(o.empresa || (o.filial ? `Empresa ${o.filial}` : ""));
    if (c.coluna === "observacao") return `<span class="grid-quebra small">${escapar(o.observacao || "")}</span>`;
    return formatarValor(c, o[c.dado]);
}

function htmlTabela(colunas) {
    return `
        <table id="datatable-solicitacoes-lista" class="table grid-padrao">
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
 * Cria a grid com as colunas escolhidas (GET /grid_preferencia/solicitacoes_compra, na ordem).
 * Devolve { tabela, ordenacao, linhas } — ordenacao: índice da coluna -> campo de ordenação da API;
 * linhas(): os registros da página atual (para as ações em lote conferirem situação e empresa).
 */
export function criarListagem({ getFiltros, aoCarregar, colunas }) {
    $("#datatable-list-solicitacoes").html(htmlTabela(colunas));
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    const ultima = colunas.length + 1;
    let pagina = [];

    const tabela = $("#datatable-solicitacoes-lista").DataTable({
        responsive: true,
        autoWidth: false,
        processing: true,
        serverSide: true,
        searching: false,
        pageLength: 25,
        lengthMenu: [[10, 25, 50, 100], [10, 25, 50, 100]],
        order: [[1, "desc"]],
        language: IDIOMA_DATATABLE,
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: [
            { targets: 0, orderable: false, checkboxes: { selectRow: true }, responsivePriority: 3 },
            ...colunas.map((c, i) => ({
                targets: i + 1,
                orderable: !!c.ordem,
                responsivePriority: prioridadeColuna(PRIORIDADE, c, i),
                className: DIREITA.has(c.tipo) ? "text-right text-nowrap" : ["texto", "produto_solicitado", "situacao_solicitacao"].includes(c.tipo) ? "grid-quebra" : "",
            })),
            { targets: ultima, orderable: false, responsivePriority: 2, className: "text-right text-nowrap" },
        ],
        select: { style: "multi", selector: "td:first-child" },
        createdRow: (linha, dados) => $(linha).attr("data-codigo", dados.codigo),
        ajax: (data, callback) => {
            const ordem = data.order && data.order[0] ? data.order[0] : { column: 1, dir: "desc" };
            const filtros = getFiltros();
            const params = {
                offset: data.start,
                limit: data.length,
                ordem: JSON.stringify([{ campo: ordenacao[ordem.column] || "codigo", ordem: ordem.dir }]),
                situacao: filtros.situacao || "todas",
                colunas: colunas.map((c) => c.coluna).join(","),
            };
            ["texto", "filial", "solicitante", "em_cotacao", "data_inicio", "data_fim", "avancado"].forEach((k) => { if (filtros[k]) params[k] = filtros[k]; });

            api_get("/solicitacoes_compra/", params)
                .then((response) => {
                    const lista = response && Array.isArray(response.data) ? response.data : [];
                    pagina = lista;
                    const total = response && response.total ? parseInt(response.total, 10) : 0;
                    callback({
                        draw: data.draw,
                        recordsTotal: total,
                        recordsFiltered: total,
                        data: lista.map((o) => {
                            const linha = { codigo: o.codigo, 0: o.codigo };
                            colunas.forEach((c, i) => { linha[i + 1] = desenharCelula(c, o); });
                            linha[ultima] = colunaAcoes(o);
                            return linha;
                        }),
                    });
                })
                .catch(() => {
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    toastr["error"]("Não foi possível carregar as solicitações de compra. Tente novamente.");
                });
        },
    });
    if (aoCarregar) tabela.on("draw", () => aoCarregar(tabela.page.info().recordsDisplay));
    return { tabela, ordenacao, linhas: () => pagina };
}

import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";
import { botaoMaisAcoes } from "../../../helpers/acoes_registro.js";
import { itensMenu } from "./acoes.js";

/*
 * Grid de Compras > Cadastros > Setores de estoque, com as colunas escolhidas pelo usuário (catálogo em
 * GET /grid_preferencia/setores_estoque). A versão antiga (utils/datatable.js) continua como modal de busca de outras
 * telas e não muda.
 */

function escapar(texto) {
    return String(texto ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

const codigoEmpresa = (r) => (r.filial && typeof r.filial === "object" ? r.filial.codigo : r.filial);

function quantidade(qtd) {
    const n = Number(qtd) || 0;
    return n ? `<span class="grid-numero">${n.toLocaleString("pt-BR")}</span>` : '<span class="grid-subtitulo">Nenhum</span>';
}

/** Resumo das marcações em selos (estoque atual e "padrão" vêm em S/N e X/vazio, como o desktop grava). */
function marcacoes(r) {
    const selo = (t) => `<span class="badge badge-light border">${t}</span>`;
    const itens = [];
    if (r.est_atual === "S") itens.push(selo("Estoque atual"));
    if (r.estoque_real_vendas === "S") itens.push(selo("Real nas vendas"));
    if (r.considerar_necessidade_compra === "S") itens.push(selo("Necessidade de compra"));
    const padroes = [["padrao_venda", "vendas"], ["padrao_compra", "compras"], ["padrao_producao", "produção"]].filter(([c]) => r[c] === "X").map(([, t]) => t);
    if (padroes.length) itens.push(`<span class="badge badge-info">Padrão de ${padroes.join(", ")}</span>`);
    [["gerar_loteproducao", "Lote de produção"], ["site", "Site"], ["dropship", "Dropship"], ["gerar_bi", "BI"]].forEach(([c, t]) => { if (r[c] === "S") itens.push(selo(t)); });
    // Selos quebram em linhas (largura limitada) para a grid não esconder as colunas seguintes no "+"
    return itens.length ? `<div class="d-flex flex-wrap" style="gap:.25rem;max-width:16rem">${itens.join("")}</div>` : '<span class="grid-subtitulo">—</span>';
}

function colunaAcoes(r) {
    const base = window.base_url || "";
    // Sem a permissão Alterar (050.03) o clique mostra o aviso em vez de abrir a tela; ▾ = "Mais ações" (utils/acoes.js)
    return `
        <div class="btn-group">
            <a href="${base}/purchase/sectors/view/${r.codigo}" class="btn btn-sm btn-light border">Ver</a>
            <a ${linkPermitido(`${base}/purchase/sectors/edit/${r.codigo}`, "alterar")} class="btn btn-sm btn-light border" title="Editar"><i class="fas fa-pen"></i></a>
            ${botaoMaisAcoes(itensMenu(r))}
        </div>`;
}

// Desenho das colunas próprias da tela (pelo tipo do catálogo); as demais usam formatarValor()
const DESENHOS = {
    setor: (r) => `<div class="grid-titulo">${escapar(r.nome)}</div><div class="grid-subtitulo">Cód. ${escapar(r.codigo)}</div>`,
    codigo: (r) => `<span class="grid-numero">${escapar(r.codigo)}</span>`,
    empresa: (r) => `<div>${escapar(r.empresa_nome || "—")}</div>${codigoEmpresa(r) ? `<div class="grid-subtitulo">Empresa ${escapar(codigoEmpresa(r))}</div>` : ""}`,
    contagem: (r, c) => quantidade(r[c.dado]),
    marcacoes,
    situacao: (r) => (r.ativo === "N" ? '<span class="badge badge-secondary">Inativo</span>' : '<span class="badge badge-success">Ativo</span>'),
};
// Colunas principais (1 a 3) são as últimas a ir para o "+"; as demais seguem a ordem escolhida (prioridadeColuna)
const PRIORIDADE = { setor: 1 };
const DIREITA = new Set(["moeda", "quantidade", "contagem"]);

function desenharCelula(c, r) {
    if (DESENHOS[c.tipo]) return DESENHOS[c.tipo](r, c);
    return formatarValor(c, r[c.dado]);
}

function htmlTabela(colunas) {
    return `
        <table id="datatable-setores-lista" class="table grid-padrao">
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
 * Cria a grid com as colunas escolhidas (na ordem). Devolve { tabela, ordenacao } — ordenacao: índice da coluna ->
 * campo de ordenação da API.
 */
function criarListagem({ getFiltros, aoCarregar, colunas }) {
    $("#grid-lista").html(htmlTabela(colunas));
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    const ultima = colunas.length + 1;
    const colunaInicial = Math.max(colunas.findIndex((c) => c.coluna === "setor"), 0) + 1;

    const tabela = $("#datatable-setores-lista").DataTable({
        responsive: true,
        autoWidth: false,
        processing: true,
        serverSide: true,
        searching: false,
        pageLength: 25,
        lengthMenu: [[10, 25, 50, 100], [10, 25, 50, 100]],
        order: [[colunaInicial, "asc"]],
        language: IDIOMA_DATATABLE,
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: [
            { targets: 0, orderable: false, checkboxes: { selectRow: true }, responsivePriority: 3 },
            ...colunas.map((c, i) => ({
                targets: i + 1,
                orderable: !!c.ordem,
                responsivePriority: prioridadeColuna(PRIORIDADE, c, i),
                className: DIREITA.has(c.tipo) ? "text-right text-nowrap" : ["codigo", "data"].includes(c.tipo) ? "text-nowrap" : "",
            })),
            { targets: ultima, orderable: false, responsivePriority: 2, className: "text-right text-nowrap" },
        ],
        select: { style: "multi", selector: "td:first-child" },
        ajax: (dt, callback) => {
            const ordem = dt.order && dt.order[0] ? dt.order[0] : { column: colunaInicial, dir: "asc" };
            const params = {
                offset: dt.start,
                limit: dt.length,
                com_uso: "S",
                ordem: JSON.stringify([{ campo: ordenacao[ordem.column] || "nome", ordem: ordem.dir }]),
                colunas: colunas.map((c) => c.coluna).join(","),
            };
            Object.entries(getFiltros()).forEach(([k, v]) => { if (v !== "") params[k] = v; });

            api_get("/setor/", params)
                .then((resposta) => {
                    const lista = resposta && Array.isArray(resposta.data) ? resposta.data : [];
                    const total = resposta && resposta.total ? parseInt(resposta.total, 10) : 0;
                    callback({
                        draw: dt.draw,
                        recordsTotal: total,
                        recordsFiltered: total,
                        data: lista.map((r) => [r.codigo, ...colunas.map((c) => desenharCelula(c, r)), colunaAcoes(r)]),
                    });
                })
                .catch(() => {
                    callback({ draw: dt.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    toastr["error"]("Não foi possível carregar os setores. Tente novamente.");
                });
        },
    });
    // Resumo pelo desenho da grid: o DataTables descarta respostas antigas quando os filtros mudam rápido
    if (aoCarregar) tabela.on("draw", () => aoCarregar(tabela.page.info().recordsDisplay));
    return { tabela, ordenacao };
}

export { criarListagem, escapar };

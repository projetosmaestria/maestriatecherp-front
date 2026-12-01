import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { corDoTexto } from "../../../general/status/utils/cores.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";

/*
 * Grid de Compras > Cadastros > Departamentos, com as colunas escolhidas pelo usuário (catálogo em
 * GET /grid_preferencia/departamentos). A versão antiga (utils/datatable.js) fica como estava.
 */

function escapar(texto) {
    return String(texto ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

function data(d) {
    const texto = String(d || "").slice(0, 10);
    return /^\d{4}-\d{2}-\d{2}$/.test(texto) && texto > "1900-01-01" ? texto.split("-").reverse().join("/") : "—";
}

const corValida = (r) => (/^#[0-9a-f]{6}$/i.test(r.cor || "") ? r.cor : "#000000");

/** Selo com a cor do departamento (mesmo visual da prévia do formulário). */
function selo(r) {
    const cor = corValida(r);
    return `<span class="badge" style="background:${cor};color:${corDoTexto(cor)};border:1px solid rgba(0,0,0,.15)">${escapar(r.descricao)}</span>`;
}

function colunaAcoes(r) {
    const base = window.base_url || "";
    // Sem a permissão Alterar (409.03) o clique mostra o aviso em vez de abrir a tela
    const editar = `<a ${linkPermitido(`${base}/purchase/departaments/edit/${r.codigo}`, "alterar")} class="btn btn-sm btn-light border" title="Editar"><i class="fas fa-pen"></i></a>`;
    return `
        <div class="btn-group">
            <a href="${base}/purchase/departaments/view/${r.codigo}" class="btn btn-sm btn-light border">Ver</a>
            ${editar}
        </div>`;
}

const quantidade = (qtd) => {
    const n = Number(qtd) || 0;
    return n ? `<span class="grid-numero">${n.toLocaleString("pt-BR")}</span>` : '<span class="grid-subtitulo">Nenhum</span>';
};

// Desenho das colunas próprias da tela (pelo tipo do catálogo); as demais usam formatarValor()
const DESENHOS = {
    codigo: (r) => `<span class="grid-numero">${escapar(r.codigo)}</span>`,
    departamento: (r) => `<div class="grid-titulo">${selo(r)}</div><div class="grid-subtitulo">Cód. ${escapar(r.codigo)}</div>`,
    contagem: (r, c) => quantidade(r[c.dado]),
    situacao: (r, c) => (r[c.dado] === "N" ? '<span class="badge badge-secondary">Inativo</span>' : '<span class="badge badge-success">Ativo</span>'),
    cor: (r) => `<span class="d-inline-block align-middle mr-1 border rounded" style="width:1rem;height:1rem;background:${corValida(r)}"></span><span class="grid-numero">${escapar(corValida(r))}</span>`,
    data: (r, c) => `<span class="grid-numero">${data(r[c.dado])}</span>`,
};
// Departamento, caixa de seleção e Ver/Editar são as últimas a ir para o "+" (continuam visíveis no celular)
const PRIORIDADE = { descricao: 1 };
const DIREITA = new Set(["moeda", "quantidade", "contagem", "numero"]);

function desenharCelula(c, r) {
    if (DESENHOS[c.tipo]) return DESENHOS[c.tipo](r, c);
    return formatarValor(c, r[c.dado]);
}

function htmlTabela(colunas) {
    return `
        <table id="datatable-departamentos-lista" class="table grid-padrao">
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
 * Cria a grid com as colunas escolhidas (metadados de GET /grid_preferencia/departamentos, na ordem).
 * Devolve { tabela, ordenacao } — ordenacao: índice da coluna -> campo de ordenação da API.
 */
function criarListagem({ getFiltros, aoCarregar, colunas }) {
    $("#grid-lista").html(htmlTabela(colunas));
    const selecionavel = $(".tela").data("pode-excluir") !== 0;
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    const ultima = colunas.length + 1;
    const colunaInicial = Math.max(colunas.findIndex((c) => c.coluna === "descricao"), 0) + 1;

    const tabela = $("#datatable-departamentos-lista").DataTable({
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
            { targets: 0, orderable: false, checkboxes: { selectRow: true }, visible: selecionavel, responsivePriority: 2 },
            ...colunas.map((c, i) => ({
                targets: i + 1,
                orderable: !!c.ordem,
                responsivePriority: prioridadeColuna(PRIORIDADE, c, i),
                className: DIREITA.has(c.tipo) ? "text-right text-nowrap" : ["codigo", "data", "situacao", "cor"].includes(c.tipo) ? "text-nowrap" : "",
            })),
            { targets: ultima, orderable: false, responsivePriority: 3, className: "text-right text-nowrap" },
        ],
        select: { style: "multi", selector: "td:first-child" },
        ajax: (dt, callback) => {
            const ordem = dt.order && dt.order[0] ? dt.order[0] : { column: colunaInicial, dir: "asc" };
            const params = {
                offset: dt.start,
                limit: dt.length,
                ordem: JSON.stringify([{ campo: ordenacao[ordem.column] || "descricao", ordem: ordem.dir }]),
                colunas: colunas.map((c) => c.coluna).join(","),
                ...getFiltros(),
            };

            api_get("/departamento/", params)
                .then((resposta) => {
                    if (resposta === "HTTP error: 422") toastr["warning"]("O filtro avançado tem uma condição inválida. Revise o filtro.", "Filtro avançado");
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
                    toastr["error"]("Não foi possível carregar os departamentos. Tente novamente.");
                });
        },
    });
    // Resumo pelo desenho da grid: o DataTables descarta respostas antigas quando os filtros mudam rápido
    if (aoCarregar) tabela.on("draw", () => aoCarregar(tabela.page.info().recordsDisplay));
    return { tabela, ordenacao };
}

export { criarListagem, escapar };

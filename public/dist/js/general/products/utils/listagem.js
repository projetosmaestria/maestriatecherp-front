import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";
import { botaoMaisAcoes } from "../../../helpers/acoes_registro.js";
import { itensMenu } from "./acoes.js";

function escapar(texto) {
    return String(texto ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

const moeda = (v) => Number(v || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const quantidade = (v) => Number(v || 0).toLocaleString("pt-BR", { maximumFractionDigits: 3 });

function colunaAcoes(r) {
    const base = window.base_url || "";
    // Sem a permissão Alterar (009.03) o clique mostra o aviso em vez de abrir a tela
    const editar = `<a ${linkPermitido(`${base}/general/products/edit/${r.codigo}`, "alterar")} class="btn btn-sm btn-light border" title="Editar"><i class="fas fa-pen"></i></a>`;
    return `
        <div class="btn-group">
            <a href="${base}/general/products/view/${r.codigo}" class="btn btn-sm btn-light border">Ver</a>
            ${editar}
            ${botaoMaisAcoes(itensMenu(r))}
        </div>`;
}

function colunaProduto(r) {
    const detalhes = [`Cód. ${r.codigo}`];
    if (r.num_original) detalhes.push(`Ref. ${escapar(r.num_original)}`);
    const grade = Number(r.grade) ? ' <span class="badge badge-info" title="Produto gerado por uma grade">Grade</span>' : "";
    return `<div class="grid-titulo">${escapar(r.descricao)}${grade}${seloDestaque(r)}</div><div class="grid-subtitulo">${detalhes.join(" · ")}</div>`;
}

// "Destacar" do menu Mais ações (009.44, DESTACAR_GRID): selo no nome e a linha com a classe .linha-destacada (telas.css)
const seloDestaque = (r) => (r.destacar_grid === "S" ? ' <span class="badge badge-destaque" title="Produto destacado (Mais ações &gt; Destacar)"><i class="fas fa-star mr-1" aria-hidden="true"></i>Destacado</span>' : "");
const destacados = new Set();

function colunaGrupo(r) {
    if (!r.grupo_nome) return "—";
    const subgrupo = r.subgrupo_nome
        ? `<div class="grid-subtitulo">${escapar(r.subgrupo_nome)}</div>`
        : Number(r.subgrupo) ? '<div class="grid-subtitulo text-warning" title="O subgrupo gravado não existe neste grupo">Subgrupo inválido</div>' : "";
    return `<div>${escapar(r.grupo_nome)}</div>${subgrupo}`;
}

// Desenho das colunas próprias da tela; as demais usam formatarValor() pelo tipo do catálogo
const DESENHOS = {
    produto: colunaProduto,
    grupo: colunaGrupo,
    num_fabricante: (r) => (r.num_fabricante ? `<span class="grid-numero">${escapar(r.num_fabricante)}</span>` : "—"),
    marca: (r) => escapar(r.marca_nome) || "—",
    unidade: (r) => escapar(r.unidade) || '<span class="text-warning" title="Produto sem unidade de medida">—</span>',
    preco: (r) => `<span class="grid-numero">${moeda(r.preco)}</span>`,
    estoque: (r) => `<span class="grid-numero${Number(r.estoque) < 0 ? " text-danger" : ""}">${quantidade(r.estoque)}</span>`,
    ativo: (r) => (r.ativo === "N" ? '<span class="badge badge-secondary">Inativo</span>' : '<span class="badge badge-success">Ativo</span>'),
};
// Colunas principais (1 a 3) são as últimas a ir para o "+"; as demais seguem a ordem escolhida (prioridadeColuna)
const PRIORIDADE = { produto: 1, preco: 4, estoque: 5, grupo: 6, num_fabricante: 7, unidade: 8, marca: 9, ativo: 10 };
const DIREITA = new Set(["moeda", "quantidade", "numero"]);

function htmlTabela(colunas) {
    return `
        <table id="datatable-produtos-lista" class="table grid-padrao">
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
 * Cria a grid com as colunas escolhidas (metadados de GET /grid_preferencia/produtos, na ordem).
 * Devolve { tabela, ordenacao } — ordenacao: índice da coluna -> campo de ordenação da API.
 */
function criarListagem({ getFiltros, aoCarregar, colunas }) {
    $("#grid-lista").html(htmlTabela(colunas));
    const selecionavel = $(".tela").data("pode-excluir") !== 0;
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    const ultima = colunas.length + 1;

    const tabela = $("#datatable-produtos-lista").DataTable({
        responsive: true,
        autoWidth: false,
        processing: true,
        serverSide: true,
        searching: false,
        pageLength: 25,
        lengthMenu: [[10, 25, 50, 100], [10, 25, 50, 100]],
        order: [[1, "asc"]],
        language: IDIOMA_DATATABLE,
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: [
            { targets: 0, orderable: false, checkboxes: { selectRow: true }, visible: selecionavel, responsivePriority: 3 },
            ...colunas.map((c, i) => ({
                targets: i + 1,
                orderable: !!c.ordem,
                responsivePriority: prioridadeColuna(PRIORIDADE, c, i),
                className: DIREITA.has(c.tipo) ? "text-right" : c.tipo === "data" ? "text-nowrap" : "",
            })),
            { targets: ultima, orderable: false, responsivePriority: 2, className: "text-right text-nowrap" },
        ],
        select: { style: "multi", selector: "td:first-child" },
        createdRow: (tr, dados) => $(tr).toggleClass("linha-destacada", destacados.has(String(dados[0]))),
        ajax: (data, callback) => {
            const ordem = data.order && data.order[0] ? data.order[0] : { column: 1, dir: "asc" };
            const params = {
                offset: data.start,
                limit: data.length,
                ordem: JSON.stringify([{ campo: ordenacao[ordem.column] || "descricao", ordem: ordem.dir }]),
                colunas: colunas.map((c) => c.coluna).join(","),
                ...getFiltros(),
            };

            api_get("/produto/cadastro", params)
                .then((response) => {
                    const lista = response && Array.isArray(response.data) ? response.data : [];
                    const total = response && response.total ? parseInt(response.total, 10) : 0;
                    destacados.clear();
                    lista.forEach((r) => { if (r.destacar_grid === "S") destacados.add(String(r.codigo)); });
                    callback({
                        draw: data.draw,
                        recordsTotal: total,
                        recordsFiltered: total,
                        data: lista.map((r) => [
                            r.codigo,
                            ...colunas.map((c) => (DESENHOS[c.coluna] ? DESENHOS[c.coluna](r) : formatarValor(c, r[c.dado]))),
                            colunaAcoes(r),
                        ]),
                    });
                    if (aoCarregar) aoCarregar(total);
                })
                .catch(() => {
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    toastr["error"]("Não foi possível carregar os produtos. Tente novamente.");
                });
        },
    });
    return { tabela, ordenacao };
}

export { criarListagem, escapar, moeda, quantidade };

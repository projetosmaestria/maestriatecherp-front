import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";
import { botaoMaisAcoes } from "../../../helpers/acoes_registro.js";
import { itensMenu } from "./acoes.js";

/*
 * Grid da listagem de Cadastros > Produtos > Características de grade com as colunas escolhidas pelo usuário (catálogo
 * em GET /grid_preferencia/caracteristicas_grade). A primeira coluna é a caixa de seleção (código da característica).
 */

function escapar(texto) {
    return String(texto ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

// Os primeiros valores da característica (os sem uso em cinza), com a contagem dos demais
function resumoValores(valores) {
    const lista = Array.isArray(valores) ? valores : [];
    if (!lista.length) return '<span class="grid-subtitulo">—</span>';
    const mostrados = lista.slice(0, 8).map((v) => `<span class="badge ${v.em_uso === false ? "badge-light text-muted" : "badge-light"} border mr-1"${v.em_uso === false ? ' title="Sem uso nas grades"' : ""}>${escapar(v.valor)}</span>`).join("");
    return mostrados + (lista.length > 8 ? `<span class="text-muted small">+${lista.length - 8}</span>` : "");
}

function colunaAcoes(r) {
    const base = window.base_url || "";
    // Sem a permissão Alterar (057.03) o clique mostra o aviso em vez de abrir a edição; ▾ = "Mais ações" (utils/acoes.js)
    return `
        <div class="btn-group">
            <a href="${base}/general/grade_characteristics/view/${r.codigo}" class="btn btn-sm btn-light border">Ver</a>
            <a ${linkPermitido(`${base}/general/grade_characteristics/edit/${r.codigo}`, "alterar")} class="btn btn-sm btn-light border" title="Editar"><i class="fas fa-pen"></i></a>
            ${botaoMaisAcoes(itensMenu(r))}
        </div>`;
}

// Desenho das colunas próprias da tela (pelo tipo do catálogo); as demais usam formatarValor()
const DESENHOS = {
    caracteristica: (r) => {
        const detalhes = [`Cód. ${escapar(r.codigo)}`];
        if (r.descricao_reduzida) detalhes.push(escapar(r.descricao_reduzida));
        return `<div class="grid-titulo">${escapar(r.descricao)}</div><div class="grid-subtitulo">${detalhes.join(" · ")}</div>`;
    },
    valores: (r) => resumoValores(r.valores),
};
// Colunas principais (1 a 3) são as últimas a ir para o "+"; as demais seguem a ordem escolhida
const PRIORIDADE = { caracteristica: 1, valores: 4, qtd_grades: 5 };
const DIREITA = new Set(["quantidade", "numero"]);

function desenharCelula(c, r) {
    if (DESENHOS[c.tipo]) return DESENHOS[c.tipo](r, c);
    return formatarValor(c, r[c.dado]);
}

function htmlTabela(colunas) {
    return `
        <table id="datatable-caracteristicas-lista" class="table grid-padrao">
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
    const inicial = colunas.findIndex((c) => c.coluna === "caracteristica") + 1 || 1;

    const tabela = $("#datatable-caracteristicas-lista").DataTable({
        responsive: true,
        autoWidth: false,
        processing: true,
        serverSide: true,
        searching: false,
        pageLength: 25,
        lengthMenu: [[10, 25, 50, 100], [10, 25, 50, 100]],
        order: [[inicial, "asc"]],
        language: { ...IDIOMA_DATATABLE, emptyTable: "Nenhuma característica encontrada", zeroRecords: "Nenhuma característica encontrada" },
        // Exportação fica no menu "Exportar" do cabeçalho (gerada no servidor com todos os registros filtrados)
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: [
            { targets: 0, orderable: false, checkboxes: { selectRow: true }, responsivePriority: 3 },
            ...colunas.map((c, i) => ({
                targets: i + 1,
                orderable: !!c.ordem,
                responsivePriority: prioridadeColuna(PRIORIDADE, c, i),
                className: DIREITA.has(c.tipo) ? "text-right" : c.tipo === "valores" ? "grid-quebra" : "",
            })),
            { targets: ultima, orderable: false, responsivePriority: 2, className: "text-right text-nowrap" },
        ],
        select: { style: "multi", selector: "td:first-child" },
        ajax: (data, callback) => {
            const ordem = data.order && data.order[0] ? data.order[0] : { column: inicial, dir: "asc" };
            const params = {
                offset: data.start,
                limit: data.length,
                ordem: JSON.stringify([{ campo: ordenacao[ordem.column] || "descricao", ordem: ordem.dir }]),
                colunas: colunas.map((c) => c.coluna).join(","),
                valores: "S",
                ...getFiltros(),
            };

            api_get("/carac_grade/", params)
                .then((response) => {
                    const lista = response && Array.isArray(response.data) ? response.data : [];
                    const total = response && response.total ? parseInt(response.total, 10) : 0;
                    callback({
                        draw: data.draw,
                        recordsTotal: total,
                        recordsFiltered: total,
                        data: lista.map((r) => [r.codigo, ...colunas.map((c) => desenharCelula(c, r)), colunaAcoes(r)]),
                    });
                    if (aoCarregar) aoCarregar(total);
                })
                .catch(() => {
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    toastr["error"]("Não foi possível carregar as características de grade. Tente novamente.");
                });
        },
    });
    return { tabela, ordenacao };
}

export { criarListagem, escapar };

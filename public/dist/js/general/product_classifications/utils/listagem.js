import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";
import { botaoMaisAcoes, escapar } from "../../../helpers/acoes_registro.js";
import { menuAcoes } from "./acoes.js";

/*
 * Grid de Venda e Faturamento > Produtos > Classificação de produtos, com as colunas escolhidas pelo usuário
 * (GET /grid_preferencia/classificacao_produto). Em ordem de código, a árvore aparece com recuo por nível e o caminho
 * dos pais embaixo do nome.
 */

export const registros = new Map();
export const seloSituacao = (ativo) => (ativo === "N" ? '<span class="badge badge-warning">Inativa</span>' : '<span class="badge badge-success">Ativa</span>');
const RECUO_REM = 1.25;

function colunaAcoes(r) {
    const base = window.base_url || "";
    return `
        <div class="btn-group">
            <a href="${base}/general/product_classifications/view/${r.id}" class="btn btn-sm btn-light border">Ver</a>
            ${botaoMaisAcoes(menuAcoes(r))}
        </div>`;
}

/** Célula da árvore: recuo pelo nível só na ordem de código (em outra ordem o recuo confundiria). */
function arvore(r, emArvore) {
    const recuo = emArvore ? `padding-left:${(r.nivel - 1) * RECUO_REM}rem` : "";
    const caminho = !emArvore && r.caminho.length ? `<div class="grid-subtitulo">${escapar(r.caminho.join(" › "))}</div>` : "";
    const fora = r.fora_padrao ? ' <i class="fas fa-exclamation-triangle text-warning" title="Código fora do padrão: use Ajustar estrutura"></i>' : "";
    return `<div class="arvore-classif nivel-${r.nivel}" style="${recuo}">
        <span class="ac-codigo">${escapar(r.classificacao)}${fora}</span>
        <div><div class="grid-titulo${r.ativo === "N" ? " ac-inativa" : ""}">${escapar(r.nome)}</div>${caminho}</div>
    </div>`;
}

const PRIORIDADE = { classificacao: 1, qtd_produtos: 4, ativo: 5, nivel: 6, id: 7 };
const DIREITA = new Set(["numero"]);

/** Cria a grid. Devolve { tabela, ordenacao }. */
export function criarListagem({ getFiltros, aoCarregar, colunas }) {
    $("#grid-lista").html(`
        <table id="datatable-classificacoes-lista" class="table grid-padrao">
            <thead><tr><th></th>${colunas.map((c) => `<th${DIREITA.has(c.tipo) ? ' class="text-right"' : ""}>${escapar(c.rotulo)}</th>`).join("")}<th></th></tr></thead>
            <tbody></tbody>
        </table>`);
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    const inicial = colunas.findIndex((c) => c.coluna === "classificacao") + 1 || 1;
    let emArvore = true;
    const desenhar = (c, r) => {
        if (c.tipo === "arvore") return arvore(r, emArvore);
        if (c.tipo === "situacao") return seloSituacao(r.ativo);
        if (c.coluna === "id") return `<span class="grid-numero">${escapar(r.id)}</span>`;
        return formatarValor(c, c.dado ? r[c.dado] : r[`col_${c.coluna}`]);
    };
    const tabela = $("#datatable-classificacoes-lista").DataTable({
        responsive: true, autoWidth: false, processing: true, serverSide: true, searching: false, pageLength: 50,
        lengthMenu: [[25, 50, 100, 250], [25, 50, 100, 250]], order: [[inicial, "asc"]], language: IDIOMA_DATATABLE,
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: [
            { targets: 0, orderable: false, checkboxes: { selectRow: true }, responsivePriority: 3 },
            ...colunas.map((c, i) => ({ targets: i + 1, orderable: !!c.ordem || !!c.sql, responsivePriority: prioridadeColuna(PRIORIDADE, c, i), className: DIREITA.has(c.tipo) ? "text-right text-nowrap" : "" })),
            { targets: colunas.length + 1, orderable: false, responsivePriority: 2, className: "text-right text-nowrap" },
        ],
        select: { style: "multi", selector: "td:first-child" },
        ajax: (data, callback) => {
            const ordem = data.order && data.order[0] ? data.order[0] : { column: inicial, dir: "asc" };
            const coluna = colunas[ordem.column - 1];
            const campo = ordenacao[ordem.column] || (coluna && coluna.coluna) || "classificacao";
            emArvore = campo === "classificacao" && ordem.dir === "asc";
            const params = { offset: data.start, limit: data.length, colunas: colunas.map((c) => c.coluna).join(","), ordem: JSON.stringify([{ campo, ordem: ordem.dir }]) };
            Object.entries(getFiltros()).forEach(([k, v]) => { if (v !== "" && v !== undefined) params[k] = v; });
            // Com busca ou filtro a lista não é a árvore inteira: mostra o caminho em vez do recuo
            if (params.texto || params.avancado) emArvore = false;
            api_get("/classificacao_produto/", params)
                .then((response) => {
                    if (typeof response === "string") throw new Error(response);
                    const itens = response && Array.isArray(response.data) ? response.data : [];
                    const total = response && response.total ? parseInt(response.total, 10) : 0;
                    registros.clear();
                    itens.forEach((r) => registros.set(String(r.id), r));
                    callback({ draw: data.draw, recordsTotal: total, recordsFiltered: total, data: itens.map((r) => [r.id, ...colunas.map((c) => desenhar(c, r)), colunaAcoes(r)]) });
                })
                .catch((erro) => {
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    const status = erro && erro.message ? (erro.message.match(/HTTP error: (\d+)/) || [])[1] : "";
                    toastr["error"](status === "403" ? "Você não tem permissão para a classificação de produtos (009.41)."
                        : status === "422" ? "O filtro avançado tem uma condição inválida. Revise o filtro." : "Não foi possível carregar as classificações. Tente novamente.");
                });
        },
    });
    if (aoCarregar) tabela.on("draw", () => aoCarregar(tabela.page.info().recordsDisplay));
    return { tabela, ordenacao };
}

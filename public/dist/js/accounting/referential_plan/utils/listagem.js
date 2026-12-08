import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";
import { botaoMaisAcoes, escapar } from "../../../helpers/acoes_registro.js";
import { itensMenu } from "./acoes.js";

/*
 * Grid de Contábil e Escrita > Plano contábil Receita Federal: colunas escolhidas pelo usuário
 * (GET /grid_preferencia/plano_contabil_receita). Só consulta: "Ver" abre a prévia da conta.
 */

// Registros da página atual (prévia e Mais ações usam sem consultar de novo)
export const registros = new Map();

const CORES_NATUREZA = { 1: "badge-info", 2: "badge-warning", 3: "badge-success", 4: "badge-primary" };
/** Selo da natureza (Ativo, Passivo, Patrimônio líquido, Resultado). */
export const seloNatureza = (r) => (r.natureza ? `<span class="badge ${CORES_NATUREZA[r.natureza] || "badge-light border"}">${escapar(r.natureza_nome)}</span>` : "");
/** Sintética (grupo) ou analítica (pode ser ligada ao plano financeiro). */
export const seloTipo = (r) => (r.tipo === "S"
    ? '<span class="badge badge-light border" title="Conta sintética: agrupa as subcontas e não pode ser ligada ao plano financeiro"><i class="fas fa-folder-open mr-1 text-warning"></i>Sintética</span>'
    : '<span class="badge badge-light border" title="Conta analítica: pode ser ligada a uma conta do plano financeiro"><i class="far fa-file-alt mr-1"></i>Analítica</span>');

function colunaAcoes(r) {
    return `
        <div class="btn-group">
            <button type="button" class="btn btn-sm btn-light border btn-ver-conta" data-id="${escapar(r.id)}">Ver</button>
            ${botaoMaisAcoes(itensMenu(r))}
        </div>`;
}

/** Conta como na árvore: recuada pelo nível, descrição em destaque e o código abaixo. */
function celulaConta(r) {
    const nivel = Math.max(Number(r.nivel) || 1, 1);
    const icone = r.tipo === "S" ? '<i class="fas fa-folder-open text-warning mr-1" aria-hidden="true"></i>' : "";
    return `<div class="pc-conta" style="--pc-nivel:${nivel - 1}">
            <div class="grid-titulo${r.tipo === "S" ? "" : " pc-analitica"}">${icone}${escapar(r.descricao)}</div>
            <div class="grid-subtitulo grid-numero">${escapar(r.codigo)}</div>
        </div>`;
}

// Desenho das colunas próprias da tela (pelo tipo do catálogo); as demais usam formatarValor()
const DESENHOS = {
    conta: (r) => celulaConta(r),
    tipo: (r) => seloTipo(r),
    natureza: (r) => seloNatureza(r),
    contagem: (r, c) => ((Number(r[c.dado]) || 0) ? `<span class="grid-numero">${Number(r[c.dado]).toLocaleString("pt-BR")}</span>` : '<span class="grid-subtitulo">Nenhuma</span>'),
};
const PRIORIDADE = { conta: 1, natureza: 4, plano_financeiro: 5, tipo: 6 };
const DIREITA = new Set(["contagem", "numero"]);
const QUEBRA = new Set(["plano_financeiro", "superior", "orientacoes"]);

function desenharCelula(c, r) {
    if (DESENHOS[c.tipo]) return DESENHOS[c.tipo](r, c);
    // Plano financeiro ligado: vazio fica com o traço (a maioria das contas não tem ligação)
    if (c.coluna === "plano_financeiro" && !r[c.dado]) return '<span class="grid-subtitulo">—</span>';
    return formatarValor(c, r[c.dado]);
}

function htmlTabela(colunas) {
    return `
        <table id="datatable-receita-lista" class="table grid-padrao">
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
 * Cria a grid com as colunas escolhidas (metadados de GET /grid_preferencia/plano_contabil_receita, na ordem).
 * Devolve { tabela, ordenacao } — ordenacao: índice da coluna -> campo de ordenação da API.
 */
export function criarListagem({ getFiltros, aoCarregar, colunas }) {
    $("#datatable-list-receita").html(htmlTabela(colunas));
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    const ultima = colunas.length + 1;
    // Ordem inicial: pelo código, como a árvore do plano
    const colunaInicial = Math.max(colunas.findIndex((c) => c.ordem === "codigo"), 0) + 1;

    const tabela = $("#datatable-receita-lista").DataTable({
        responsive: true,
        autoWidth: false,
        processing: true,
        serverSide: true,
        searching: false,
        pageLength: 50,
        lengthMenu: [[25, 50, 100, 200], [25, 50, 100, 200]],
        order: [[colunaInicial, "asc"]],
        language: IDIOMA_DATATABLE,
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: [
            { targets: 0, orderable: false, checkboxes: { selectRow: true }, responsivePriority: 3 },
            ...colunas.map((c, i) => ({
                targets: i + 1,
                orderable: !!c.ordem,
                responsivePriority: prioridadeColuna(PRIORIDADE, c, i),
                className: DIREITA.has(c.tipo) ? "text-right text-nowrap"
                    : ["data", "tipo", "natureza"].includes(c.tipo) ? "text-nowrap"
                    // Textos longos (planos ligados, conta superior, orientações) quebram em vez de esconder colunas
                    : QUEBRA.has(c.coluna) ? "grid-quebra" : "",
            })),
            { targets: ultima, orderable: false, responsivePriority: 2, className: "text-right text-nowrap" },
        ],
        select: { style: "multi", selector: "td:first-child" },
        ajax: (data, callback) => {
            const ordem = data.order && data.order[0] ? data.order[0] : { column: colunaInicial, dir: "asc" };
            const params = {
                offset: data.start,
                limit: data.length,
                ordem: JSON.stringify([{ campo: ordenacao[ordem.column] || "codigo", ordem: ordem.dir }]),
                colunas: colunas.map((c) => c.coluna).join(","),
                ...getFiltros(),
            };

            api_get("/plano_contabil_receita/", params)
                .then((response) => {
                    const lista = response && Array.isArray(response.data) ? response.data : [];
                    const total = response && response.total ? parseInt(response.total, 10) : 0;
                    registros.clear();
                    lista.forEach((r) => registros.set(String(r.id), r));
                    callback({
                        draw: data.draw,
                        recordsTotal: total,
                        recordsFiltered: total,
                        data: lista.map((r) => [r.id, ...colunas.map((c) => desenharCelula(c, r)), colunaAcoes(r)]),
                    });
                    if (aoCarregar) aoCarregar(total);
                })
                .catch(() => {
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    toastr["error"]("Não foi possível carregar o plano contábil da Receita Federal. Tente novamente.");
                });
        },
    });
    // O Responsive mede as colunas no primeiro desenho, às vezes antes de a fonte da tela carregar: mede de novo depois
    tabela.one("draw", () => {
        const fontes = document.fonts ? document.fonts.ready : Promise.resolve();
        fontes.then(() => requestAnimationFrame(() => tabela.columns.adjust().responsive.recalc()));
    });
    return { tabela, ordenacao };
}

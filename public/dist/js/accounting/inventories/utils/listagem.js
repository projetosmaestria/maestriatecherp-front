import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";
import { botaoMaisAcoes, escapar, dataBr, base } from "../../../helpers/acoes_registro.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { itensMenu, numeroInventario } from "./acoes.js";

/* Grid de Contábil e Escrita > Inventário > Inventários: colunas escolhidas pelo usuário (GET /grid_preferencia/contabil_inventario). */

// Registros da página atual, pelo ID (prévia e Mais ações usam sem consultar de novo)
export const registros = new Map();

const urlInventario = (modo, id) => `${base()}/accounting/inventories/${modo}/${encodeURIComponent(id)}`;
const contagem = (n, vazio = "Nenhum") => ((Number(n) || 0) ? `<span class="grid-numero">${Number(n).toLocaleString("pt-BR")}</span>` : `<span class="grid-subtitulo">${vazio}</span>`);

const SELOS = {
    A: '<span class="badge badge-info">Aberto</span>',
    E: '<span class="badge badge-success">Encerrado</span>',
    X: '<span class="badge badge-danger" title="A geração não terminou: o inventário não tem itens válidos. Remova-o e gere de novo.">Com erro na geração</span>',
};
/** Selo da situação do inventário (aberto, encerrado ou com erro na geração). */
export const seloSituacao = (r) => SELOS[r.situacao] || `<span class="badge badge-light border">${escapar(r.situacao_nome || r.situacao || "—")}</span>`;

/** "Custo médio" / "Último custo" (custo base usado na geração). */
export const textoTipoCusto = (r) => r.tipo_custo_nome || ({ M: "Custo médio", U: "Último custo" }[r.tipo_custo] || "");

/** "dd/mm/aaaa a dd/mm/aaaa" do período do inventário. */
export const textoPeriodo = (r) => [dataBr(r.data_inicial), dataBr(r.data_final)].filter(Boolean).join(" a ");

/** Motivo de os itens não poderem ser alterados (encerrado ou com erro na geração), ou "". */
export function motivoBloqueio(r) {
    if (r.situacao === "E") return "O inventário está encerrado: para alterar os itens, reabra-o (Mais ações > Reabrir inventário).";
    if (r.situacao === "X") return "A geração deste inventário não terminou: ele não tem itens válidos. Remova-o e gere de novo.";
    return "";
}

/** Atributos do link "Digitar itens": aviso do bloqueio, da falta de permissão (alterar) ou o link. */
export function linkEditar(r) {
    if (motivoBloqueio(r)) return `href="#" data-indisponivel="${escapar(motivoBloqueio(r))}"`;
    return linkPermitido(urlInventario("edit", r.id), "alterar");
}

function colunaAcoes(r) {
    return `
        <div class="btn-group">
            <a href="${urlInventario("view", r.id)}" class="btn btn-sm btn-light border">Ver</a>
            ${botaoMaisAcoes(itensMenu(r))}
            <a ${linkEditar(r)} class="btn btn-sm btn-light border" title="Digitar itens"><i class="fas fa-pen"></i></a>
        </div>`;
}

// Desenho das colunas próprias da tela (pelo tipo do catálogo ou, com tipo genérico, pela chave); as demais usam formatarValor()
const DESENHOS = {
    inventario: (r) => `<div class="grid-titulo">Inventário ${escapar(numeroInventario(r))}</div><div class="grid-subtitulo">Estoques em ${escapar(dataBr(r.data_final) || "—")}</div>`,
    empresa: (r) => (r.filial
        ? `<div>${escapar(r.empresa || "Empresa " + r.filial)}</div><div class="grid-subtitulo">Empresa ${escapar(r.filial)}</div>`
        : '<span class="grid-subtitulo">—</span>'),
    periodo: (r) => `<div class="grid-numero">${escapar(textoPeriodo(r) || "—")}</div>${r.data_cadastro ? `<div class="grid-subtitulo">Gerado em ${escapar(dataBr(r.data_cadastro))}</div>` : ""}`,
    situacao: (r) => seloSituacao(r),
    tipo_custo: (r) => escapar(textoTipoCusto(r)),
    codigo: (r, c) => (Number(r[c.dado]) ? `<span class="grid-numero">${escapar(r[c.dado])}</span>` : ""),
};
// Colunas de tipo genérico no catálogo (texto/número) com desenho próprio, pela chave
const DESENHOS_CHAVE = {
    tipo_custo: (r) => escapar(textoTipoCusto(r)),
    // Itens, com os negativos abaixo (impedem o encerramento)
    itens: (r, c) => contagem(r[c.dado]) + (Number(r.negativos) > 0
        ? `<div class="grid-subtitulo text-danger">${Number(r.negativos).toLocaleString("pt-BR")} negativo(s)</div>` : ""),
};
const PRIORIDADE = { inventario: 1, valor_total: 4, situacao: 5, periodo: 6, empresa: 7 };
const DIREITA = new Set(["moeda", "quantidade", "numero", "contagem"]);
const SEM_QUEBRA = new Set(["codigo", "data", "periodo", "situacao"]);

const desenhoDa = (c) => DESENHOS[c.tipo] || DESENHOS_CHAVE[c.coluna] || null;

function desenharCelula(c, r) {
    const desenho = desenhoDa(c);
    return desenho ? desenho(r, c) : formatarValor(c, r[c.dado]);
}

function htmlTabela(colunas) {
    return `
        <table id="datatable-inventarios-lista" class="table grid-padrao">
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
 * Cria a grid com as colunas escolhidas (metadados de GET /grid_preferencia/contabil_inventario, na ordem).
 * Devolve { tabela, ordenacao } — ordenacao: índice da coluna -> campo de ordenação da API.
 */
export function criarListagem({ getFiltros, aoCarregar, colunas }) {
    $("#datatable-list-inventories").html(htmlTabela(colunas));
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    const ultima = colunas.length + 1;
    // Ordem inicial: o inventário de data final mais recente primeiro
    const preferida = ["data_final", "periodo", "codigo"].map((o) => colunas.findIndex((c) => c.ordem === o)).find((i) => i >= 0);
    const colunaInicial = (preferida === undefined ? 0 : preferida) + 1;
    const ordemInicial = ordenacao[colunaInicial] || "data_final";

    const tabela = $("#datatable-inventarios-lista").DataTable({
        responsive: true,
        autoWidth: false,
        processing: true,
        serverSide: true,
        searching: false,
        pageLength: 25,
        lengthMenu: [[10, 25, 50, 100], [10, 25, 50, 100]],
        order: [[colunaInicial, "desc"]],
        language: IDIOMA_DATATABLE,
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: [
            { targets: 0, orderable: false, checkboxes: { selectRow: true }, responsivePriority: 3 },
            ...colunas.map((c, i) => ({
                targets: i + 1,
                orderable: !!c.ordem,
                responsivePriority: prioridadeColuna(PRIORIDADE, c, i),
                className: DIREITA.has(c.tipo) ? "text-right text-nowrap" : SEM_QUEBRA.has(c.tipo) || SEM_QUEBRA.has(c.coluna) ? "text-nowrap" : "",
            })),
            { targets: ultima, orderable: false, responsivePriority: 2, className: "text-right text-nowrap" },
        ],
        select: { style: "multi", selector: "td:first-child" },
        ajax: (data, callback) => {
            const ordem = data.order && data.order[0] ? data.order[0] : { column: colunaInicial, dir: "desc" };
            const params = {
                offset: data.start,
                limit: data.length,
                ordem: JSON.stringify([{ campo: ordenacao[ordem.column] || ordemInicial, ordem: ordem.dir }]),
                colunas: colunas.map((c) => c.coluna).join(","),
                ...getFiltros(),
            };

            api_get("/contabil_inventario/", params)
                .then((response) => {
                    if (typeof response === "string") throw new Error(response);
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
                    toastr["error"]("Não foi possível carregar os inventários. Tente novamente.");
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

import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";
import { escapar, dataBr, base, abrirTelaFiltrada } from "../../../helpers/acoes_registro.js";
import { linkPermitido } from "../../../helpers/permissao.js";

/*
 * Grid de Contábil e Escrita > Inventário > Correção inventário SPED: colunas escolhidas pelo usuário
 * (GET /grid_preferencia/contabil_correcao_inventario). Sem prévia: o clique na linha abre o lançamento; cada linha
 * tem "Ver o inventário" (Inventários já filtrada no inventário do lançamento) e "Editar".
 */

// Registros da página atual, pelo número do lançamento
export const registros = new Map();
// Casas decimais da quantidade de cada empresa (DECIMAL_PROD_QTDE), carregadas pela tela
export const casasDecimais = { porEmpresa: {} };

export const urlLancamento = (modo, codigo) => `${base()}/accounting/inventory_corrections/${modo}/${encodeURIComponent(codigo)}`;

/** Quantidade com pelo menos as casas da empresa do inventário (sem esconder as casas gravadas, até 7). */
export function quantidadeBr(valor, filial) {
    const casas = Number(casasDecimais.porEmpresa[filial] ?? 2);
    return (Number(valor) || 0).toLocaleString("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: Math.max(casas, 7) });
}

const SELOS_ES = {
    E: '<span class="badge badge-success">Entrada</span>',
    S: '<span class="badge badge-danger">Saída</span>',
};
export const seloEntSai = (r) => SELOS_ES[r.ent_sai] || '<span class="badge badge-light border">—</span>';
export const seloStatus = (r) => (r.status === "K"
    ? '<span class="badge badge-warning" title="Já usado no bloco K do SPED: não pode ser alterado nem removido">Usado no bloco K</span>'
    : '<span class="badge badge-light border">Aberto</span>');

/** Motivo de o lançamento não poder ser alterado, ou "". */
export function motivoBloqueio(r) {
    if (r.status === "K") return "Este lançamento já foi usado no bloco K do SPED e não pode ser alterado nem removido.";
    if (!r.inventario_encontrado) return "O inventário deste lançamento não existe mais: o lançamento não pode ser alterado (só removido).";
    if (r.situacao_inventario !== "E") return "O inventário deste lançamento foi reaberto: encerre-o em Inventários para alterar o lançamento.";
    return "";
}

/** Abre Inventários filtrada no inventário do lançamento (filtro avançado pelo número, com a empresa). */
export function verInventario(r) {
    abrirTelaFiltrada({
        chave: "contabil_inventario",
        rota: "accounting/inventories",
        condicao: { op: "E", itens: [{ campo: "codigo", operador: "igual", valor: Number(r.inventario) }] },
        filtros: { texto: "", ...(r.filial ? { filial: String(r.filial) } : {}) },
    });
}

function colunaAcoes(r) {
    const bloqueio = motivoBloqueio(r);
    const editar = bloqueio ? `href="#" data-indisponivel="${escapar(bloqueio)}"` : linkPermitido(urlLancamento("edit", r.codigo), "alterar");
    const inventario = r.inventario_encontrado
        ? `href="#" data-ver-inventario="${escapar(r.codigo)}"`
        : 'href="#" data-indisponivel="O inventário deste lançamento não existe mais (pode ter sido excluído)."';
    return `
        <div class="btn-group">
            <a href="${urlLancamento("view", r.codigo)}" class="btn btn-sm btn-light border">Ver</a>
            <a ${inventario} class="btn btn-sm btn-light border" title="Ver o inventário"><i class="fas fa-clipboard-list"></i></a>
            <a ${editar} class="btn btn-sm btn-light border" title="Editar"><i class="fas fa-pen"></i></a>
        </div>`;
}

// Desenho das colunas próprias da tela (pelo tipo do catálogo); as demais usam formatarValor()
const DESENHOS = {
    produto: (r) => `<div class="grid-titulo">${escapar(r.descricao || "—")}</div>`
        + `<div class="grid-subtitulo">Produto <span class="grid-numero">${escapar(r.produto)}</span>${r.referencia ? ` · Ref. ${escapar(r.referencia)}` : ""}</div>`,
    inventario: (r) => (r.inventario_encontrado
        ? `<div>Inventário <span class="grid-numero">${escapar(r.inventario)}</span></div><div class="grid-subtitulo">${escapar(r.empresa_texto)}</div>`
        : `<div>Inventário <span class="grid-numero">${escapar(r.inventario)}</span></div><div class="grid-subtitulo text-danger">Inventário não encontrado</div>`),
    periodo: (r) => (r.data_inicial || r.data_final
        ? `<span class="grid-numero">${escapar([dataBr(r.data_inicial), dataBr(r.data_final)].filter(Boolean).join(" a "))}</span>`
        : '<span class="grid-subtitulo">—</span>'),
    ent_sai: (r) => seloEntSai(r),
    status: (r) => seloStatus(r),
};
// Quantidades com as casas da empresa do inventário
const DESENHOS_CHAVE = {
    quantidade: (r, c) => `<span class="grid-numero">${quantidadeBr(r[c.dado], r.filial)}</span>`,
    qtde_inventario: (r, c) => (r[c.dado] === null || r[c.dado] === undefined
        ? '<span class="grid-subtitulo">—</span>'
        : `<span class="grid-numero${Number(r[c.dado]) < 0 ? " text-danger" : ""}">${quantidadeBr(r[c.dado], r.filial)}</span>`),
};
const PRIORIDADE = { produto: 1, quantidade: 4, ent_sai: 5, inventario: 6, data_mvto: 7 };
const DIREITA = new Set(["moeda", "quantidade", "numero"]);
const SEM_QUEBRA = new Set(["data", "periodo", "ent_sai", "status"]);

function desenharCelula(c, r) {
    const desenho = DESENHOS[c.tipo] || DESENHOS_CHAVE[c.coluna];
    return desenho ? desenho(r, c) : formatarValor(c, r[c.dado]);
}

function htmlTabela(colunas) {
    return `
        <table id="datatable-correcoes-lista" class="table grid-padrao">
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
 * Cria a grid com as colunas escolhidas (metadados de GET /grid_preferencia/contabil_correcao_inventario, na ordem).
 * Devolve { tabela, ordenacao } — ordenacao: índice da coluna -> campo de ordenação da API.
 */
export function criarListagem({ getFiltros, aoCarregar, colunas }) {
    $("#datatable-list-corrections").html(htmlTabela(colunas));
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    const ultima = colunas.length + 1;
    // Ordem inicial: a correção mais recente primeiro
    const preferida = ["data_mvto", "inventario"].map((o) => colunas.findIndex((c) => c.ordem === o)).find((i) => i >= 0);
    const colunaInicial = (preferida === undefined ? 0 : preferida) + 1;
    const ordemInicial = ordenacao[colunaInicial] || "data_mvto";

    const tabela = $("#datatable-correcoes-lista").DataTable({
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
                className: DIREITA.has(c.tipo) ? "text-right text-nowrap" : SEM_QUEBRA.has(c.tipo) ? "text-nowrap" : "",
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

            api_get("/contabil_correcao_inventario/", params)
                .then((response) => {
                    if (typeof response === "string") throw new Error(response);
                    const lista = response && Array.isArray(response.data) ? response.data : [];
                    const total = response && response.total ? parseInt(response.total, 10) : 0;
                    registros.clear();
                    lista.forEach((r) => registros.set(String(r.codigo), r));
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
                    toastr["error"]("Não foi possível carregar as correções do inventário. Tente novamente.");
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

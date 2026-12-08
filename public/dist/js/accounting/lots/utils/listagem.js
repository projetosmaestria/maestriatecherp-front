import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";
import { botaoMaisAcoes, escapar } from "../../../helpers/acoes_registro.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { itensMenu } from "./acoes.js";

/* Grid de Contábil > Lote de lançamentos: colunas escolhidas pelo usuário (GET /grid_preferencia/lotes_contabeis). */

// Registros da página atual (prévia e Mais ações usam sem consultar de novo)
export const registros = new Map();

const urlLote = (modo, codigo) => `${window.base_url || ""}/accounting/lots/${modo}/${codigo}`;
const historico = (r) => String(r.historico || "").replace(/\s+/g, " ").trim();
const quantidade = (n) => ((Number(n) || 0) ? `<span class="grid-numero">${Number(n).toLocaleString("pt-BR")}</span>` : '<span class="grid-subtitulo">Nenhum</span>');

/** Conta "1.1.01.002 Banco conta movimento" (código contábil e nome), ou o reduzido quando não há nome. */
export function textoConta(c) {
    if (!c || !c.codigo) return "";
    return [c.cod_contabil, c.nome].filter(Boolean).join(" ") || `Conta ${c.codigo}`;
}

/** Selo da situação: encerrado, aberto ou aberto numa competência encerrada (bloqueado). */
export function seloSituacao(r) {
    if (r.situacao === "E" || r.lancamentos_encerrados) return '<span class="badge badge-success">Encerrado</span>';
    if (r.competencia_encerrada) return '<span class="badge badge-warning" title="A competência do lote está encerrada: o lote não pode ser alterado nem excluído"><i class="fas fa-lock mr-1"></i>Competência encerrada</span>';
    return '<span class="badge badge-light border">Aberto</span>';
}

const CORES_ORIGEM = { M: "badge-light border", P: "badge-warning", R: "badge-info", I: "badge-primary" };
/** Selo da origem (manual ou integração), com o título e a baixa dos lotes da integração. */
export function seloOrigem(r, { detalhe = true } = {}) {
    const selo = `<span class="badge ${CORES_ORIGEM[r.origem] || CORES_ORIGEM.M}">${escapar(r.origem_nome)}</span>`;
    if (!detalhe || !r.integracao) return selo;
    const partes = [r.titulo ? `título ${r.titulo}` : "", r.cod_baixa ? `baixa ${r.cod_baixa}` : "", r.baixa_multipla === "S" ? "baixa múltipla" : ""].filter(Boolean);
    return `${selo}${partes.length ? `<div class="grid-subtitulo">${escapar(partes.join(" · "))}</div>` : ""}`;
}

/** Motivo de o lote não poder ser alterado nem excluído (encerrado ou competência encerrada), ou "". */
export const motivoBloqueio = (r) => r.bloqueio || "";

/** Atributos do link "Editar": aviso do bloqueio, da falta de permissão (alterar; e integração nos lotes gerados por ela) ou o link. */
export function linkEditar(r) {
    if (motivoBloqueio(r)) return `href="#" data-indisponivel="${escapar(motivoBloqueio(r))}"`;
    return linkPermitido(urlLote("edit", r.codigo), r.integracao ? "integracao" : "alterar");
}

function colunaAcoes(r) {
    return `
        <div class="btn-group">
            <a href="${urlLote("view", r.codigo)}" class="btn btn-sm btn-light border">Ver</a>
            ${botaoMaisAcoes(itensMenu(r))}
            <a ${linkEditar(r)} class="btn btn-sm btn-light border" title="Editar"><i class="fas fa-pen"></i></a>
        </div>`;
}

// Desenho das colunas próprias da tela (pelo tipo do catálogo); as demais usam formatarValor()
const DESENHOS = {
    lote: (r) => `<div class="grid-titulo">Lote ${escapar(r.numero)}</div><div class="grid-subtitulo lote-historico" title="${escapar(historico(r))}">${escapar(historico(r)) || "Sem histórico"}</div>`,
    periodo: (r) => `<div class="grid-numero">${escapar(r.competencia)}</div><div class="grid-subtitulo">${escapar(r.mes_nome)}</div>`,
    empresa: (r) => (r.filial
        ? `<div>${escapar(r.empresa_nome || "Empresa " + r.filial)}</div><div class="grid-subtitulo">Empresa ${escapar(r.filial)}</div>`
        : '<span class="badge badge-warning">Sem empresa</span>'),
    contas: (r) => (r.conta_debito && r.conta_debito.codigo
        ? `<div class="lote-conta"><span class="lote-dc">D</span>${escapar(textoConta(r.conta_debito))}</div><div class="lote-conta grid-subtitulo"><span class="lote-dc">C</span>${escapar(textoConta(r.conta_credito))}</div>`
        : `<div>Diversos</div><div class="grid-subtitulo">${Number(r.qtd_lancamentos) || 0} lançamentos</div>`),
    origem: (r) => seloOrigem(r),
    situacao: (r) => seloSituacao(r),
    codigo: (r, c) => (Number(r[c.dado]) ? `<span class="grid-numero">${escapar(r[c.dado])}</span>` : ""),
    contagem: (r, c) => quantidade(r[c.dado]),
};
const PRIORIDADE = { lote: 1, total: 4, periodo: 5, situacao: 6, origem: 7 };
const DIREITA = new Set(["moeda", "quantidade", "contagem"]);

function desenharCelula(c, r) {
    if (DESENHOS[c.tipo]) return DESENHOS[c.tipo](r, c);
    return formatarValor(c, r[c.dado]);
}

function htmlTabela(colunas) {
    return `
        <table id="datatable-lotes-lista" class="table grid-padrao">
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
 * Cria a grid com as colunas escolhidas (metadados de GET /grid_preferencia/lotes_contabeis, na ordem).
 * Devolve { tabela, ordenacao } — ordenacao: índice da coluna -> campo de ordenação da API.
 */
export function criarListagem({ getFiltros, aoCarregar, colunas }) {
    $("#datatable-list-lots").html(htmlTabela(colunas));
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    const ultima = colunas.length + 1;
    // Ordem inicial: o lote mais recente primeiro
    const colunaInicial = Math.max(colunas.findIndex((c) => c.ordem === "codigo"), 0) + 1;

    const tabela = $("#datatable-lotes-lista").DataTable({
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
                className: DIREITA.has(c.tipo) ? "text-right text-nowrap" : ["codigo", "data", "periodo", "origem", "situacao"].includes(c.tipo) ? "text-nowrap" : "",
            })),
            { targets: ultima, orderable: false, responsivePriority: 2, className: "text-right text-nowrap" },
        ],
        select: { style: "multi", selector: "td:first-child" },
        ajax: (data, callback) => {
            const ordem = data.order && data.order[0] ? data.order[0] : { column: colunaInicial, dir: "desc" };
            const params = {
                offset: data.start,
                limit: data.length,
                ordem: JSON.stringify([{ campo: ordenacao[ordem.column] || "codigo", ordem: ordem.dir }]),
                colunas: colunas.map((c) => c.coluna).join(","),
                ...getFiltros(),
            };

            api_get("/contabil_lote/", params)
                .then((response) => {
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
                    toastr["error"]("Não foi possível carregar os lotes. Tente novamente.");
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

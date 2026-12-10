import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";
import { botaoMaisAcoes, escapar } from "../../../helpers/acoes_registro.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { textoConta, seloOrigem } from "../../lots/utils/listagem.js";
import { textoTitulo } from "../../lots/utils/detalhe.js";
import { itensMenu } from "./acoes.js";

/* Grid de Contábil > Lançamentos contábeis: colunas escolhidas pelo usuário (GET /grid_preferencia/lancamentos_contabeis). */

// Registros da página atual (prévia e Mais ações usam sem consultar de novo)
export const registros = new Map();

export const urlLancamento = (modo, codigo) => `${window.base_url || ""}/accounting/entries/${modo}/${codigo}`;
export { textoConta, textoTitulo };

/** Complemento do lançamento sem o "." que o desktop grava quando não há texto. */
export const complemento = (r) => {
    const t = String(r.complemento || "").replace(/\s+/g, " ").trim();
    return t === "." ? "" : t;
};

/** Texto principal do lançamento: o complemento, o histórico padrão ou o número. */
export const historicoLancamento = (r) => complemento(r) || (r.historico_codigo ? r.historico_nome || `Histórico ${r.historico_codigo}` : "");

/** Selo da situação: encerrado, aberto ou aberto numa competência encerrada (bloqueado). */
export function seloSituacao(r) {
    if (r.situacao === "E" || r.lote_com_encerrado) return '<span class="badge badge-success">Encerrado</span>';
    if (r.competencia_encerrada) return `<span class="badge badge-warning" title="${escapar(r.bloqueio || "")}"><i class="fas fa-lock mr-1"></i>Competência encerrada</span>`;
    return '<span class="badge badge-light border">Aberto</span>';
}

const TIPOS_TITULO = { P: "Pagar", R: "Receber" };
/** Título do pagar/receber ("Receber 1198") com o documento e a pessoa embaixo. */
export function htmlTitulo(r) {
    if (!r.titulo) return "";
    const t = r.titulo_info;
    const sub = t && t.excluido ? "Não existe mais no financeiro" : [t && t.documento, t && t.pessoa].filter(Boolean).join(" · ");
    return `<div class="grid-numero">${escapar(TIPOS_TITULO[r.tipo] || "Título")} ${escapar(r.titulo)}</div>${sub ? `<div class="grid-subtitulo">${escapar(sub)}</div>` : ""}`;
}

/** Atributos do link "Editar": aviso do bloqueio, da falta de permissão (alterar; e integração nos lotes gerados por ela) ou o link. */
export function linkEditar(r) {
    if (r.bloqueio) return `href="#" data-indisponivel="${escapar(r.bloqueio)}"`;
    return linkPermitido(urlLancamento("edit", r.codigo), r.integracao ? "integracao" : "alterar");
}

function colunaAcoes(r) {
    return `
        <div class="btn-group">
            <a href="${urlLancamento("view", r.codigo)}" class="btn btn-sm btn-light border">Ver</a>
            ${botaoMaisAcoes(itensMenu(r))}
            <a ${linkEditar(r)} class="btn btn-sm btn-light border" title="Editar"><i class="fas fa-pen"></i></a>
        </div>`;
}

function htmlConta(c, noPlano) {
    if (!c || !c.codigo) return '<span class="grid-subtitulo">—</span>';
    const fora = noPlano === false ? ' <span class="badge badge-warning" title="A conta não existe mais no plano financeiro">Fora do plano</span>' : "";
    return `<div class="grid-numero">${escapar(c.cod_contabil || c.codigo)}${fora}</div><div class="grid-subtitulo lote-historico" title="${escapar(c.nome)}">${escapar(c.nome)}</div>`;
}

// Desenho das colunas próprias da tela (pelo tipo do catálogo); as demais usam formatarValor()
const DESENHOS = {
    lancamento: (r) => {
        const texto = historicoLancamento(r);
        const hist = r.historico_codigo && complemento(r) ? ` · hist. ${r.historico_codigo}` : "";
        return `<div class="grid-titulo lote-historico" title="${escapar(texto)}">${escapar(texto) || '<span class="text-muted">Sem histórico</span>'}</div><div class="grid-subtitulo">Lançamento ${escapar(r.numero)}${escapar(hist)}</div>`;
    },
    periodo: (r) => `<div class="grid-numero">${escapar(r.competencia)}</div><div class="grid-subtitulo">${r.lote_competencia && r.lote_competencia !== r.competencia ? `lote ${escapar(r.lote_competencia)}` : escapar(r.mes_nome)}</div>`,
    empresa: (r) => (r.filial
        ? `<div>${escapar(r.empresa_nome || "Empresa " + r.filial)}</div><div class="grid-subtitulo">Empresa ${escapar(r.filial)}</div>`
        : '<span class="badge badge-warning">Sem empresa</span>'),
    conta: (r, c) => htmlConta(r[c.dado], r[c.dado === "conta_debito" ? "debito_no_plano" : "credito_no_plano"]),
    lote: (r) => `<div class="grid-numero">Lote ${escapar(r.lote)}</div><div>${seloOrigem(r, { detalhe: false })}</div>`,
    situacao: (r) => seloSituacao(r),
    titulo: (r) => htmlTitulo(r),
    codigo: (r, c) => (Number(r[c.dado]) ? `<span class="grid-numero">${escapar(r[c.dado])}</span>` : ""),
    contagem: (r, c) => `<span class="grid-numero">${(Number(r[c.dado]) || 0).toLocaleString("pt-BR")}</span>`,
};
const PRIORIDADE = { lancamento: 1, valor: 4, debito: 5, credito: 6, data_lancamento: 7, situacao: 8 };
const DIREITA = new Set(["moeda", "quantidade", "contagem"]);

function desenharCelula(c, r) {
    if (DESENHOS[c.tipo]) return DESENHOS[c.tipo](r, c);
    return formatarValor(c, r[c.dado]);
}

function htmlTabela(colunas) {
    return `
        <table id="datatable-lancamentos-lista" class="table grid-padrao">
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
 * Cria a grid com as colunas escolhidas (metadados de GET /grid_preferencia/lancamentos_contabeis, na ordem).
 * Devolve { tabela, ordenacao } — ordenacao: índice da coluna -> campo de ordenação da API.
 * aoCarregar(total, soma): contagem e soma dos valores dos lançamentos filtrados.
 */
export function criarListagem({ getFiltros, aoCarregar, colunas }) {
    $("#datatable-list-entries").html(htmlTabela(colunas));
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    const ultima = colunas.length + 1;
    // Ordem inicial: os lançados por último primeiro (como o desktop), pela data ou, sem a coluna, pelo número
    const porData = colunas.findIndex((c) => c.ordem === "data_lancamento");
    const colunaInicial = (porData >= 0 ? porData : Math.max(colunas.findIndex((c) => c.ordem === "codigo"), 0)) + 1;

    const tabela = $("#datatable-lancamentos-lista").DataTable({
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
                className: DIREITA.has(c.tipo) ? "text-right text-nowrap" : ["codigo", "data", "periodo", "lote", "situacao", "titulo"].includes(c.tipo) ? "text-nowrap" : "",
            })),
            { targets: ultima, orderable: false, responsivePriority: 2, className: "text-right text-nowrap" },
        ],
        select: { style: "multi", selector: "td:first-child" },
        ajax: (data, callback) => {
            const ordem = data.order && data.order[0] ? data.order[0] : { column: colunaInicial, dir: "desc" };
            const campo = ordenacao[ordem.column];
            const params = {
                offset: data.start,
                limit: data.length,
                colunas: colunas.map((c) => c.coluna).join(","),
                ...(campo ? { ordem: JSON.stringify([{ campo, ordem: ordem.dir }]) } : {}),
                ...getFiltros(),
            };

            api_get("/contabil_lancamento/", params)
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
                    if (aoCarregar) aoCarregar(total, Number(response && response.soma) || 0);
                })
                .catch(() => {
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    toastr["error"]("Não foi possível carregar os lançamentos. Tente novamente.");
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

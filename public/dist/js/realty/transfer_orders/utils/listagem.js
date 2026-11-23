import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";
import { botaoMaisAcoes, escapar, dataBr } from "../../../helpers/acoes_registro.js";
import { itensMenu } from "./acoes.js";

/*
 * Grid da listagem das ordens de faturamento de repasse, com as colunas escolhidas pelo usuário (catálogo de
 * GET /grid_preferencia/ordens_repasse). Clique na linha abre a prévia (index.js); duplo clique ou Enter abre a ordem.
 */

export const SITUACOES = {
    A: '<span class="badge badge-warning">Em aberto</span>',
    P: '<span class="badge badge-info">Prévia</span>',
    F: '<span class="badge badge-success">Faturada</span>',
    C: '<span class="badge badge-secondary">Cancelada</span>',
};
export const MESES = ["", "janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

/** Mês de referência por extenso ("novembro de 2026"), a partir da data de referência ou do "MM/AAAA". */
export function mesReferencia(r) {
    const [ano, mes] = String((r && r.data_refer_fatur) || "").split("-").map(Number);
    if (ano > 1900 && mes) return `${MESES[mes]} de ${ano}`;
    const m = /^(\d{2})\/(\d{4})$/.exec(String((r && r.mes_referencia) || ""));
    return m ? `${MESES[Number(m[1])]} de ${m[2]}` : "";
}

/** Período dos pagamentos do filtro ("01/11/2026 a 30/11/2026"). */
export const periodo = (r) => [dataBr(r.data_pgto_inicial), dataBr(r.data_pgto_final)].filter(Boolean).join(" a ");

/** O que a ordem repassa, na ordem das abas do cadastro. */
export const OPCOES = [
    ["considerar_titulos", "Recebidos"],
    ["considerar_aluguel_garantido", "Garantidos"],
    ["decimo_terceiro", "13º"],
    ["decimo_todos", "13º de todos"],
    ["considerar_extras", "Extras do proprietário"],
    ["repassar_extras", "Extras da locação"],
    ["repassar_faturloja", "Fatur. loja"],
    ["repassar_luvas", "Res Sperata"],
    ["repassar_cancelados", "Cancelados"],
];

/** Selos do que a ordem repassa. */
export function selosConsidera(r) {
    const selos = OPCOES.filter(([campo]) => r[campo] === "S").map(([, texto]) => `<span class="badge badge-light border mr-1">${texto}</span>`);
    return selos.length ? selos.join("") : '<span class="grid-subtitulo">—</span>';
}

/** Em aberto ou em prévia é alterada (como o desktop); faturada ou cancelada, não. */
export const podeAlterar = (r) => r.situacao === "A" || r.situacao === "P";
const motivoNaoAlterar = (r) => ({ F: "Faturada", C: "Cancelada" }[r.situacao] || "") + ": não pode ser alterada";

function colunaAcoes(r) {
    const base = window.base_url || "";
    // Sem a permissão Alterar (456.03) o clique mostra o aviso; faturada e cancelada não são alteradas
    const editar = podeAlterar(r)
        ? `<a ${linkPermitido(`${base}/realty/transfer_orders/edit/${r.codigo}`, "alterar")} class="btn btn-sm btn-light border" title="Editar"><i class="fas fa-pen"></i></a>`
        : `<button type="button" class="btn btn-sm btn-light border" disabled title="${motivoNaoAlterar(r)}"><i class="fas fa-pen"></i></button>`;
    return `
        <div class="btn-group">
            <a href="${base}/realty/transfer_orders/view/${r.codigo}" class="btn btn-sm btn-light border">Ver</a>
            ${botaoMaisAcoes(itensMenu(r))}
            ${editar}
        </div>`;
}

// Desenho das colunas próprias da tela (pelo tipo do catálogo ou, sem tipo próprio, pela chave); as demais usam formatarValor()
const DESENHOS = {
    ordem_descricao: (r) => `<div class="grid-titulo">${escapar(r.descricao || `Ordem ${r.codigo}`)}</div><div class="grid-subtitulo">${escapar(mesReferencia(r) || "sem mês de referência")}</div>`,
    situacao_ordem: (r) => SITUACOES[r.situacao] || escapar(r.situacao_nome || r.situacao),
    empresa: (r) => `<div>${escapar(r.empresa_nome || `Empresa ${r.filial}`)}</div><div class="grid-subtitulo">Empresa ${escapar(r.filial)}</div>`,
    periodo: (r) => (periodo(r) ? `<span class="text-nowrap">${periodo(r)}</span>` : '<span class="grid-subtitulo">—</span>'),
    considera: (r) => selosConsidera(r),
    codigo: (r, c) => (Number(r[c.dado]) ? `<span class="grid-numero">${escapar(r[c.dado])}</span>` : '<span class="grid-subtitulo">—</span>'),
};
const POR_CHAVE = { descricao: "ordem_descricao", situacao: "situacao_ordem", empresa: "empresa", periodo: "periodo", considera: "considera" };
// Colunas principais (1 a 3) são as últimas a ir para o "+"
const PRIORIDADE = { descricao: 1, total_valor: 2, situacao: 3 };
const DIREITA = new Set(["moeda", "quantidade", "numero", "codigo"]);

const desenhoDa = (c) => DESENHOS[c.tipo] || DESENHOS[POR_CHAVE[c.coluna]] || null;

function desenharCelula(c, r) {
    const desenho = desenhoDa(c);
    if (desenho) return desenho(r, c);
    return formatarValor(c, r[c.dado]);
}

function htmlTabela(colunas) {
    return `
        <table id="datatable-ordens-lista" class="table grid-padrao">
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
 * Cria a grid com as colunas escolhidas. Devolve { tabela, ordenacao } — ordenacao: índice da coluna -> campo da API.
 * aoCarregar({ total, totalValor }) recebe a quantidade e a soma do total das ordens; aoLinha(registro), cada ordem.
 */
export function criarListagem({ getFiltros, aoCarregar, colunas, aoLinha }) {
    $("#datatable-list-ordens").html(htmlTabela(colunas));
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    const ultima = colunas.length + 1;
    // Como o desktop: a ordem mais nova primeiro
    const colunaInicial = Math.max(colunas.findIndex((c) => c.coluna === "codigo"), 0) + 1;

    const tabela = $("#datatable-ordens-lista").DataTable({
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
                orderable: !!c.ordem || !!c.sql,
                responsivePriority: prioridadeColuna(PRIORIDADE, c, i),
                className: DIREITA.has(c.tipo) ? "text-right text-nowrap" : ["data", "sn", "situacao_ordem", "periodo"].includes(c.tipo) || ["situacao", "periodo"].includes(c.coluna) ? "text-nowrap" : "",
            })),
            { targets: ultima, orderable: false, responsivePriority: 2, className: "text-right text-nowrap" },
        ],
        select: { style: "multi", selector: "td:first-child" },
        ajax: (data, callback) => {
            const ordem = data.order && data.order[0] ? data.order[0] : { column: colunaInicial, dir: "desc" };
            const coluna = colunas[ordem.column - 1];
            const params = {
                offset: data.start,
                limit: data.length,
                ordem: JSON.stringify([{ campo: ordenacao[ordem.column] || (coluna && coluna.coluna) || "codigo", ordem: ordem.dir }]),
                colunas: colunas.map((c) => c.coluna).join(","),
                ...getFiltros(),
            };

            api_get("/ordem_repasse/", params)
                .then((response) => {
                    const lista = response && Array.isArray(response.data) ? response.data : [];
                    const total = response && response.total ? parseInt(response.total, 10) : 0;
                    if (aoLinha) lista.forEach(aoLinha);
                    callback({
                        draw: data.draw,
                        recordsTotal: total,
                        recordsFiltered: total,
                        data: lista.map((r) => [r.codigo, ...colunas.map((c) => desenharCelula(c, r)), colunaAcoes(r)]),
                    });
                    const totais = (response && response.totais) || {};
                    if (aoCarregar) aoCarregar({ total, totalValor: Number(totais.total_valor) || 0 });
                })
                .catch(() => {
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    toastr["error"]("Não foi possível carregar as ordens de repasse. Tente novamente.");
                });
        },
    });
    return { tabela, ordenacao };
}

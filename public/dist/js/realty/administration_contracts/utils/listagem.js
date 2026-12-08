import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";
import { botaoMaisAcoes, escapar, dataBr } from "../../../helpers/acoes_registro.js";
import { itensMenu } from "./acoes.js";

/*
 * Grid da listagem de contratos de administração, com as colunas escolhidas pelo usuário (catálogo de
 * GET /grid_preferencia/contratos_adm). Clique na linha abre a prévia (index.js); duplo clique ou Enter abre o contrato.
 */

export const SITUACOES = {
    A: '<span class="badge badge-success">Ativo</span>',
    I: '<span class="badge badge-secondary">Inativo</span>',
    C: '<span class="badge badge-danger">Cancelado</span>',
};
const num = (v, casas = 2) => Number(v || 0).toLocaleString("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas });
const quantidade = (qtd) => {
    const n = Number(qtd) || 0;
    return n ? `<span class="grid-numero">${n.toLocaleString("pt-BR")}</span>` : '<span class="grid-subtitulo">Nenhum</span>';
};

/** Dias até o fim da vigência (negativo = vencida). */
export function diasParaVencer(fim) {
    if (!fim) return null;
    const hoje = new Date();
    hoje.setHours(0, 0, 0, 0);
    return Math.round((new Date(`${fim}T00:00:00`) - hoje) / 86400000);
}

/** Período com o selo de vencido / a vencer (só para contratos ativos). */
export function vigencia(r) {
    const periodo = [dataBr(r.vigencia_inicial), dataBr(r.vigencia_final)].filter(Boolean).join(" a ") || "—";
    const dias = r.situacao === "A" ? diasParaVencer(r.vigencia_final) : null;
    let selo = "";
    if (dias !== null && dias < 0) selo = '<span class="badge badge-danger">Vencida</span>';
    else if (dias !== null && dias <= 90) selo = `<span class="badge badge-warning">Vence em ${dias} dia${dias === 1 ? "" : "s"}</span>`;
    return `<div class="text-nowrap">${periodo}</div>${selo ? `<div>${selo}</div>` : ""}`;
}

/** Taxa do proprietário principal, ou a faixa quando os proprietários têm taxas diferentes. */
export function taxa(r) {
    if (r.taxa_principal === null || r.taxa_principal === undefined) return '<span class="grid-subtitulo">—</span>';
    if (r.taxa_minima !== r.taxa_maxima) return `<span class="grid-numero">${num(r.taxa_minima)} a ${num(r.taxa_maxima)}%</span>`;
    return `<span class="grid-numero">${num(r.taxa_principal)}%</span>`;
}

function colunaAcoes(r) {
    const base = window.base_url || "";
    // Sem a permissão Alterar (448.03) o clique mostra o aviso em vez de abrir a edição
    const editar = `<a ${linkPermitido(`${base}/realty/administration_contracts/edit/${r.codigo}`, "alterar")} class="btn btn-sm btn-light border" title="Editar"><i class="fas fa-pen"></i></a>`;
    return `
        <div class="btn-group">
            <a href="${base}/realty/administration_contracts/view/${r.codigo}" class="btn btn-sm btn-light border">Ver</a>
            ${editar}
            ${botaoMaisAcoes(itensMenu(r))}
        </div>`;
}

// Desenho das colunas próprias da tela (pelo tipo do catálogo); as demais usam formatarValor()
const DESENHOS = {
    contrato: (r) => `<div class="grid-titulo grid-numero">${escapar(r.codigo)}</div>${r.data_duplicacao ? `<div class="grid-subtitulo" title="Duplicado (renovado) em ${dataBr(r.data_duplicacao)}"><i class="fas fa-copy mr-1"></i>renovado</div>` : ""}`,
    imovel: (r) => `<div class="grid-titulo">${escapar(r.imovel_nome || `Imóvel ${r.imovel}`)}</div><div class="grid-subtitulo">Cód. ${escapar(r.imovel)}${r.tipo_imovel === "S" ? " · sub-box" : ""}</div>`,
    empresa: (r) => `<div>${escapar(r.empresa_nome || `Empresa ${r.filial}`)}</div><div class="grid-subtitulo">Empresa ${escapar(r.filial)}</div>`,
    proprietario: (r) => (r.proprietario_nome
        ? `<div>${escapar(r.proprietario_nome)}</div>${r.qtd_proprietarios > 1 ? `<div class="grid-subtitulo">+ ${r.qtd_proprietarios - 1} proprietário${r.qtd_proprietarios > 2 ? "s" : ""}</div>` : ""}`
        : '<span class="grid-subtitulo">Sem proprietário</span>'),
    vigencia,
    taxa,
    situacao_contrato: (r) => `${SITUACOES[r.situacao] || ""}${r.situacao === "C" && r.data_cancelamento ? `<div class="grid-subtitulo">${dataBr(r.data_cancelamento)}</div>` : ""}`,
    contagem: (r, c) => quantidade(r[c.dado]),
};
// Colunas principais (1 a 3) são as últimas a ir para o "+"; o imóvel vem logo depois pela ordem da grid
// (a vigência e a situação ficam antes do proprietário, que tem nomes longos)
const PRIORIDADE = { contrato: 1, vigencia: 2, situacao: 3 };
const DIREITA = new Set(["moeda", "quantidade", "contagem", "numero", "taxa"]);

function desenharCelula(c, r) {
    if (DESENHOS[c.tipo]) return DESENHOS[c.tipo](r, c);
    return formatarValor(c, r[c.dado]);
}

function htmlTabela(colunas) {
    return `
        <table id="datatable-contratos-lista" class="table grid-padrao">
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
 * aoLinha(registro) recebe cada contrato carregado (para o menu "Mais ações" e a prévia).
 */
export function criarListagem({ getFiltros, aoCarregar, colunas, aoLinha }) {
    $("#datatable-list-contracts").html(htmlTabela(colunas));
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    const ultima = colunas.length + 1;
    const colunaInicial = Math.max(colunas.findIndex((c) => c.coluna === "contrato"), 0) + 1;

    const tabela = $("#datatable-contratos-lista").DataTable({
        responsive: true,
        autoWidth: false,
        processing: true,
        serverSide: true,
        searching: false,
        pageLength: 25,
        lengthMenu: [[10, 25, 50, 100], [10, 25, 50, 100]],
        // Mais recentes primeiro, como a consulta do desktop
        order: [[colunaInicial, "desc"]],
        language: IDIOMA_DATATABLE,
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: [
            { targets: 0, orderable: false, checkboxes: { selectRow: true }, responsivePriority: 3 },
            ...colunas.map((c, i) => ({
                targets: i + 1,
                orderable: !!c.ordem || !!c.sql,
                responsivePriority: prioridadeColuna(PRIORIDADE, c, i),
                className: DIREITA.has(c.tipo) ? "text-right text-nowrap" : ["contrato", "data", "sn", "situacao_contrato"].includes(c.tipo) ? "text-nowrap" : "",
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

            api_get("/contrato_adm/", params)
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
                    if (aoCarregar) aoCarregar(total);
                })
                .catch(() => {
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    toastr["error"]("Não foi possível carregar os contratos de administração. Tente novamente.");
                });
        },
    });
    return { tabela, ordenacao };
}

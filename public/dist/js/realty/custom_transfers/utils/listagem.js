import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";
import { botaoMaisAcoes, escapar, dataBr, moeda } from "../../../helpers/acoes_registro.js";
import { itensMenu } from "./acoes.js";

/*
 * Grid do Repasse personalizado (um relatório apurado por linha), com as colunas escolhidas pelo usuário (catálogo de
 * GET /grid_preferencia/repasse_personalizado). Clique na linha abre a prévia (index.js); duplo clique ou Enter abre o relatório.
 */

/** Proprietário ou locatário do filtro: o nome em destaque e o código abaixo; "Todos" em cinza. */
function celulaPessoa(codigo, nome, extra) {
    if (!codigo) return `<span class="grid-subtitulo">${escapar(nome)}</span>`;
    const sub = [`Cód. ${codigo}`, extra].filter(Boolean).join(" · ");
    return `<div class="grid-titulo">${escapar(nome)}</div><div class="grid-subtitulo">${escapar(sub)}</div>`;
}

/** Ordem de repasse ou período de pagamento. */
export function celulaPeriodo(r) {
    if (r.ordem_repasse) {
        return `<div>Ordem <span class="grid-numero">${escapar(r.ordem_repasse)}</span></div><div class="grid-subtitulo">${escapar(r.ordem_descricao || `${dataBr(r.data_pag_inicial)} a ${dataBr(r.data_pag_final)}`)}</div>`;
    }
    return `<div class="text-nowrap">${dataBr(r.data_pag_inicial)} a ${dataBr(r.data_pag_final)}</div><div class="grid-subtitulo">Pagamento</div>`;
}

function colunaAcoes(r) {
    return `
        <div class="btn-group">
            <button type="button" class="btn btn-sm btn-light border btn-ver-repasse" data-id="${escapar(r.id)}" title="Ver a prévia">Ver</button>
            ${botaoMaisAcoes(itensMenu(r))}
        </div>`;
}

// Desenho das colunas próprias da tela (pelo tipo do catálogo); as demais usam formatarValor()
const DESENHOS = {
    relatorio: (r) => `<div class="grid-titulo grid-numero">${escapar(r.id)}</div><div class="grid-subtitulo">${dataBr(r.data_cadastro)}</div>`,
    empresa: (r) => (r.filial ? `<div>${escapar(r.empresa_nome)}</div><div class="grid-subtitulo">Empresa ${escapar(r.filial)}</div>` : '<span class="badge badge-light border">Todas as empresas</span>'),
    pessoa_filtro: (r, c) => (c.coluna === "locatario"
        ? celulaPessoa(r.locatario, r.locatario_nome, r.locatario_apelido && r.locatario_apelido !== r.locatario_nome ? r.locatario_apelido : "")
        : celulaPessoa(r.proprietario, r.proprietario_nome, r.proprietario_documento)),
    periodo: (r) => celulaPeriodo(r),
    apuracao: (r) => `<div>${escapar(r.usuario_nome || "—")}</div><div class="grid-subtitulo">${dataBr(r.data_cadastro)}</div>`,
};
// Colunas principais (1 a 3) são as últimas a ir para o "+"
const PRIORIDADE = { relatorio: 1, proprietario: 2, total_repasse: 3 };
const DIREITA = new Set(["moeda", "quantidade", "numero"]);

function desenharCelula(c, r) {
    const desenho = DESENHOS[c.tipo];
    if (desenho) return desenho(r, c);
    return formatarValor(c, r[c.dado]);
}

function htmlTabela(colunas) {
    return `
        <table id="datatable-repasse-lista" class="table grid-padrao">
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
 * aoCarregar({ total, totalRepasse }) recebe a quantidade e a soma do repasse; aoLinha(registro), cada linha.
 */
export function criarListagem({ getFiltros, aoCarregar, colunas, aoLinha }) {
    $("#datatable-list-repasse").html(htmlTabela(colunas));
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    const ultima = colunas.length + 1;
    // Como o desktop: o relatório mais novo primeiro
    const colunaInicial = Math.max(colunas.findIndex((c) => c.coluna === "relatorio"), 0) + 1;

    const tabela = $("#datatable-repasse-lista").DataTable({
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
                className: DIREITA.has(c.tipo) ? "text-right text-nowrap" : ["data", "sn", "relatorio"].includes(c.tipo) ? "text-nowrap" : "",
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
                ordem: JSON.stringify([{ campo: ordenacao[ordem.column] || (coluna && coluna.coluna) || "id", ordem: ordem.dir }]),
                colunas: colunas.map((c) => c.coluna).join(","),
                ...getFiltros(),
            };

            api_get("/repasse_personalizado/", params)
                .then((response) => {
                    const lista = response && Array.isArray(response.data) ? response.data : [];
                    const total = response && response.total ? parseInt(response.total, 10) : 0;
                    if (aoLinha) lista.forEach(aoLinha);
                    callback({
                        draw: data.draw,
                        recordsTotal: total,
                        recordsFiltered: total,
                        data: lista.map((r) => [r.id, ...colunas.map((c) => desenharCelula(c, r)), colunaAcoes(r)]),
                    });
                    const totais = (response && response.totais) || {};
                    if (aoCarregar) aoCarregar({ total, totalRepasse: Number(totais.repasse) || 0 });
                })
                .catch(() => {
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    toastr["error"]("Não foi possível carregar os relatórios de repasse personalizado. Tente novamente.");
                });
        },
    });
    return { tabela, ordenacao };
}

export { moeda };

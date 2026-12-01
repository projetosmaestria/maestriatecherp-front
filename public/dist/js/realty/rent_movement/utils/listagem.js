import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";
import { botaoMaisAcoes, escapar } from "../../../helpers/acoes_registro.js";
import { itensMenu } from "./acoes.js";
import { dataBr, seloSituacao } from "./detalhe.js";

/*
 * Grid do Movimento de aluguel por período (uma linha por ordem de locação × locação × imóvel × proprietário), com as
 * colunas escolhidas pelo usuário (catálogo de GET /grid_preferencia/movimento_aluguel). Sem ordem escolhida na grid vale
 * a do relatório do desktop: empresa, proprietário, imóveis, ordem e locação. Clique na linha abre a prévia (index.js);
 * duplo clique ou Enter abre a ordem de locação.
 */

function colunaAcoes(r) {
    return `
        <div class="btn-group">
            <button type="button" class="btn btn-sm btn-light border btn-ver-movimento" data-id="${escapar(r.chave)}" title="Ver a prévia">Ver</button>
            ${botaoMaisAcoes(itensMenu(r))}
        </div>`;
}

const pessoa = (codigo, nome) => (codigo
    ? `<div class="grid-titulo">${escapar(nome)}</div><div class="grid-subtitulo">Cód. ${escapar(codigo)}</div>`
    : '<span class="grid-subtitulo">—</span>');

// Desenho das colunas próprias da tela (pelo tipo do catálogo); as demais usam formatarValor()
const DESENHOS = {
    ordem: (r) => `<div class="grid-titulo grid-numero">${escapar(r.ordem)} ${seloSituacao(r)}</div>
        <div class="grid-subtitulo">${escapar(r.ordem_descricao || "")}${r.vencimento_inicial ? ` · venc. ${escapar(dataBr(r.vencimento_inicial))}` : ""}</div>`,
    pessoa: (r, c) => (c.coluna === "locatario" ? pessoa(r.locatario, r.locatario_nome) : pessoa(r.proprietario, r.proprietario_nome)),
    imovel: (r) => `<div>${escapar(r.imovel_nome || "—")}</div><div class="grid-subtitulo">Locação ${escapar(r.locacao)}</div>`,
};
// Colunas principais (1 a 3) são as últimas a ir para o "+"
const PRIORIDADE = { ordem: 1, parcela: 2, imovel: 3, proprietario: 4 };
const DIREITA = new Set(["moeda", "quantidade", "numero"]);

function desenharCelula(c, r) {
    const desenho = DESENHOS[c.tipo];
    if (desenho) return desenho(r, c);
    return formatarValor(c, r[c.dado]);
}

function htmlTabela(colunas) {
    return `
        <table id="datatable-movimento-lista" class="table grid-padrao">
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
 * aoCarregar({ total, totais }) recebe a quantidade e os totais; aoLinha(registro), cada linha; aoErro(mensagem), a
 * falha da API (ex.: período inválido).
 */
export function criarListagem({ getFiltros, aoCarregar, colunas, aoLinha, aoErro }) {
    $("#datatable-list-movimento").html(htmlTabela(colunas));
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    const ultima = colunas.length + 1;

    const tabela = $("#datatable-movimento-lista").DataTable({
        responsive: true,
        autoWidth: false,
        processing: true,
        serverSide: true,
        searching: false,
        pageLength: 25,
        lengthMenu: [[10, 25, 50, 100], [10, 25, 50, 100]],
        // Sem ordem inicial: vale a do relatório, feita pela API
        order: [],
        language: IDIOMA_DATATABLE,
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: [
            { targets: 0, orderable: false, checkboxes: { selectRow: true }, responsivePriority: 3 },
            ...colunas.map((c, i) => ({
                targets: i + 1,
                orderable: !!c.ordem || !!c.sql,
                responsivePriority: prioridadeColuna(PRIORIDADE, c, i),
                className: DIREITA.has(c.tipo) ? "text-right text-nowrap" : ["data", "sn"].includes(c.tipo) ? "text-nowrap" : "",
            })),
            { targets: ultima, orderable: false, responsivePriority: 2, className: "text-right text-nowrap" },
        ],
        select: { style: "multi", selector: "td:first-child" },
        ajax: (data, callback) => {
            const filtros = getFiltros();
            const params = { offset: data.start, limit: data.length, colunas: colunas.map((c) => c.coluna).join(","), ...filtros };
            const ordem = data.order && data.order[0];
            if (ordem) {
                const coluna = colunas[ordem.column - 1];
                const campo = ordenacao[ordem.column] || (coluna && coluna.sql ? coluna.coluna : "");
                if (campo) params.ordem = JSON.stringify([{ campo, ordem: ordem.dir }]);
            }
            if (!filtros.data_inicio || !filtros.data_fim) {
                callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                if (aoErro) aoErro("Informe a data inicial e a data final.");
                return;
            }

            api_get("/movimento_aluguel/", params)
                .then((response) => {
                    const lista = response && Array.isArray(response.data) ? response.data : [];
                    const total = response && response.total ? parseInt(response.total, 10) : 0;
                    if (aoLinha) lista.forEach(aoLinha);
                    callback({
                        draw: data.draw,
                        recordsTotal: total,
                        recordsFiltered: total,
                        data: lista.map((r) => [r.chave, ...colunas.map((c) => desenharCelula(c, r)), colunaAcoes(r)]),
                    });
                    if (aoCarregar) aoCarregar({ total, totais: (response && response.totais) || {} });
                })
                .catch(() => {
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    if (aoErro) aoErro("");
                    toastr["error"]("Não foi possível carregar o movimento de aluguel. Confira o período e tente novamente.");
                });
        },
    });
    return { tabela, ordenacao };
}

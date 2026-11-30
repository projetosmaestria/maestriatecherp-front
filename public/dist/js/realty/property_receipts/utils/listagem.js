import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";
import { botaoMaisAcoes, escapar } from "../../../helpers/acoes_registro.js";
import { itensMenu } from "./acoes.js";
import { selos } from "./detalhe.js";

/*
 * Grid de Recebimentos por imóvel (um título de aluguel por linha; agrupado por proprietário, um por título e
 * proprietário), com as colunas escolhidas pelo usuário (catálogo de GET /grid_preferencia/recebimentos_imovel). Sem
 * ordem escolhida na grid vale a do relatório do desktop: o grupo, a data escolhida em "Ordem" e o documento. Clique na
 * linha abre a prévia (index.js); duplo clique ou Enter abre o título no Contas a receber.
 */

function colunaAcoes(r) {
    return `
        <div class="btn-group">
            <button type="button" class="btn btn-sm btn-light border btn-ver-recebimento" data-id="${escapar(r.codigo)}" title="Ver a prévia">Ver</button>
            ${botaoMaisAcoes(itensMenu(r))}
        </div>`;
}

const pessoa = (codigo, nome, extra = "") => (codigo
    ? `<div class="grid-titulo">${escapar(nome)}</div><div class="grid-subtitulo">Cód. ${escapar(codigo)}${extra}</div>`
    : '<span class="grid-subtitulo">—</span>');

// Desenho das colunas próprias da tela (pelo tipo do catálogo); as demais usam formatarValor()
const DESENHOS = {
    titulo: (r) => `<div class="grid-titulo grid-numero">${escapar(r.documento || `Título ${r.codigo}`)}</div>
        <div class="grid-subtitulo">Empresa ${escapar(r.filial)} · cód. ${escapar(r.codigo)}</div>`,
    pessoa: (r, c) => (c.coluna === "locatario"
        ? pessoa(r.locatario, r.locatario_nome)
        : pessoa(r.proprietario, r.proprietario_nome, Number(r.proprietarios) > 1
            ? ` · <span class="badge badge-light border" title="O título é de ${escapar(r.proprietarios)} proprietários">+${escapar(Number(r.proprietarios) - 1)}</span>` : "")),
    imovel: (r) => `<div>${escapar(r.imovel_nome || (r.imovel ? `Imóvel ${r.imovel}` : "—"))}</div><div class="grid-subtitulo">${r.locacao ? `Locação ${escapar(r.locacao)}` : ""}${r.tipo_loja_texto ? ` · ${escapar(r.tipo_loja_texto)}` : ""}</div>`,
    situacao: (r) => selos(r),
};
// Colunas principais (1 a 3) são as últimas a ir para o "+"
const PRIORIDADE = { titulo: 1, valor_pago: 2, situacao: 3, locatario: 4 };
const DIREITA = new Set(["moeda", "quantidade", "numero"]);

// Agrupado por uma coluna que não está na grid: o grupo aparece embaixo do documento
const GRUPO_COLUNA = { imovel: "imovel", proprietario: "proprietario", locatario: "locatario" };
const ROTULO_GRUPO = { imovel: "Imóvel", proprietario: "Proprietário", locatario: "Locatário" };

function desenharCelula(c, r, grupoOculto) {
    if (c.tipo === "titulo" && grupoOculto && r.grupo_nome) {
        return `${DESENHOS.titulo(r)}<div class="grid-subtitulo" title="${ROTULO_GRUPO[grupoOculto]} (grupo)"><i class="fas fa-layer-group mr-1"></i>${escapar(r.grupo_nome)}</div>`;
    }
    const desenho = DESENHOS[c.tipo];
    if (desenho) return desenho(r, c);
    if (c.coluna === "ordem_repasse" && !Number(r.ordem_repasse)) return '<span class="grid-subtitulo">—</span>';
    return formatarValor(c, r[c.dado]);
}

function htmlTabela(colunas) {
    return `
        <table id="datatable-recebimentos-lista" class="table grid-padrao">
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
    $("#datatable-list-recebimentos").html(htmlTabela(colunas));
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    const ultima = colunas.length + 1;

    const tabela = $("#datatable-recebimentos-lista").DataTable({
        responsive: true,
        autoWidth: false,
        processing: true,
        serverSide: true,
        searching: false,
        pageLength: 25,
        lengthMenu: [[10, 25, 50, 100], [10, 25, 50, 100]],
        // Sem ordem inicial: vale a do relatório (grupo, data e documento), feita pela API
        order: [],
        language: IDIOMA_DATATABLE,
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: [
            { targets: 0, orderable: false, checkboxes: { selectRow: true }, responsivePriority: 3 },
            ...colunas.map((c, i) => ({
                targets: i + 1,
                orderable: !!c.ordem || !!c.sql,
                responsivePriority: prioridadeColuna(PRIORIDADE, c, i),
                className: DIREITA.has(c.tipo) ? "text-right text-nowrap" : ["data", "sn", "situacao"].includes(c.tipo) ? "text-nowrap" : "",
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

            api_get("/recebimento_imovel/", params)
                .then((response) => {
                    const lista = response && Array.isArray(response.data) ? response.data : [];
                    const total = response && response.total ? parseInt(response.total, 10) : 0;
                    if (aoLinha) lista.forEach(aoLinha);
                    const agrupar = GRUPO_COLUNA[filtros.agrupar] && !colunas.some((c) => c.coluna === GRUPO_COLUNA[filtros.agrupar]) ? filtros.agrupar : "";
                    callback({
                        draw: data.draw,
                        recordsTotal: total,
                        recordsFiltered: total,
                        data: lista.map((r) => [r.codigo, ...colunas.map((c) => desenharCelula(c, r, agrupar)), colunaAcoes(r)]),
                    });
                    if (aoCarregar) aoCarregar({ total, totais: (response && response.totais) || {} });
                })
                .catch(() => {
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    if (aoErro) aoErro("");
                    toastr["error"]("Não foi possível carregar os recebimentos por imóvel. Confira o período e tente novamente.");
                });
        },
    });
    return { tabela, ordenacao };
}

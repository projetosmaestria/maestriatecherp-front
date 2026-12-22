import { api_get } from "../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../helpers/datatable_idioma.js";
import { formatarValor, prioridadeColuna } from "../../helpers/colunas_grid.js";
import { botaoMaisAcoes } from "../../helpers/acoes_registro.js";
import { escapar, moeda, dataBr, seloPagamento } from "./comum.js";

/*
 * Grid dos holerites com as colunas escolhidas (catálogo em GET /grid_preferencia/holerites, na ordem). Linhas com
 * pagamento gerado em azul claro, como no desktop. Ações da linha: Ver e o menu Mais ações (data-acao no item).
 */

const AVISO_SEM_TABELA = "O banco desta empresa não tem os holerites. Atualize o banco pelo SAX desktop e tente de novo.";
let avisouSemTabela = false;

function pagamento(h) {
    if (!h.titulo) return seloPagamento(h);
    const doc = h.documento ? ` · ${escapar(h.documento)}` : "";
    const sub = h.data_pagamento ? `pago em ${dataBr(h.data_pagamento)}` : h.vencimento ? `vence ${dataBr(h.vencimento)}` : "";
    return `${seloPagamento(h)}<div class="grid-subtitulo text-nowrap">Título ${h.titulo}${doc}${sub ? ` · ${sub}` : ""}</div>`;
}

const DESENHOS = {
    codigo: (h) => `<span class="grid-numero">${h.numero}</span>`,
    funcionario: (h) => `<div class="grid-titulo">${escapar(h.funcionario_nome || `Funcionário ${h.funcionario}`)}</div>
        <div class="grid-subtitulo">Cód. ${h.funcionario}${h.planilha === "S" ? ' · <i class="fas fa-file-excel" aria-hidden="true"></i> planilha' : ""}</div>`,
    pagamento,
    moeda: (h, c) => `<span class="grid-numero">${moeda(h[c.dado])}</span>`,
    sn: (h, c) => (h[c.dado] === "S" ? '<span class="badge badge-light border">Sim</span>' : '<span class="grid-subtitulo">Não</span>'),
    data: (h, c) => escapar(dataBr(h[c.dado])),
};
// Funcionário e líquido são os últimos a ir para o "+" no celular
const PRIORIDADE = { funcionario: 1, liquido: 2, pagamento: 4 };
const DIREITA = new Set(["moeda", "numero"]);

function desenharCelula(c, h) {
    if (DESENHOS[c.tipo]) return DESENHOS[c.tipo](h, c);
    return formatarValor(c, h[c.dado]);
}

/** Itens do menu Mais ações da linha, conforme a situação do holerite. */
function menuAcoes(h) {
    const item = (acao, icone, texto, classe = "") => `<a class="dropdown-item ${classe}" href="#" data-acao="${acao}" data-id="${escapar(h.codigo)}"><i class="fas ${icone} fa-fw mr-2"></i>${texto}</a>`;
    const itens = [item("imprimir", "fa-print", "Imprimir o holerite")];
    if (!h.titulo) {
        itens.push(item("editar", "fa-pen", "Alterar"));
        if (h.liquido > 0) itens.push(item("gerar", "fa-file-invoice-dollar", "Gerar o pagamento"));
    } else {
        itens.push(item("estornar", "fa-undo", "Estornar o pagamento"));
    }
    if (h.planilha === "S") itens.push(item("importacao", "fa-file-excel", "Estornar a importação da planilha"));
    itens.push('<div class="dropdown-divider"></div>', item("excluir", "fa-trash-alt", "Excluir", "text-danger"));
    return itens.join("");
}

function colunaAcoes(h) {
    return `<div class="btn-group">
            <button type="button" class="btn btn-sm btn-light border" data-acao="ver" data-id="${escapar(h.codigo)}">Ver</button>
            ${botaoMaisAcoes(menuAcoes(h))}
        </div>`;
}

function htmlTabela(colunas) {
    return `
        <table id="datatable-holerites-lista" class="table grid-padrao">
            <thead>
                <tr>
                    ${colunas.map((c) => `<th${DIREITA.has(c.tipo) ? ' class="text-right"' : ""}>${escapar(c.rotulo)}</th>`).join("")}
                    <th></th>
                </tr>
            </thead>
            <tbody></tbody>
        </table>`;
}

/**
 * Cria a grid. Devolve { tabela, ordenacao, registros } — ordenacao: índice da coluna -> campo de ordenação da API;
 * registros(): os holerites da página atual (para as ações acharem a linha pelo código).
 * aoCarregar(total, resumo) recebe o resumo por situação e as somas da API.
 */
export function criarListagem({ getFiltros, aoCarregar, colunas }) {
    $("#datatable-list-payslips").html(htmlTabela(colunas));
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i] = c.ordem; });
    // Ordem inicial: os mais recentes primeiro (pelo código), como o desktop
    const colunaInicial = Math.max(colunas.findIndex((c) => c.coluna === "codigo"), 0);
    let pagina = [];

    const tabela = $("#datatable-holerites-lista").DataTable({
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
            ...colunas.map((c, i) => ({
                targets: i,
                orderable: !!c.ordem,
                responsivePriority: prioridadeColuna(PRIORIDADE, c, i),
                className: DIREITA.has(c.tipo) ? "text-right text-nowrap" : ["codigo", "data", "sn"].includes(c.tipo) ? "text-nowrap" : "",
            })),
            { targets: colunas.length, orderable: false, responsivePriority: 3, className: "text-right text-nowrap" },
        ],
        createdRow: (row, data, indice) => {
            const h = pagina[indice];
            if (h && h.titulo) $(row).addClass("table-info");
        },
        ajax: (data, callback) => {
            const ordem = data.order && data.order[0] ? data.order[0] : { column: colunaInicial, dir: "desc" };
            const params = {
                offset: data.start,
                limit: data.length,
                ordem: JSON.stringify([{ campo: ordenacao[ordem.column] || "codigo", ordem: ordem.dir }]),
                colunas: colunas.map((c) => c.coluna).join(","),
                ...getFiltros(),
            };
            api_get("/holerite/", params)
                .then((response) => {
                    if (response === "HTTP error: 409" && !avisouSemTabela) {
                        avisouSemTabela = true;
                        toastr["warning"](AVISO_SEM_TABELA, "Holerites", { timeOut: 0, extendedTimeOut: 0 });
                    }
                    pagina = response && Array.isArray(response.data) ? response.data : [];
                    const total = response && response.total ? parseInt(response.total, 10) : 0;
                    callback({
                        draw: data.draw,
                        recordsTotal: total,
                        recordsFiltered: total,
                        data: pagina.map((h) => [...colunas.map((c) => desenharCelula(c, h)), colunaAcoes(h)]),
                    });
                    if (aoCarregar) aoCarregar(total, response && response.resumo);
                })
                .catch(() => {
                    pagina = [];
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    toastr["error"]("Não foi possível carregar os holerites. Tente novamente.");
                });
        },
    });
    return { tabela, ordenacao, registros: () => pagina };
}

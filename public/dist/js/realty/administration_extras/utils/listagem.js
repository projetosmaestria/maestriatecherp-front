import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";
import { botaoMaisAcoes, escapar, dataBr, moeda } from "../../../helpers/acoes_registro.js";
import { itensMenu } from "./acoes.js";

/*
 * Grid da listagem de lançamentos extras do proprietário, com as colunas escolhidas pelo usuário (catálogo de
 * GET /grid_preferencia/extras_contrato_adm). Clique na linha abre a prévia (index.js); duplo clique ou Enter abre o
 * lançamento.
 */

export const SITUACOES = {
    A: '<span class="badge badge-warning">Em aberto</span>',
    P: '<span class="badge badge-info">Prévia</span>',
    F: '<span class="badge badge-success">Faturado</span>',
    C: '<span class="badge badge-secondary">Cancelado</span>',
};
const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

/** "nov/2026" da data de referência. */
export const mesAno = (d) => (/^\d{4}-\d{2}/.test(String(d || "")) ? `${MESES[Number(String(d).slice(5, 7)) - 1]}/${String(d).slice(0, 4)}` : "—");

/** Valor com o sinal: débito (−, descontado do repasse) ou crédito (+, somado ao repasse). */
export const valorDc = (r) => `<span class="grid-numero ${r.deb_cre === "C" ? "text-success" : ""}" title="${r.deb_cre === "C" ? "Crédito ao proprietário" : "Débito ao proprietário"}">${r.deb_cre === "C" ? "+" : "−"} ${moeda(r.valor)}</span>`;

const textoValido = (t) => (/[\p{L}\p{N}]/u.test(String(t ?? "")) ? String(t).trim() : "");

function colunaAcoes(r) {
    const base = window.base_url || "";
    // Sem a permissão Alterar (450.03) o clique mostra o aviso; prévia e faturado não são alterados
    const editar = r.situacao === "P" || r.situacao === "F"
        ? `<button type="button" class="btn btn-sm btn-light border" disabled title="Já está na ordem de repasse: não pode ser alterado"><i class="fas fa-pen"></i></button>`
        : `<a ${linkPermitido(`${base}/realty/administration_extras/edit/${r.codigo}`, "alterar")} class="btn btn-sm btn-light border" title="Editar"><i class="fas fa-pen"></i></a>`;
    return `
        <div class="btn-group">
            <a href="${base}/realty/administration_extras/view/${r.codigo}" class="btn btn-sm btn-light border">Ver</a>
            ${editar}
            ${botaoMaisAcoes(itensMenu(r))}
        </div>`;
}

// Desenho das colunas próprias da tela (pelo tipo do catálogo); as demais usam formatarValor()
const DESENHOS = {
    referencia: (r) => `<div class="grid-titulo text-nowrap">${mesAno(r.referencia)}</div><div class="grid-subtitulo">${dataBr(r.referencia)}</div>`,
    proprietario: (r) => {
        const nome = textoValido(r.proprietario_nome) || `Fornecedor ${r.proprietario}`;
        const fantasia = textoValido(r.proprietario_fantasia);
        return `<div class="grid-titulo">${escapar(nome)}</div><div class="grid-subtitulo">Cód. ${escapar(r.proprietario)}${fantasia && fantasia !== nome ? ` · ${escapar(fantasia)}` : ""}</div>`;
    },
    servico: (r) => `<div>${escapar(r.servico_nome || `Serviço ${r.servico}`)}</div><div class="grid-subtitulo">Cód. ${escapar(r.servico)}</div>`,
    valor_dc: valorDc,
    situacao_extra: (r) => SITUACOES[r.situacao] || escapar(r.situacao),
    deb_cre: (r) => (r.deb_cre === "C" ? '<span class="badge badge-light border text-success">Crédito</span>' : '<span class="badge badge-light border">Débito</span>'),
    empresa: (r) => `<div>${escapar(r.empresa_nome || `Empresa ${r.filial}`)}</div><div class="grid-subtitulo">Empresa ${escapar(r.filial)}</div>`,
    codigo: (r, c) => (Number(r[c.dado]) ? `<span class="grid-numero">${escapar(r[c.dado])}</span>` : '<span class="grid-subtitulo">—</span>'),
};
// Colunas principais (1 a 3) são as últimas a ir para o "+"
const PRIORIDADE = { referencia: 1, valor: 2, situacao: 3 };
const DIREITA = new Set(["moeda", "quantidade", "numero", "valor_dc", "codigo"]);

function desenharCelula(c, r) {
    if (DESENHOS[c.tipo]) return DESENHOS[c.tipo](r, c);
    return formatarValor(c, r[c.dado]);
}

function htmlTabela(colunas) {
    return `
        <table id="datatable-extras-lista" class="table grid-padrao">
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
 * aoCarregar(resposta) recebe o total e os totais de débitos e créditos; aoLinha(registro), cada lançamento carregado.
 */
export function criarListagem({ getFiltros, aoCarregar, colunas, aoLinha }) {
    $("#datatable-list-extras").html(htmlTabela(colunas));
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    const ultima = colunas.length + 1;
    const colunaInicial = Math.max(colunas.findIndex((c) => c.coluna === "referencia"), 0) + 1;

    const tabela = $("#datatable-extras-lista").DataTable({
        responsive: true,
        autoWidth: false,
        processing: true,
        serverSide: true,
        searching: false,
        pageLength: 25,
        lengthMenu: [[10, 25, 50, 100], [10, 25, 50, 100]],
        // Referência mais recente primeiro, como a consulta do desktop
        order: [[colunaInicial, "desc"]],
        language: IDIOMA_DATATABLE,
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: [
            { targets: 0, orderable: false, checkboxes: { selectRow: true }, responsivePriority: 3 },
            ...colunas.map((c, i) => ({
                targets: i + 1,
                orderable: !!c.ordem || !!c.sql,
                responsivePriority: prioridadeColuna(PRIORIDADE, c, i),
                className: DIREITA.has(c.tipo) ? "text-right text-nowrap" : ["data", "sn", "situacao_extra", "deb_cre", "referencia"].includes(c.tipo) ? "text-nowrap" : "",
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
                ordem: JSON.stringify([{ campo: ordenacao[ordem.column] || (coluna && coluna.coluna) || "referencia", ordem: ordem.dir }]),
                colunas: colunas.map((c) => c.coluna).join(","),
                ...getFiltros(),
            };

            api_get("/contrato_adm_extra/", params)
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
                    if (aoCarregar) aoCarregar({ total, debitos: Number(response && response.debitos) || 0, creditos: Number(response && response.creditos) || 0 });
                })
                .catch(() => {
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    toastr["error"]("Não foi possível carregar os lançamentos extras. Tente novamente.");
                });
        },
    });
    return { tabela, ordenacao };
}

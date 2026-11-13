import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";
import { botaoMaisAcoes, escapar, moeda } from "../../../helpers/acoes_registro.js";
import { itensMenu } from "./acoes.js";

/*
 * Grid da listagem de lançamentos extras da locação, com as colunas escolhidas pelo usuário (catálogo de
 * GET /grid_preferencia/extras_locacao). Clique na linha abre a prévia (index.js); duplo clique ou Enter abre o
 * lançamento.
 */

export const SITUACOES = {
    A: '<span class="badge badge-warning">Em aberto</span>',
    P: '<span class="badge badge-info">Prévia</span>',
    F: '<span class="badge badge-success">Faturado</span>',
    C: '<span class="badge badge-secondary">Cancelado</span>',
};
// O valor gravado continua D/C (como o desktop); na tela, pelo efeito no locatário
export const DEB_CRE = {
    C: { texto: "Cobrança", explicacao: "Cobrar do locatário — soma ao aluguel" },
    D: { texto: "Desconto", explicacao: "Descontar do locatário — abate do aluguel" },
};

/** Valor com o sinal: cobrança (+, soma ao aluguel) ou desconto (−, abate do aluguel). */
export const valorDc = (r) => `<span class="grid-numero ${r.deb_cre === "D" ? "text-danger" : ""}" title="${DEB_CRE[r.deb_cre === "D" ? "D" : "C"].explicacao}">${r.deb_cre === "D" ? "−" : "+"} ${moeda(r.valor)}</span>`;

export const seloDebCre = (r) => (r.deb_cre === "D"
    ? '<span class="badge badge-light border text-danger">Desconto</span>'
    : '<span class="badge badge-light border">Cobrança</span>');

const textoValido = (t) => (/[\p{L}\p{N}]/u.test(String(t ?? "")) ? String(t).trim() : "");
export const nomeLocatario = (r) => textoValido(r.locatario_nome) || textoValido(r.locatario_fantasia) || `Cliente ${r.locatario}`;

/** Faturado e cancelado não são alterados (o desktop bloqueia). */
export const podeAlterar = (r) => r.situacao === "A" || r.situacao === "P";

function colunaAcoes(r) {
    const base = window.base_url || "";
    // Sem a permissão Alterar (451.03) o clique mostra o aviso; faturado e cancelado não são alterados
    const editar = podeAlterar(r)
        ? `<a ${linkPermitido(`${base}/realty/lease_extras/edit/${r.codigo}`, "alterar")} class="btn btn-sm btn-light border" title="Editar"><i class="fas fa-pen"></i></a>`
        : `<button type="button" class="btn btn-sm btn-light border" disabled title="${r.situacao === "F" ? "Faturado" : "Cancelado"}: não pode ser alterado"><i class="fas fa-pen"></i></button>`;
    return `
        <div class="btn-group">
            <a href="${base}/realty/lease_extras/view/${r.codigo}" class="btn btn-sm btn-light border">Ver</a>
            ${botaoMaisAcoes(itensMenu(r))}
            ${editar}
        </div>`;
}

// Desenho das colunas próprias da tela (pelo tipo do catálogo); as demais usam formatarValor()
const DESENHOS = {
    locacao: (r) => `<div class="grid-titulo">${escapar(nomeLocatario(r))}</div><div class="grid-subtitulo">Locação <span class="grid-numero">${escapar(r.locacao)}</span></div>`,
    servico: (r) => `<div>${escapar(r.servico_nome || `Serviço ${r.servico}`)}</div><div class="grid-subtitulo">Cód. ${escapar(r.servico)}</div>`,
    valor_dc: valorDc,
    situacao_extra: (r) => SITUACOES[r.situacao] || escapar(r.situacao),
    situacao_repasse: (r) => SITUACOES[r.situacao_repasse] || '<span class="grid-subtitulo">—</span>',
    deb_cre: seloDebCre,
    empresa: (r) => `<div>${escapar(r.empresa_nome || `Empresa ${r.filial}`)}</div><div class="grid-subtitulo">Empresa ${escapar(r.filial)}</div>`,
    codigo: (r, c) => (Number(r[c.dado]) ? `<span class="grid-numero">${escapar(r[c.dado])}</span>` : '<span class="grid-subtitulo">—</span>'),
};
// Colunas principais (1 a 3) são as últimas a ir para o "+"
const PRIORIDADE = { vencimento: 1, valor: 2, situacao: 3 };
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
 * aoCarregar(resposta) recebe o total e os totais de cobranças e descontos; aoLinha(registro), cada lançamento carregado.
 */
export function criarListagem({ getFiltros, aoCarregar, colunas, aoLinha }) {
    $("#datatable-list-extras").html(htmlTabela(colunas));
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    const ultima = colunas.length + 1;
    const colunaInicial = Math.max(colunas.findIndex((c) => c.coluna === "vencimento"), 0) + 1;

    const tabela = $("#datatable-extras-lista").DataTable({
        responsive: true,
        autoWidth: false,
        processing: true,
        serverSide: true,
        searching: false,
        pageLength: 25,
        lengthMenu: [[10, 25, 50, 100], [10, 25, 50, 100]],
        // Vencimento mais recente primeiro
        order: [[colunaInicial, "desc"]],
        language: IDIOMA_DATATABLE,
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: [
            { targets: 0, orderable: false, checkboxes: { selectRow: true }, responsivePriority: 3 },
            ...colunas.map((c, i) => ({
                targets: i + 1,
                orderable: !!c.ordem || !!c.sql,
                responsivePriority: prioridadeColuna(PRIORIDADE, c, i),
                className: DIREITA.has(c.tipo) ? "text-right text-nowrap" : ["data", "sn", "situacao_extra", "situacao_repasse", "deb_cre"].includes(c.tipo) ? "text-nowrap" : "",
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
                ordem: JSON.stringify([{ campo: ordenacao[ordem.column] || (coluna && coluna.coluna) || "vencimento", ordem: ordem.dir }]),
                colunas: colunas.map((c) => c.coluna).join(","),
                ...getFiltros(),
            };

            api_get("/locacao_extra/", params)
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
                    if (aoCarregar) aoCarregar({ total, cobrancas: Number(response && response.cobrancas) || 0, descontos: Number(response && response.descontos) || 0 });
                })
                .catch(() => {
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    toastr["error"]("Não foi possível carregar os lançamentos extras. Tente novamente.");
                });
        },
    });
    return { tabela, ordenacao };
}

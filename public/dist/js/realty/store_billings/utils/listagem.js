import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";
import { botaoMaisAcoes, escapar, dataBr } from "../../../helpers/acoes_registro.js";
import { itensMenu } from "./acoes.js";

/*
 * Grid da listagem do faturamento de loja, com as colunas escolhidas pelo usuário (catálogo de
 * GET /grid_preferencia/faturamento_loja). Clique na linha abre a prévia (index.js); duplo clique ou Enter abre o
 * lançamento.
 */

export const SITUACOES = {
    A: '<span class="badge badge-warning">Em aberto</span>',
    P: '<span class="badge badge-info">Prévia</span>',
    F: '<span class="badge badge-success">Faturado</span>',
    C: '<span class="badge badge-secondary">Cancelado</span>',
};
export const MESES = ["", "janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

const textoValido = (t) => (/[\p{L}\p{N}]/u.test(String(t ?? "")) ? String(t).trim() : "");
export const nomeLocatario = (r) => textoValido(r.locatario_nome) || textoValido(r.locatario_fantasia) || `Cliente ${r.locatario}`;
export const nomeImovel = (r) => `${String(r.imovel).padStart(4, "0")} / ${r.imovel_nome || `Imóvel ${r.imovel}`}${r.tipo_imovel === "S" ? " (sub-box)" : ""}`;

/** Mês da data de referência por extenso ("novembro de 2026"). */
export const mesReferencia = (data) => {
    const [ano, mes] = String(data || "").split("-").map(Number);
    return ano > 1900 && mes ? `${MESES[mes]} de ${ano}` : "";
};

/** Só o que está em aberto é alterado (prévia e faturado já estão numa ordem; cancelado não muda). */
export const podeAlterar = (r) => r.situacao === "A";
const motivoNaoAlterar = (r) => ({ P: "Em prévia", F: "Faturado", C: "Cancelado" }[r.situacao] || "") + ": não pode ser alterado";

function colunaAcoes(r) {
    const base = window.base_url || "";
    // Sem a permissão Alterar (452.03) o clique mostra o aviso; prévia, faturado e cancelado não são alterados
    const editar = podeAlterar(r)
        ? `<a ${linkPermitido(`${base}/realty/store_billings/edit/${r.codigo}`, "alterar")} class="btn btn-sm btn-light border" title="Editar"><i class="fas fa-pen"></i></a>`
        : `<button type="button" class="btn btn-sm btn-light border" disabled title="${motivoNaoAlterar(r)}"><i class="fas fa-pen"></i></button>`;
    return `
        <div class="btn-group">
            <a href="${base}/realty/store_billings/view/${r.codigo}" class="btn btn-sm btn-light border">Ver</a>
            ${botaoMaisAcoes(itensMenu(r))}
            ${editar}
        </div>`;
}

// Desenho das colunas próprias da tela (pelo tipo do catálogo); as demais usam formatarValor()
const DESENHOS = {
    locacao: (r) => `<div class="grid-titulo">${escapar(nomeLocatario(r))}</div><div class="grid-subtitulo">Locação <span class="grid-numero">${escapar(r.locacao)}</span></div>`,
    referencia: (r) => (r.data_refer
        ? `<div>${dataBr(r.data_refer)}</div><div class="grid-subtitulo">${escapar(mesReferencia(r.data_refer))}${r.calcular_dobrado === "S" ? " · 13º dobrado" : ""}</div>`
        : '<span class="grid-subtitulo">—</span>'),
    situacao_fatur: (r) => SITUACOES[r.situacao] || escapar(r.situacao),
    situacao_repasse: (r) => SITUACOES[r.situacao_repasse] || '<span class="grid-subtitulo">—</span>',
    empresa: (r) => `<div>${escapar(r.empresa_nome || `Empresa ${r.filial}`)}</div><div class="grid-subtitulo">Empresa ${escapar(r.filial)}</div>`,
    codigo: (r, c) => (Number(r[c.dado]) ? `<span class="grid-numero">${escapar(r[c.dado])}</span>` : '<span class="grid-subtitulo">—</span>'),
};
// Colunas principais (1 a 3) são as últimas a ir para o "+"
const PRIORIDADE = { data_refer: 1, valor_calculado: 2, situacao: 3 };
const DIREITA = new Set(["moeda", "quantidade", "numero", "codigo"]);

function desenharCelula(c, r) {
    if (DESENHOS[c.tipo]) return DESENHOS[c.tipo](r, c);
    // O valor calculado zerado (não passou do mínimo) aparece apagado
    if (c.coluna === "valor_calculado" && !(Number(r.valor_calculado) > 0)) return '<span class="grid-numero text-muted" title="Não passou do mínimo">0,00</span>';
    return formatarValor(c, r[c.dado]);
}

function htmlTabela(colunas) {
    return `
        <table id="datatable-faturamento-lista" class="table grid-padrao">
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
 * aoCarregar(resposta) recebe o total e os totais do faturamento e do calculado; aoLinha(registro), cada lançamento.
 */
export function criarListagem({ getFiltros, aoCarregar, colunas, aoLinha }) {
    $("#datatable-list-faturamento").html(htmlTabela(colunas));
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    const ultima = colunas.length + 1;
    const colunaInicial = Math.max(colunas.findIndex((c) => c.coluna === "data_refer"), 0) + 1;

    const tabela = $("#datatable-faturamento-lista").DataTable({
        responsive: true,
        autoWidth: false,
        processing: true,
        serverSide: true,
        searching: false,
        pageLength: 25,
        lengthMenu: [[10, 25, 50, 100], [10, 25, 50, 100]],
        // Referência mais recente primeiro
        order: [[colunaInicial, "desc"]],
        language: IDIOMA_DATATABLE,
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: [
            { targets: 0, orderable: false, checkboxes: { selectRow: true }, responsivePriority: 3 },
            ...colunas.map((c, i) => ({
                targets: i + 1,
                orderable: !!c.ordem || !!c.sql,
                responsivePriority: prioridadeColuna(PRIORIDADE, c, i),
                className: DIREITA.has(c.tipo) ? "text-right text-nowrap" : ["data", "sn", "referencia", "situacao_fatur", "situacao_repasse"].includes(c.tipo) ? "text-nowrap" : "",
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
                ordem: JSON.stringify([{ campo: ordenacao[ordem.column] || (coluna && coluna.coluna) || "data_refer", ordem: ordem.dir }]),
                colunas: colunas.map((c) => c.coluna).join(","),
                ...getFiltros(),
            };

            api_get("/locacao_faturloja/", params)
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
                    if (aoCarregar) aoCarregar({ total, faturamento: Number(response && response.faturamento) || 0, calculado: Number(response && response.calculado) || 0 });
                })
                .catch(() => {
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    toastr["error"]("Não foi possível carregar o faturamento de loja. Tente novamente.");
                });
        },
    });
    return { tabela, ordenacao };
}

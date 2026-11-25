import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";
import { botaoMaisAcoes, escapar, dataBr } from "../../../helpers/acoes_registro.js";
import { itensMenu } from "./acoes.js";

/*
 * Grid da Consulta recibos do proprietário, com as colunas escolhidas pelo usuário (catálogo de
 * GET /grid_preferencia/recibos_proprietario). Clique na linha abre a prévia (index.js); duplo clique ou Enter abre a ordem.
 */

const textoValido = (t) => (/[\p{L}\p{N}]/u.test(String(t ?? "")) ? String(t).trim() : "");

/** Proprietário: razão social em destaque; fantasia (quando diferente) e CPF/CNPJ abaixo. */
export function celulaProprietario(r) {
    const fantasia = textoValido(r.proprietario_fantasia);
    const sub = [fantasia && fantasia.toUpperCase() !== String(r.proprietario_nome || "").toUpperCase() ? fantasia : "", r.proprietario_documento].filter(Boolean).join(" · ");
    return `<div class="grid-titulo">${escapar(r.proprietario_nome)}</div>${sub ? `<div class="grid-subtitulo">${escapar(sub)}</div>` : ""}`;
}

/** Selo do recibo: "Emitido em dd/mm/aaaa" (com o usuário abaixo) ou "Não emitido". */
export function seloEmissao(r) {
    if (!r.data_emissao_recibo) return '<span class="badge badge-warning">Não emitido</span>';
    return `<span class="badge badge-success">Emitido em ${dataBr(r.data_emissao_recibo)}</span>${r.usuario_emissor_nome ? `<div class="grid-subtitulo">${escapar(r.usuario_emissor_nome)}</div>` : ""}`;
}

/** Selo do e-mail: enviado (com a data), sem e-mail válido no cadastro ou nada. */
export function seloEmail(r) {
    if (r.data_envio_email) return `<span class="badge badge-info">E-mail enviado</span><div class="grid-subtitulo">${dataBr(r.data_envio_email)}</div>`;
    if (!r.email_valido) return '<span class="badge badge-light border text-danger" title="O proprietário não tem e-mail válido no cadastro">Sem e-mail</span>';
    return '<span class="grid-subtitulo">—</span>';
}

/** Ordem e mês de referência; a ordem não faturada ganha o selo da situação. */
export function celulaOrdem(r) {
    const situacao = r.ordem_situacao !== "F" ? ` <span class="badge badge-light border">${escapar(r.ordem_situacao_nome)}</span>` : "";
    return `<div>Ordem <span class="grid-numero">${escapar(r.ordem)}</span>${situacao}</div><div class="grid-subtitulo">${escapar(r.mes_referencia || r.ordem_descricao || "")}</div>`;
}

function colunaAcoes(r) {
    return `
        <div class="btn-group">
            <button type="button" class="btn btn-sm btn-light border btn-ver-recibo" data-id="${escapar(r.id)}" title="Ver a prévia">Ver</button>
            ${botaoMaisAcoes(itensMenu(r))}
        </div>`;
}

// Desenho das colunas próprias da tela (pelo tipo do catálogo); as demais usam formatarValor()
const DESENHOS = {
    proprietario: (r) => celulaProprietario(r),
    ordem_recibo: (r) => celulaOrdem(r),
    titulo: (r) => `<div class="grid-numero">${escapar(r.documento || `Título ${r.titulo}`)}</div><div class="grid-subtitulo">Cód. ${escapar(r.titulo)}${r.vencimento ? ` · venc. ${dataBr(r.vencimento)}` : ""}</div>`,
    empresa: (r) => `<div>${escapar(r.empresa_nome || `Empresa ${r.filial}`)}</div><div class="grid-subtitulo">Empresa ${escapar(r.filial)}</div>`,
    emissao: (r) => seloEmissao(r),
    envio_email: (r) => seloEmail(r),
};
// Colunas principais (1 a 3) são as últimas a ir para o "+"
const PRIORIDADE = { proprietario: 1, emissao: 2, valor: 3 };
const DIREITA = new Set(["moeda", "quantidade", "numero"]);

function desenharCelula(c, r) {
    const desenho = DESENHOS[c.tipo];
    if (desenho) return desenho(r, c);
    return formatarValor(c, r[c.dado]);
}

function htmlTabela(colunas) {
    return `
        <table id="datatable-recibos-lista" class="table grid-padrao">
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
 * aoCarregar({ total, totalValor }) recebe a quantidade e a soma dos títulos; aoLinha(registro), cada linha.
 */
export function criarListagem({ getFiltros, aoCarregar, colunas, aoLinha }) {
    $("#datatable-list-recibos").html(htmlTabela(colunas));
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    const ultima = colunas.length + 1;
    // Como o desktop: por proprietário e ordem
    const colunaInicial = Math.max(colunas.findIndex((c) => c.coluna === "proprietario"), 0) + 1;

    const tabela = $("#datatable-recibos-lista").DataTable({
        responsive: true,
        autoWidth: false,
        processing: true,
        serverSide: true,
        searching: false,
        pageLength: 25,
        lengthMenu: [[10, 25, 50, 100], [10, 25, 50, 100]],
        order: [[colunaInicial, "asc"]],
        language: IDIOMA_DATATABLE,
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: [
            { targets: 0, orderable: false, checkboxes: { selectRow: true }, responsivePriority: 3 },
            ...colunas.map((c, i) => ({
                targets: i + 1,
                orderable: !!c.ordem || !!c.sql,
                responsivePriority: prioridadeColuna(PRIORIDADE, c, i),
                className: DIREITA.has(c.tipo) ? "text-right text-nowrap" : ["data", "sn", "emissao", "envio_email"].includes(c.tipo) ? "text-nowrap" : "",
            })),
            { targets: ultima, orderable: false, responsivePriority: 2, className: "text-right text-nowrap" },
        ],
        select: { style: "multi", selector: "td:first-child" },
        ajax: (data, callback) => {
            const ordem = data.order && data.order[0] ? data.order[0] : { column: colunaInicial, dir: "asc" };
            const coluna = colunas[ordem.column - 1];
            const params = {
                offset: data.start,
                limit: data.length,
                ordem: JSON.stringify([{ campo: ordenacao[ordem.column] || (coluna && coluna.coluna) || "proprietario", ordem: ordem.dir }]),
                colunas: colunas.map((c) => c.coluna).join(","),
                ...getFiltros(),
            };

            api_get("/recibo_proprietario/", params)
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
                    if (aoCarregar) aoCarregar({ total, totalValor: Number(totais.valor) || 0 });
                })
                .catch(() => {
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    toastr["error"]("Não foi possível carregar os recibos do proprietário. Tente novamente.");
                });
        },
    });
    return { tabela, ordenacao };
}

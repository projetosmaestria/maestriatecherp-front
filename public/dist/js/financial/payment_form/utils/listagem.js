import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { botaoMercosGrid } from "../../../helpers/mercos_vinculo.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";

/*
 * Grid da listagem de Formas de pagamento. O utils/datatable.js continua sendo o modal de busca usado
 * por outras telas (nota de entrada e vendas) e não deve ser alterado por esta tela.
 */

function escapar(texto) {
    return String(texto ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

const numero = (v) => parseFloat(v) || 0;

function percentual(v) {
    const n = numero(v);
    return n ? `${n.toLocaleString("pt-BR", { minimumFractionDigits: 0, maximumFractionDigits: 2 })}%` : "";
}

/** "3 parcelas · 1ª em 30 dias · a cada 30 dias" (o mesmo texto da exportação). */
function parcelamento(f) {
    const n = parseInt(f.num_parcelas, 10) || 0;
    const entrada = parseInt(f.dias_entrada, 10) || 0;
    const intervalo = parseInt(f.intervalo, 10) || 0;
    if (n <= 0 || (n === 1 && entrada === 0)) return "À vista";
    const partes = [n === 1 ? "1 parcela" : `${n} parcelas`, entrada === 0 ? "1ª à vista" : `1ª em ${entrada} dias`];
    if (n > 1) partes.push(`a cada ${intervalo} dias`);
    return partes.join(" · ");
}

function colunaForma(f) {
    const sub = parcelamento(f).toLowerCase() === String(f.descricao || "").trim().toLowerCase() ? "" : `<div class="grid-subtitulo">${escapar(parcelamento(f))}</div>`;
    return `<div class="grid-titulo">${escapar(f.descricao)}</div>${sub}`;
}

function colunaAjustes(f) {
    const partes = [];
    if (percentual(f.acrescimo)) partes.push(`<span class="badge badge-light border">+${percentual(f.acrescimo)} acréscimo</span>`);
    if (percentual(f.desconto)) partes.push(`<span class="badge badge-light border">−${percentual(f.desconto)} desconto</span>`);
    return partes.length ? partes.join(" ") : '<span class="grid-subtitulo">Nenhum</span>';
}

function colunaAcoes(f) {
    const base = window.base_url || "";
    // Sem a permissão Alterar (004.03) o clique mostra o aviso em vez de abrir a tela
    return `
        <div class="btn-group">
            <a href="${base}/financial/payment_form/view/${f.codigo}" class="btn btn-sm btn-light border">Ver</a>
            <a ${linkPermitido(`${base}/financial/payment_form/edit/${f.codigo}`, "alterar")} class="btn btn-sm btn-light border" title="Editar"><i class="fas fa-pen"></i></a>
            ${botaoMercosGrid("forma_pagamento", f.codigo, f.descricao)}
        </div>`;
}

// Desenho das colunas próprias da tela (pelo tipo do catálogo); as demais usam formatarValor()
const DESENHOS = {
    forma: colunaForma,
    prazo: (f) => `<span class="grid-numero">${numero(f.prazo_medio).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} dias</span>`,
    ajustes: colunaAjustes,
    site: (f) => (f.site === "S" ? '<span class="badge badge-info">No site</span>' : '<span class="grid-subtitulo">—</span>'),
    situacao: (f) => (f.ativo === "N" ? '<span class="badge badge-secondary">Inativa</span>' : '<span class="badge badge-success">Ativa</span>'),
};
// Colunas principais (1 a 3) são as últimas a ir para o "+"; as demais seguem a ordem escolhida (prioridadeColuna)
const PRIORIDADE = { forma: 1, prazo_medio: 4, codigo: 5, ativo: 6, ajustes: 7, site: 8 };
const DIREITA = new Set(["moeda", "quantidade"]);

function desenharCelula(c, f) {
    if (c.coluna === "codigo") return `<span class="grid-numero">${escapar(f.codigo)}</span>`;
    if (DESENHOS[c.tipo]) return DESENHOS[c.tipo](f);
    return formatarValor(c, f[c.dado]);
}

function htmlTabela(colunas) {
    return `
        <table id="datatable-formas-lista" class="table grid-padrao">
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
 * Cria a grid com as colunas escolhidas (metadados de GET /grid_preferencia/formas_pagamento, na ordem).
 * Devolve { tabela, ordenacao } — ordenacao: índice da coluna -> campo de ordenação da API.
 */
function criarListagem({ getFiltros, aoCarregar, colunas }) {
    $("#datatable-list-formas").html(htmlTabela(colunas));
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    const ultima = colunas.length + 1;
    const inicial = colunas.findIndex((c) => c.coluna === "forma") + 1 || 1;

    // Caixa de seleção sempre visível (padrão de telas); sem a permissão Excluir o botão Remover mostra o aviso
    const tabela = $("#datatable-formas-lista").DataTable({
        responsive: true,
        autoWidth: false,
        processing: true,
        serverSide: true,
        searching: false,
        pageLength: 25,
        lengthMenu: [[10, 25, 50, 100], [10, 25, 50, 100]],
        order: [[inicial, "asc"]],
        language: IDIOMA_DATATABLE,
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: [
            { targets: 0, orderable: false, checkboxes: { selectRow: true }, responsivePriority: 3 },
            ...colunas.map((c, i) => ({
                targets: i + 1,
                orderable: !!c.ordem,
                responsivePriority: prioridadeColuna(PRIORIDADE, c, i),
                className: DIREITA.has(c.tipo) ? "text-right text-nowrap" : ["data", "prazo"].includes(c.tipo) ? "text-nowrap" : "",
            })),
            { targets: ultima, orderable: false, responsivePriority: 2, className: "text-right text-nowrap" },
        ],
        select: { style: "multi", selector: "td:first-child" },
        ajax: (data, callback) => {
            const ordem = data.order && data.order[0] ? data.order[0] : { column: inicial, dir: "asc" };
            const params = {
                offset: data.start,
                limit: data.length,
                ordem: JSON.stringify([{ campo: ordenacao[ordem.column] || "descricao", ordem: ordem.dir }]),
                colunas: colunas.map((c) => c.coluna).join(","),
            };
            Object.entries(getFiltros()).forEach(([k, v]) => { if (v !== "") params[k] = v; });

            api_get("/forma_pagamento/", params)
                .then((response) => {
                    const lista = response && Array.isArray(response.data) ? response.data : [];
                    const total = response && response.total ? parseInt(response.total, 10) : 0;
                    callback({
                        draw: data.draw,
                        recordsTotal: total,
                        recordsFiltered: total,
                        data: lista.map((f) => [f.codigo, ...colunas.map((c) => desenharCelula(c, f)), colunaAcoes(f)]),
                    });
                })
                .catch(() => {
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    toastr["error"]("Não foi possível carregar as formas de pagamento. Tente novamente.");
                });
        },
    });
    // Resumo pelo desenho da grid: o DataTables descarta respostas antigas quando os filtros mudam rápido
    if (aoCarregar) tabela.on("draw", () => aoCarregar(tabela.page.info().recordsDisplay));
    return { tabela, ordenacao };
}

export { criarListagem, parcelamento, escapar };

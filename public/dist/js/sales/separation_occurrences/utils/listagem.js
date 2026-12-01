import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";

/*
 * Grid de Vendas > Relatórios gerenciais > Ocorrências da separação (venda) e da conferência do recebimento (compra), com as colunas escolhidas pelo usuário
 * (GET /grid_preferencia/separacao_ocorrencias). Só consulta: sem abrir registro nem remover.
 */

export function escapar(texto) {
    return String(texto ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

// Cor do selo por tipo (só texto + contorno: o nome do tipo sempre aparece escrito)
const SELOS = {
    NAO_ENCONTRADO: "badge-light border",
    FORA_DO_PEDIDO: "badge-warning",
    ACIMA_DO_VENDIDO: "badge-danger",
    LOTE_SERIE: "badge-info",
    PRODUTO_INATIVO: "badge-secondary",
    AVARIA: "badge-danger",
    FALTA: "badge-warning",
    OUTRO: "badge-light border",
};

export function seloTipo(tipo, rotulo) {
    return `<span class="badge ${SELOS[tipo] || "badge-light border"}">${escapar(rotulo || tipo)}</span>`;
}

export const dataHoraBr = (v) => {
    const m = /^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2})/.exec(String(v || ""));
    return m ? `${m[3]}/${m[2]}/${m[1]} ${m[4]}:${m[5]}` : "";
};
const qtd = (v) => Number(v || 0).toLocaleString("pt-BR", { maximumFractionDigits: 3 });

const DESENHOS = {
    datahora: (r) => `<span class="text-nowrap">${escapar(dataHoraBr(r.data_hora))}</span>`,
    ocorrencia: (r) => seloTipo(r.tipo, r.tipo_rotulo),
    produto: (r) => (Number(r.produto)
        ? `<div class="grid-titulo">${escapar(r.produto_descricao || "Produto " + r.produto)}</div><div class="grid-subtitulo">Cód. ${escapar(r.produto)} · lido ${escapar(r.codigo_lido)}</div>`
        : `<div class="grid-titulo text-muted">Código não cadastrado</div><div class="grid-subtitulo">lido ${escapar(r.codigo_lido)}</div>`),
    colaborador: (r) => `<div>${escapar(r.colaborador)}</div>${r.estacao ? `<div class="grid-subtitulo">${escapar(r.estacao)}</div>` : ""}`,
    pedido: (r) => `<span class="grid-numero">${r.tipo_pedido === "C" ? "Compra " : ""}${escapar(r.orcamento)}</span>${r.cliente_nome ? `<div class="grid-subtitulo">${escapar(r.cliente_nome)}</div>` : ""}`,
};
const PRIORIDADE = { tipo: 1, produto: 2, data_hora: 3 };
const DIREITA = new Set(["moeda", "quantidade", "numero"]);

function desenharCelula(c, r) {
    if (DESENHOS[c.tipo]) return DESENHOS[c.tipo](r);
    if (c.tipo === "quantidade") return `<span class="grid-numero">${qtd(r[c.dado])}</span>`;
    if (c.coluna === "mensagem") return `<span class="small">${escapar(r.mensagem)}</span>`;
    return formatarValor(c, r[c.dado]);
}

function htmlTabela(colunas) {
    return `
        <table id="datatable-ocorrencias" class="table grid-padrao">
            <thead>
                <tr>
                    <th></th>
                    ${colunas.map((c) => `<th${DIREITA.has(c.tipo) ? ' class="text-right"' : ""}>${escapar(c.rotulo)}</th>`).join("")}
                </tr>
            </thead>
            <tbody></tbody>
        </table>`;
}

/**
 * Cria a grid. Devolve { tabela, ordenacao } — ordenacao: índice da coluna -> campo de ordenação da API.
 * aoCarregar(total) depois de cada desenho.
 */
export function criarListagem({ getFiltros, aoCarregar, colunas }) {
    $("#grid-lista").html(htmlTabela(colunas));
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    const inicial = colunas.findIndex((c) => c.coluna === "data_hora") + 1;

    const tabela = $("#datatable-ocorrencias").DataTable({
        responsive: true,
        autoWidth: false,
        processing: true,
        serverSide: true,
        searching: false,
        pageLength: 25,
        lengthMenu: [[10, 25, 50, 100], [10, 25, 50, 100]],
        order: inicial > 0 ? [[inicial, "desc"]] : [],
        language: IDIOMA_DATATABLE,
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: [
            { targets: 0, orderable: false, checkboxes: { selectRow: true }, responsivePriority: 1, className: "all" },
            ...colunas.map((c, i) => ({
                targets: i + 1,
                orderable: !!c.ordem,
                responsivePriority: prioridadeColuna(PRIORIDADE, c, i),
                className: DIREITA.has(c.tipo) ? "text-right text-nowrap" : "",
            })),
        ],
        select: { style: "multi", selector: "td:first-child" },
        ajax: (data, callback) => {
            const ordem = data.order && data.order[0] ? data.order[0] : null;
            const params = {
                offset: data.start,
                limit: data.length,
                ordem: JSON.stringify([{ campo: (ordem && ordenacao[ordem.column]) || "data_hora", ordem: ordem ? ordem.dir : "desc" }]),
                colunas: colunas.map((c) => c.coluna).join(","),
            };
            Object.entries(getFiltros()).forEach(([k, v]) => { if (v !== "" && v !== undefined && v !== null) params[k] = v; });

            api_get("/separacao_ocorrencia/", params)
                .then((response) => {
                    const lista = response && Array.isArray(response.data) ? response.data : [];
                    const total = response && response.total ? parseInt(response.total, 10) : 0;
                    callback({
                        draw: data.draw,
                        recordsTotal: total,
                        recordsFiltered: total,
                        data: lista.map((r) => [r.id, ...colunas.map((c) => desenharCelula(c, r))]),
                    });
                })
                .catch(() => {
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    toastr["error"]("Não foi possível carregar as ocorrências. Tente novamente.");
                });
        },
    });
    if (aoCarregar) tabela.on("draw", () => aoCarregar(tabela.page.info().recordsDisplay));
    return { tabela, ordenacao };
}

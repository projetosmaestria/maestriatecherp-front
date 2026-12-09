import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";
import { botaoMaisAcoes, escapar, dataBr, base } from "../../../helpers/acoes_registro.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { menuAcoes } from "./acoes.js";

/*
 * Grid da solicitação de viagem, com as colunas escolhidas pelo usuário (GET /grid_preferencia/solicitacoes_viagem).
 * Os registros da página ficam em `registros` (código -> linha da API). Como o desktop, a situação tem cor
 * (Aguardando laranja, Aprovada verde, Rejeitada vermelha).
 */

export const registros = new Map();
const CORES = { AGUARDANDO: "warning", APROVADA: "success", REJEITADA: "danger" };

/** Selo da situação. */
export const seloStatus = (r) => `<span class="badge badge-${CORES[r.status] || "secondary"}">${escapar(r.status_texto || "Aguardando")}</span>`;
/** "dd/mm/aaaa hh:mm" de uma data e hora da viagem. */
export const quando = (d, h) => (d ? `${dataBr(d)}${h ? ` ${h}` : ""}` : "");

/** Botão principal da linha: Alterar enquanto aguarda (com a 201.04), Ver nas demais. */
function colunaAcoes(r) {
    const principal = r.status === "AGUARDANDO"
        ? `<a ${linkPermitido(`${base()}/financial/travel_requests/edit/${r.codigo}`, "solicitar")} class="btn btn-sm btn-light border">Alterar</a>`
        : `<a href="${base()}/financial/travel_requests/view/${r.codigo}" class="btn btn-sm btn-light border">Ver</a>`;
    return `<div class="btn-group">${principal}${botaoMaisAcoes(menuAcoes(r))}</div>`;
}

const vazio = '<span class="grid-subtitulo">—</span>';
const DESENHOS = {
    solicitante: (r) => `<div class="grid-titulo">${escapar(r.colaborador_nome) || "—"}</div><div class="grid-subtitulo">Cód. ${escapar(r.colaborador)}</div>`,
    periodo: (r, c) => {
        const [d, h] = c.coluna === "retorno" ? [r.data_retorno, r.hora_retorno] : [r.data_saida, r.hora_saida];
        return d ? `<span class="text-nowrap">${dataBr(d)}</span>${h ? `<div class="grid-subtitulo">${escapar(h)}</div>` : ""}` : vazio;
    },
    status: (r) => seloStatus(r),
    pagamento: (r) => (r.pagamento ? `<a href="${base()}/financial/payments/view/${r.pagamento}" target="_blank" rel="noopener" class="grid-numero" title="Abrir o título no contas a pagar">${escapar(r.pagamento)}</a>` : vazio),
};
const VALORES = {
    codigo: (r) => `<span class="grid-numero">${escapar(r.codigo)}</span>`,
    destino: (r) => `<span class="grid-titulo">${escapar(r.destino) || "—"}</span>${r.dias ? `<div class="grid-subtitulo">${r.dias} dia${r.dias > 1 ? "s" : ""}</div>` : ""}`,
    veiculo: (r) => (r.solicita_veiculo === "S" ? `<span title="${escapar(r.veiculo_descricao || "Veículo a definir")}">Sim</span>${r.veiculo_descricao ? `<div class="grid-subtitulo">${escapar(r.veiculo_descricao)}</div>` : ""}` : "Não"),
};
const PRIORIDADE = { solicitante: 1, status: 4, pagamento: 5, destino: 6, saida: 7, valor: 8, retorno: 9, codigo: 10, adiantamento: 11, veiculo: 12, empresa: 13 };
const DIREITA = new Set(["moeda", "quantidade", "numero"]);

function desenharCelula(c, r) {
    if (VALORES[c.coluna]) return VALORES[c.coluna](r);
    if (DESENHOS[c.tipo]) return DESENHOS[c.tipo](r, c);
    const v = c.dado ? r[c.dado] : r[`col_${c.coluna}`];
    if (c.tipo === "data" && (!v || String(v).startsWith("0000"))) return vazio;
    if (c.tipo === "texto" && !v) return vazio;
    return formatarValor(c, v);
}

function htmlTabela(colunas) {
    return `
        <table id="datatable-viagens-lista" class="table grid-padrao">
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
 * Cria a grid com as colunas escolhidas. aoCarregar(total, resumo) recebe o resumo da API (por situação e valor).
 * Devolve { tabela, campoOrdem } — campoOrdem: índice da coluna da grid -> campo de ordenação da API.
 */
export function criarListagem({ getFiltros, aoCarregar, colunas }) {
    $("#grid-lista").html(htmlTabela(colunas));
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    const campoOrdem = (i) => ordenacao[i] || (colunas[i - 1] && colunas[i - 1].coluna) || "codigo";
    const ultima = colunas.length + 1;
    // As mais recentes primeiro
    const inicial = colunas.findIndex((c) => c.coluna === "codigo") + 1 || 1;
    let ultimoResumo = null;

    const tabela = $("#datatable-viagens-lista").DataTable({
        responsive: true,
        autoWidth: false,
        processing: true,
        serverSide: true,
        searching: false,
        pageLength: 25,
        lengthMenu: [[10, 25, 50, 100], [10, 25, 50, 100]],
        order: [[inicial, "desc"]],
        language: IDIOMA_DATATABLE,
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: [
            { targets: 0, orderable: false, checkboxes: { selectRow: true }, responsivePriority: 3 },
            ...colunas.map((c, i) => ({
                targets: i + 1,
                orderable: !!c.ordem,
                responsivePriority: prioridadeColuna(PRIORIDADE, c, i),
                className: DIREITA.has(c.tipo) ? "text-right text-nowrap" : c.tipo === "data" ? "text-nowrap" : "",
            })),
            { targets: ultima, orderable: false, responsivePriority: 2, className: "text-right text-nowrap" },
        ],
        select: { style: "multi", selector: "td:first-child" },
        createdRow: (linha, dados) => {
            const r = registros.get(String(dados[0]));
            if (r) $(linha).addClass(`linha-${String(r.status).toLowerCase()}`);
        },
        ajax: (data, callback) => {
            const ordem = data.order && data.order[0] ? data.order[0] : { column: inicial, dir: "desc" };
            const params = {
                offset: data.start,
                limit: data.length,
                ordem: JSON.stringify([{ campo: campoOrdem(ordem.column), ordem: ordem.dir }]),
                colunas: colunas.map((c) => c.coluna).join(","),
            };
            Object.entries(getFiltros()).forEach(([k, v]) => { if (v !== "" && v !== undefined) params[k] = v; });

            api_get("/solicitacao_viagem/", params)
                .then((response) => {
                    if (typeof response === "string") throw new Error(response);
                    const lista = response && Array.isArray(response.data) ? response.data : [];
                    const total = response && response.total ? parseInt(response.total, 10) : 0;
                    ultimoResumo = response && response.resumo ? response.resumo : null;
                    registros.clear();
                    lista.forEach((r) => registros.set(String(r.codigo), r));
                    callback({
                        draw: data.draw,
                        recordsTotal: total,
                        recordsFiltered: total,
                        data: lista.map((r) => [r.codigo, ...colunas.map((c) => desenharCelula(c, r)), colunaAcoes(r)]),
                    });
                })
                .catch((erro) => {
                    ultimoResumo = null;
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    const status = erro && erro.message ? (erro.message.match(/HTTP error: (\d+)/) || [])[1] : "";
                    toastr["error"](status === "422" ? "O filtro avançado tem uma condição inválida. Revise o filtro." : "Não foi possível carregar as solicitações de viagem. Tente novamente.");
                });
        },
    });
    if (aoCarregar) tabela.on("draw", () => aoCarregar(tabela.page.info().recordsDisplay, ultimoResumo));
    return { tabela, campoOrdem };
}

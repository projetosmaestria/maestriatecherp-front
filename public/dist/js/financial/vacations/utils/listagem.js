import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";
import { botaoMaisAcoes, escapar, base } from "../../../helpers/acoes_registro.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { menuAcoes } from "./acoes.js";

/*
 * Grid do controle de férias, com as colunas escolhidas pelo usuário (GET /grid_preferencia/ferias).
 * Os registros da página ficam em `registros` (código -> linha da API). Como o desktop, a situação tem cor
 * (Total verde, Parcial laranja) e os períodos vencidos ficam em destaque.
 */

export const registros = new Map();
const CORES = { T: "success", P: "warning", A: "secondary" };

/** Selo da situação do período aquisitivo. */
export const seloSituacao = (r) => `<span class="badge badge-${CORES[r.situacao] || "secondary"}">${escapar(r.situacao_texto || "Aberto")}</span>`;
/** Selo de vencido (data limite passou sem o período completo). */
export const seloVencido = (r) => (r.dias_atraso > 0 ? `<span class="badge badge-danger" title="Data limite passou sem as férias completas">Vencido há ${r.dias_atraso} dia${r.dias_atraso > 1 ? "s" : ""}</span>` : "");

function colunaAcoes(r) {
    return `
        <div class="btn-group">
            <a ${linkPermitido(`${base()}/financial/vacations/edit/${r.codigo}`, "alterar")} class="btn btn-sm btn-light border">Alterar</a>
            ${botaoMaisAcoes(menuAcoes(r))}
        </div>`;
}

const vazio = '<span class="grid-subtitulo">—</span>';
const DESENHOS = {
    colaborador: (r) => {
        const sub = [`Cód. ${r.colaborador}`, !r.ativo ? "Inativo/desligado" : ""].filter(Boolean).map(escapar).join(" · ");
        return `<div class="grid-titulo">${escapar(r.colaborador_nome) || "—"}</div><div class="grid-subtitulo">${sub}</div>`;
    },
    situacao: (r) => seloSituacao(r),
    atraso: (r) => (r.dias_atraso > 0 ? `<span class="grid-numero text-danger font-weight-bold">${r.dias_atraso}</span>` : vazio),
};
const VALORES = {
    codigo: (r) => `<span class="grid-numero">${escapar(r.codigo)}</span>`,
    limite: (r) => (r.data_limite ? `<span class="${r.dias_atraso > 0 ? "text-danger font-weight-bold" : ""}">${formatarValor({ tipo: "data" }, r.data_limite)}</span>` : vazio),
    dias_ferias: (r) => (r.dias_ferias ? `<span class="grid-numero">${r.dias_ferias}</span>` : vazio),
    dias_abono: (r) => (r.dias_abono ? `<span class="grid-numero">${r.dias_abono}</span>` : vazio),
    funcao: (r) => escapar(r.funcao) || vazio,
    departamento: (r) => escapar(r.departamento) || vazio,
    ult_ferias: (r) => escapar(r.ult_ferias_texto) || vazio,
};
const PRIORIDADE = { colaborador: 1, situacao: 4, limite: 5, dias_atraso: 6, ferias_inicial: 7, aquisicao_inicial: 8, aquisicao_final: 9, codigo: 10 };
const DIREITA = new Set(["moeda", "quantidade", "numero", "atraso"]);

function desenharCelula(c, r) {
    if (VALORES[c.coluna]) return VALORES[c.coluna](r);
    if (DESENHOS[c.tipo]) return DESENHOS[c.tipo](r);
    const v = c.dado ? r[c.dado] : r[`col_${c.coluna}`];
    if (c.tipo === "data" && (!v || String(v).startsWith("0000"))) return vazio;
    return formatarValor(c, v);
}

function htmlTabela(colunas) {
    return `
        <table id="datatable-ferias-lista" class="table grid-padrao">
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
 * Cria a grid com as colunas escolhidas. aoCarregar(total, resumo) recebe o resumo da API (por situação, vencidos e
 * a vencer). Devolve { tabela, campoOrdem } — campoOrdem: índice da coluna da grid -> campo de ordenação da API.
 */
export function criarListagem({ getFiltros, aoCarregar, colunas }) {
    $("#grid-lista").html(htmlTabela(colunas));
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    const campoOrdem = (i) => ordenacao[i] || (colunas[i - 1] && colunas[i - 1].coluna) || "limite";
    const ultima = colunas.length + 1;
    // Como o desktop: a data limite mais próxima primeiro
    const inicial = colunas.findIndex((c) => c.coluna === "limite") + 1 || 1;
    let ultimoResumo = null;

    const tabela = $("#datatable-ferias-lista").DataTable({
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
                orderable: !!c.ordem || !!c.sql,
                responsivePriority: prioridadeColuna(PRIORIDADE, c, i),
                className: DIREITA.has(c.tipo) ? "text-right text-nowrap" : c.tipo === "data" ? "text-nowrap" : "",
            })),
            { targets: ultima, orderable: false, responsivePriority: 2, className: "text-right text-nowrap" },
        ],
        select: { style: "multi", selector: "td:first-child" },
        createdRow: (linha, dados) => {
            const r = registros.get(String(dados[0]));
            if (r && r.dias_atraso > 0) $(linha).addClass("linha-vencida");
        },
        ajax: (data, callback) => {
            const ordem = data.order && data.order[0] ? data.order[0] : { column: inicial, dir: "asc" };
            const params = {
                offset: data.start,
                limit: data.length,
                ordem: JSON.stringify([{ campo: campoOrdem(ordem.column), ordem: ordem.dir }]),
                colunas: colunas.map((c) => c.coluna).join(","),
            };
            Object.entries(getFiltros()).forEach(([k, v]) => { if (v !== "" && v !== undefined) params[k] = v; });

            api_get("/ferias/", params)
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
                    toastr["error"](status === "403"
                        ? "Você não tem permissão para consultar o controle de férias (204.01)."
                        : status === "422" ? "O filtro avançado tem uma condição inválida. Revise o filtro." : "Não foi possível carregar o controle de férias. Tente novamente.");
                });
        },
    });
    if (aoCarregar) tabela.on("draw", () => aoCarregar(tabela.page.info().recordsDisplay, ultimoResumo));
    return { tabela, campoOrdem };
}

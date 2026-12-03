import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";
import { botaoMaisAcoes, escapar, dataBr } from "../../../helpers/acoes_registro.js";
import { itensMenu } from "./acoes.js";

/*
 * Grid da listagem do histórico de locações, com as colunas escolhidas pelo usuário (catálogo de
 * GET /grid_preferencia/historico_locacao). Clique na linha abre a prévia (index.js); duplo clique ou Enter abre o
 * registro.
 */

export const TIPOS = {
    A: '<span class="badge badge-light border" title="Gerado pelo sistema: só pode ser consultado">Automático</span>',
    M: '<span class="badge badge-info">Manual</span>',
};
export const SITUACOES_LOCACAO = {
    A: '<span class="badge badge-success">Ativa</span>',
    I: '<span class="badge badge-secondary">Inativa</span>',
    C: '<span class="badge badge-danger">Cancelada</span>',
    X: '<span class="badge badge-dark">Contrato excluído</span>',
};

const textoValido = (t) => (/[\p{L}\p{N}]/u.test(String(t ?? "")) ? String(t).trim() : "");
export const nomeLocatario = (r) => textoValido(r.locatario_nome) || textoValido(r.locatario_fantasia) || (r.locatario ? `Cliente ${r.locatario}` : "Contrato excluído");
/** Só o manual é alterado e excluído (o automático é gerado pelo sistema). */
export const podeAlterar = (r) => r.tipo === "M";

/** Texto do histórico na grid: até ~220 caracteres, com o restante no título. */
function mensagemCurta(r) {
    const texto = String(r.mensagem || "");
    const curto = texto.length > 220 ? `${texto.slice(0, 220).trimEnd()}…` : texto;
    return `<div class="grid-texto-historico" style="white-space:pre-line;min-width:14rem" title="${escapar(texto.length > 220 ? texto : "")}">${escapar(curto)}</div>`;
}

function colunaAcoes(r) {
    const base = window.base_url || "";
    const editar = podeAlterar(r)
        ? `<a href="${base}/realty/lease_history/edit/${r.codigo}" class="btn btn-sm btn-light border" title="Editar"><i class="fas fa-pen"></i></a>`
        : '<button type="button" class="btn btn-sm btn-light border" disabled title="Registro automático: só pode ser consultado"><i class="fas fa-pen"></i></button>';
    return `
        <div class="btn-group">
            <a href="${base}/realty/lease_history/view/${r.codigo}" class="btn btn-sm btn-light border">Ver</a>
            ${botaoMaisAcoes(itensMenu(r))}
            ${editar}
        </div>`;
}

// Desenho das colunas próprias da tela (pelo tipo do catálogo); as demais usam formatarValor()
const DESENHOS = {
    data_hora: (r) => `<div class="grid-numero">${dataBr(r.data) || "—"}</div>${r.hora ? `<div class="grid-subtitulo">${escapar(r.hora)}</div>` : ""}`,
    locacao: (r) => `<div class="grid-titulo">${escapar(nomeLocatario(r))}</div><div class="grid-subtitulo">Locação <span class="grid-numero">${escapar(r.locacao)}</span>${r.locacao_situacao === "X" ? " · contrato excluído" : ""}</div>`,
    mensagem: mensagemCurta,
    tipo_registro: (r) => TIPOS[r.tipo] || escapar(r.tipo),
    usuario: (r) => `<div>${escapar(r.usuario_nome || `Usuário ${r.usuario}`)}</div>`,
    empresa: (r) => (r.filial ? `<div>${escapar(r.empresa_nome || `Empresa ${r.filial}`)}</div><div class="grid-subtitulo">Empresa ${escapar(r.filial)}</div>` : '<span class="grid-subtitulo">—</span>'),
    locacao_situacao: (r) => SITUACOES_LOCACAO[r.locacao_situacao] || "",
    codigo: (r, c) => (Number(r[c.dado]) ? `<span class="grid-numero">${escapar(r[c.dado])}</span>` : '<span class="grid-subtitulo">—</span>'),
};
// Colunas principais (1 a 3) são as últimas a ir para o "+"
const PRIORIDADE = { data: 1, mensagem: 2, locacao: 3, tipo: 4 };
const DIREITA = new Set(["moeda", "quantidade", "numero", "codigo"]);

function desenharCelula(c, r) {
    if (DESENHOS[c.tipo]) return DESENHOS[c.tipo](r, c);
    return formatarValor(c, r[c.dado]);
}

function htmlTabela(colunas) {
    return `
        <table id="datatable-historico-lista" class="table grid-padrao">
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
 * aoCarregar(resposta) recebe o total e a quantidade de manuais; aoLinha(registro), cada registro carregado.
 */
export function criarListagem({ getFiltros, aoCarregar, colunas, aoLinha }) {
    $("#datatable-list-historico").html(htmlTabela(colunas));
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    const ultima = colunas.length + 1;
    const colunaInicial = Math.max(colunas.findIndex((c) => c.coluna === "data"), 0) + 1;

    const tabela = $("#datatable-historico-lista").DataTable({
        responsive: true,
        autoWidth: false,
        processing: true,
        serverSide: true,
        searching: false,
        pageLength: 25,
        lengthMenu: [[10, 25, 50, 100], [10, 25, 50, 100]],
        // Registrados por último primeiro, como o desktop
        order: [[colunaInicial, "desc"]],
        language: IDIOMA_DATATABLE,
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: [
            { targets: 0, orderable: false, checkboxes: { selectRow: true }, responsivePriority: 3 },
            ...colunas.map((c, i) => ({
                targets: i + 1,
                orderable: !!c.ordem || !!c.sql,
                responsivePriority: prioridadeColuna(PRIORIDADE, c, i),
                className: DIREITA.has(c.tipo) ? "text-right text-nowrap" : ["data", "data_hora", "sn", "tipo_registro", "locacao_situacao"].includes(c.tipo) ? "text-nowrap" : "",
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
                ordem: JSON.stringify([{ campo: ordenacao[ordem.column] || (coluna && coluna.coluna) || "data", ordem: ordem.dir }]),
                colunas: colunas.map((c) => c.coluna).join(","),
                ...getFiltros(),
            };

            api_get("/locacao_historico/", params)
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
                    if (aoCarregar) aoCarregar({ total, manuais: Number(response && response.manuais) || 0 });
                })
                .catch(() => {
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    toastr["error"]("Não foi possível carregar o histórico de locações. Tente novamente.");
                });
        },
    });
    return { tabela, ordenacao };
}

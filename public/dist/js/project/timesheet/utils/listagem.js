import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";
import { escapar, dataBr, minutosTexto, seloSituacaoHora, moeda, ORIGENS } from "./comum.js";

/*
 * Grid de Projetos > Horas > Apontamentos, com as colunas escolhidas pelo usuário (GET /grid_preferencia/projeto_apontamentos).
 * Clique na linha abre o lançamento (alterar, ou só ver quando aprovado, de mês fechado ou de outra pessoa).
 */

const textoValido = (t) => (/[\p{L}\p{N}]/u.test(String(t ?? "")) ? String(t).trim() : "");
const vazio = '<span class="grid-subtitulo">—</span>';

const DESENHOS = {
    colaborador: (r) => `<div class="grid-titulo">${escapar(textoValido(r.nome_colaborador) || r.colaborador_id)}</div>${Number(r.usuario_id) !== Number(r.colaborador_id) && textoValido(r.nome_lancado_por) ? `<div class="grid-subtitulo">lançado por ${escapar(r.nome_lancado_por)}</div>` : ""}`,
    onde: (r) => `<div class="grid-titulo">${escapar(textoValido(r.nome_tarefa) || textoValido(r.nome_atividade) || "Direto no projeto")}</div>
        <div class="grid-subtitulo">${escapar([textoValido(r.nome_projeto), r.tarefa_id ? textoValido(r.nome_atividade) : ""].filter(Boolean).join(" › "))}</div>`,
    horas: (r) => `<span class="grid-numero font-weight-bold">${minutosTexto(r.minutos)}</span>${r.inicio ? `<div class="grid-subtitulo text-nowrap">${r.inicio} às ${r.fim}</div>` : ""}`,
    situacao: (r) => `${seloSituacaoHora(r.situacao)}${r.mes_fechado ? ' <i class="fas fa-lock text-muted" title="Mês fechado"></i>' : ""}${r.situacao === "R" && r.motivo_rejeicao ? `<div class="grid-subtitulo">${escapar(r.motivo_rejeicao)}</div>` : ""}`,
    origem: (r) => escapar(ORIGENS[r.origem] || r.origem || ""),
};
const PRIORIDADE = { data: 1, horas: 2, colaborador: 3, onde: 4, situacao: 5, descricao: 6 };
const DIREITA = new Set(["moeda", "quantidade", "numero", "horas"]);

function desenharCelula(c, r) {
    if (c.coluna === "codigo") return `<span class="grid-numero">${escapar(r.id)}</span>`;
    if (DESENHOS[c.tipo]) return DESENHOS[c.tipo](r, c);
    const valor = r[c.dado] ?? r[`col_${c.coluna}`];
    if (c.tipo === "data") return valor ? `<span class="text-nowrap">${dataBr(String(valor).slice(0, 10))}</span>` : vazio;
    if (c.tipo === "moeda") return valor === null || valor === undefined ? vazio : `<span class="grid-numero">${moeda(valor)}</span>`;
    if (c.tipo === "sn") return valor === "N" ? '<span class="badge badge-light border">Não</span>' : '<span class="grid-subtitulo">Sim</span>';
    if (c.tipo === "texto") return textoValido(valor) ? escapar(textoValido(valor)) : vazio;
    return formatarValor(c, valor);
}

function htmlTabela(colunas) {
    return `
        <table id="datatable-horas" class="table grid-padrao">
            <thead>
                <tr>
                    <th></th>
                    ${colunas.map((c) => `<th${DIREITA.has(c.tipo) && c.coluna !== "codigo" ? ' class="text-right"' : ""}>${escapar(c.rotulo)}</th>`).join("")}
                    <th></th>
                </tr>
            </thead>
            <tbody></tbody>
        </table>`;
}

/** Cria a grid. Devolve { tabela, ordenacao, linhas } — linhas: Map código -> lançamento da página atual. */
function criarListagem({ getFiltros, aoCarregar, colunas }) {
    $("#grid-lista").html(htmlTabela(colunas));
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    const ultima = colunas.length + 1;
    const inicial = colunas.findIndex((c) => c.coluna === "data") + 1 || 1;
    const linhas = new Map();

    const tabela = $("#datatable-horas").DataTable({
        responsive: true,
        autoWidth: false,
        processing: true,
        serverSide: true,
        searching: false,
        pageLength: 50,
        lengthMenu: [[25, 50, 100, 200], [25, 50, 100, 200]],
        order: [[inicial, "desc"]],
        language: IDIOMA_DATATABLE,
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: [
            { targets: 0, orderable: false, checkboxes: { selectRow: true }, responsivePriority: 3 },
            ...colunas.map((c, i) => ({
                targets: i + 1,
                orderable: !!c.ordem,
                responsivePriority: prioridadeColuna(PRIORIDADE, c, i),
                className: DIREITA.has(c.tipo) && c.coluna !== "codigo" ? "text-right text-nowrap" : ["data", "situacao"].includes(c.tipo) ? "text-nowrap" : "",
            })),
            { targets: ultima, orderable: false, responsivePriority: 2, className: "text-right text-nowrap" },
        ],
        select: { style: "multi", selector: "td:first-child" },
        createdRow: (tr, dados) => { $(tr).attr("data-codigo", dados[0]).addClass("cursor-pointer"); },
        ajax: (data, callback) => {
            const ordem = data.order && data.order[0] ? data.order[0] : { column: inicial, dir: "desc" };
            const campo = ordenacao[ordem.column] || "data";
            const params = {
                offset: data.start,
                limit: data.length,
                ordem: JSON.stringify([{ campo, ordem: ordem.dir }]),
                colunas: colunas.map((c) => c.coluna).join(","),
            };
            Object.entries(getFiltros()).forEach(([k, v]) => { if (v !== "") params[k] = v; });
            api_get("/projeto_apontamento/", params)
                .then((response) => {
                    const lista = response && Array.isArray(response.data) ? response.data : [];
                    const total = response && response.total ? parseInt(response.total, 10) : 0;
                    linhas.clear();
                    lista.forEach((r) => linhas.set(String(r.id), r));
                    callback({
                        draw: data.draw,
                        recordsTotal: total,
                        recordsFiltered: total,
                        data: lista.map((r) => [r.id, ...colunas.map((c) => desenharCelula(c, r)),
                            `<button type="button" class="btn btn-sm btn-light border btn-abrir-hora" data-codigo="${r.id}">${r.pode_alterar ? '<i class="fas fa-pen mr-1"></i>Alterar' : "Ver"}</button>`]),
                    });
                    if (aoCarregar) aoCarregar(total, response || {});
                })
                .catch(() => {
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    toastr["error"]("Não foi possível carregar as horas. Tente novamente.");
                });
        },
    });
    return { tabela, ordenacao, linhas };
}

export { criarListagem };

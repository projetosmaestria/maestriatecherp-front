import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";
import { escapar, dataBr } from "../../../helpers/acoes_registro.js";

/* Grid de Projetos > Horas > Custo/hora da equipe (colunas em GET /grid_preferencia/colaborador_custo_hora). */

const base = () => window.base_url || "";
const moeda = (v) => Number(v || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const vazio = '<span class="grid-subtitulo">—</span>';
const DESENHOS = {
    colaborador: (r) => `<div class="grid-titulo">${escapar(r.nome_colaborador || r.colaborador_id)}</div>${r.colaborador_ativo === "N" ? '<span class="badge badge-secondary">inativo</span>' : ""}`,
    vigencia: (r) => `<span class="text-nowrap">${dataBr(r.vigencia_inicio)}</span> <span class="grid-subtitulo">${r.vigencia_fim ? `a ${dataBr(r.vigencia_fim)}` : "em diante"}</span>`,
    vigente: (r) => (r.vigente === "S" ? '<span class="badge badge-success">Vigente</span>' : r.futura === "S" ? '<span class="badge badge-info">Futura</span>' : '<span class="badge badge-light border">Encerrada</span>'),
};
const PRIORIDADE = { colaborador: 1, custo_hora: 2, vigencia: 3, vigente: 4 };
const DIREITA = new Set(["moeda", "quantidade", "numero"]);

function desenharCelula(c, r) {
    if (c.coluna === "codigo") return `<span class="grid-numero">${escapar(r.id)}</span>`;
    if (DESENHOS[c.tipo]) return DESENHOS[c.tipo](r);
    const valor = r[c.dado] ?? r[`col_${c.coluna}`];
    if (c.tipo === "moeda") return `<span class="grid-numero font-weight-bold">${moeda(valor)}</span>`;
    if (c.tipo === "data") return valor ? dataBr(String(valor).slice(0, 10)) : vazio;
    if (c.tipo === "texto") return String(valor || "").trim() ? escapar(valor) : vazio;
    return formatarValor(c, valor);
}

export function criarListagem({ getFiltros, aoCarregar, colunas }) {
    $("#grid-lista").html(`<table id="datatable-custo" class="table grid-padrao"><thead><tr><th></th>${colunas.map((c) => `<th${DIREITA.has(c.tipo) && c.coluna !== "codigo" ? ' class="text-right"' : ""}>${escapar(c.rotulo)}</th>`).join("")}<th></th></tr></thead><tbody></tbody></table>`);
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    const inicial = colunas.findIndex((c) => c.coluna === "colaborador") + 1 || 1;
    const tabela = $("#datatable-custo").DataTable({
        responsive: true, autoWidth: false, processing: true, serverSide: true, searching: false, pageLength: 50,
        lengthMenu: [[25, 50, 100, 200], [25, 50, 100, 200]], order: [[inicial, "asc"]], language: IDIOMA_DATATABLE,
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: [
            { targets: 0, orderable: false, checkboxes: { selectRow: true }, responsivePriority: 3 },
            ...colunas.map((c, i) => ({ targets: i + 1, orderable: !!c.ordem, responsivePriority: prioridadeColuna(PRIORIDADE, c, i), className: DIREITA.has(c.tipo) && c.coluna !== "codigo" ? "text-right text-nowrap" : "" })),
            { targets: colunas.length + 1, orderable: false, responsivePriority: 2, className: "text-right text-nowrap" },
        ],
        select: { style: "multi", selector: "td:first-child" },
        createdRow: (tr, dados) => { $(tr).attr("data-codigo", dados[0]); },
        ajax: (data, callback) => {
            const ordem = data.order && data.order[0] ? data.order[0] : { column: inicial, dir: "asc" };
            const params = { offset: data.start, limit: data.length, ordem: JSON.stringify([{ campo: ordenacao[ordem.column] || "nome_colaborador", ordem: ordem.dir }]), colunas: colunas.map((c) => c.coluna).join(",") };
            Object.entries(getFiltros()).forEach(([k, v]) => { if (v !== "") params[k] = v; });
            api_get("/colaborador_custo_hora/", params).then((resp) => {
                const lista = (resp && resp.data) || [];
                const total = Number((resp && resp.total) || 0);
                callback({
                    draw: data.draw, recordsTotal: total, recordsFiltered: total,
                    data: lista.map((r) => [r.id, ...colunas.map((c) => desenharCelula(c, r)), `
                        <a href="${base()}/project/hourly_cost/view/${r.id}" class="btn btn-sm btn-light border">Ver</a>
                        <a ${linkPermitido(`${base()}/project/hourly_cost/edit/${r.id}`, "alterar")} class="btn btn-sm btn-light border ml-1" title="Editar"><i class="fas fa-pen"></i></a>
                        <a ${linkPermitido(`${base()}/project/hourly_cost/create?colaborador=${r.colaborador_id}`, "alterar")} class="btn btn-sm btn-light border ml-1" title="Novo custo (reajuste) para este colaborador"><i class="fas fa-plus"></i></a>`]),
                });
                if (aoCarregar) aoCarregar(total);
            }).catch(() => {
                callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                toastr["error"]("Não foi possível carregar o custo/hora. Tente novamente.");
            });
        },
    });
    return { tabela, ordenacao };
}

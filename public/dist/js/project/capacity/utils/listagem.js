import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";
import { escapar, dataBr } from "../../../helpers/acoes_registro.js";

/* Grid de Projetos > Horas > Capacidade da equipe (colunas em GET /grid_preferencia/colaborador_jornada). */

const base = () => window.base_url || "";
const vazio = '<span class="grid-subtitulo">—</span>';
/** 40 → "40h"; 37.5 → "37h30". */
const horas = (v) => {
    const m = Math.round(Number(v || 0) * 60);
    if (!m) return "—";
    const r = m % 60;
    return `${Math.floor(m / 60)}h${r ? String(r).padStart(2, "0") : ""}`;
};
const DESENHOS = {
    colaborador: (r) => `<div class="grid-titulo">${escapar(r.nome_colaborador || r.colaborador_id)}</div>${r.colaborador_ativo === "N" ? '<span class="badge badge-secondary">inativo</span>' : ""}`,
    jornada: (r) => `<div>${escapar(r.resumo || "")}</div>`,
    ausencias: (r) => {
        const qtd = Number(r.ausencias_futuras || 0);
        const hoje = r.ausente_hoje === "S" ? ' <span class="badge badge-warning">ausente hoje</span>' : "";
        return `${qtd ? `<span class="grid-numero">${qtd}</span> <span class="grid-subtitulo">${qtd === 1 ? "marcada" : "marcadas"}</span>` : vazio}${hoje}`;
    },
};
const PRIORIDADE = { colaborador: 1, jornada: 2, horas_semana: 3, ausencias: 4, empresa: 5 };
const DIREITA = new Set(["moeda", "quantidade", "numero"]);

function desenharCelula(c, r) {
    if (c.coluna === "codigo") return `<span class="grid-numero">${escapar(r.id)}</span>`;
    if (c.coluna === "horas_semana") return `<span class="grid-numero font-weight-bold">${horas(r.horas_semana)}</span>`;
    if (c.coluna === "empresa") return r.nome_empresa ? escapar(r.nome_empresa) : '<span class="grid-subtitulo">Todas as empresas</span>';
    if (DESENHOS[c.tipo]) return DESENHOS[c.tipo](r);
    const valor = r[c.dado] ?? r[`col_${c.coluna}`];
    if (c.tipo === "data") return valor ? dataBr(String(valor).slice(0, 10)) : vazio;
    if (c.tipo === "texto") return String(valor || "").trim() ? escapar(valor) : vazio;
    return formatarValor(c, valor);
}

export function criarListagem({ getFiltros, aoCarregar, colunas }) {
    $("#grid-lista").html(`<table id="datatable-capacidade" class="table grid-padrao"><thead><tr><th></th>${colunas.map((c) => `<th${DIREITA.has(c.tipo) && c.coluna !== "codigo" ? ' class="text-right"' : ""}>${escapar(c.rotulo)}</th>`).join("")}<th></th></tr></thead><tbody></tbody></table>`);
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    const inicial = colunas.findIndex((c) => c.coluna === "colaborador") + 1 || 1;
    const tabela = $("#datatable-capacidade").DataTable({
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
            api_get("/colaborador_jornada/", params).then((resp) => {
                const lista = (resp && resp.data) || [];
                const total = Number((resp && resp.total) || 0);
                callback({
                    draw: data.draw, recordsTotal: total, recordsFiltered: total,
                    data: lista.map((r) => [r.id, ...colunas.map((c) => desenharCelula(c, r)), `
                        <a href="${base()}/project/capacity/view/${r.id}" class="btn btn-sm btn-light border">Ver</a>
                        <a ${linkPermitido(`${base()}/project/capacity/edit/${r.id}`, "alterar")} class="btn btn-sm btn-light border ml-1" title="Editar"><i class="fas fa-pen"></i></a>
                        <a ${linkPermitido(`${base()}/project/capacity/edit/${r.id}#ausencias`, "alterar")} class="btn btn-sm btn-light border ml-1 text-nowrap" title="Cadastrar uma ausência (folga, atestado, treinamento)"><i class="fas fa-plus"></i> ausência</a>`]),
                });
                if (aoCarregar) aoCarregar(total, resp && resp.jornada_padrao);
            }).catch(() => {
                callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                toastr["error"]("Não foi possível carregar a capacidade da equipe. Tente novamente.");
            });
        },
    });
    return { tabela, ordenacao };
}

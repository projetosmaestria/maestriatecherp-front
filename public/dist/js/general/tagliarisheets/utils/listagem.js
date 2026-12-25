import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";
import { escapar, base } from "../../../helpers/acoes_registro.js";
import { linkPermitido } from "../../../helpers/permissao.js";

/*
 * Grid de Tagliari > Planilhas de emplacamento, com as colunas escolhidas pelo usuário
 * (GET /grid_preferencia/planilhas_emplacamento). Por padrão, do mês mais novo para o mais antigo.
 */

export const ROTA = "general/TagliariSheets";
export const mesBr = (m) => (m ? `${String(m).slice(5, 7)}/${String(m).slice(0, 4)}` : "");
const CORES = { 0: "secondary", 1: "success", 2: "danger" };
export const seloSituacao = (r) => `<span class="badge badge-${CORES[r.situacao] || "secondary"}">${escapar(r.situacao_nome)}</span>`;
const vazio = '<span class="grid-subtitulo">—</span>';
const comDetalhe = (titulo, detalhe, classe = "") => `<div class="grid-titulo">${escapar(titulo || "—")}</div>${detalhe ? `<div class="grid-subtitulo ${classe}">${escapar(detalhe)}</div>` : ""}`;

const DESENHOS = {
    mes: (r) => `<span class="grid-numero">${escapar(mesBr(r.mes)) || vazio}</span>`,
    veiculo: (r) => comDetalhe(r.produto || r.chassi, r.marca_modelo),
    dono: (r) => comDetalhe(r.proprietario, r.documento, "grid-numero"),
    local: (r) => escapar([r.cidade, r.estado].filter(Boolean).join("/")) || vazio,
    situacao: (r) => `${seloSituacao(r)}${r.motivo ? `<div class="grid-subtitulo">${escapar(r.motivo)}</div>` : ""}`,
};
const PRIORIDADE = { veiculo: 1, situacao: 4, proprietario: 5, mes: 6, placa: 7 };
const desenharCelula = (c, r) => (DESENHOS[c.tipo] ? DESENHOS[c.tipo](r) : formatarValor(c, r[c.dado]));

function colunaAcoes(r) {
    const id = encodeURIComponent(r.chassi);
    return `<div class="btn-group"><a href="${base()}/${ROTA}/view/${id}" class="btn btn-sm btn-light border">Ver</a>
        <a ${linkPermitido(`${base()}/${ROTA}/edit/${id}`, "alterar")} class="btn btn-sm btn-light border" title="Editar"><i class="fas fa-pen"></i><span class="sr-only">Editar</span></a></div>`;
}

/** Cria a grid. Devolve { tabela, ordenacao }. aoCarregar(resposta) recebe { total, situacoes }. */
export function criarListagem({ getFiltros, aoCarregar, colunas }) {
    const direita = (c) => c.tipo === "numero";
    $("#grid-lista").html(`
        <table id="datatable-emplacamentos" class="table grid-padrao">
            <thead><tr><th></th>${colunas.map((c) => `<th${direita(c) ? ' class="text-right"' : ""}>${escapar(c.rotulo)}</th>`).join("")}<th></th></tr></thead>
            <tbody></tbody>
        </table>`);
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    const colunaMes = colunas.findIndex((c) => c.coluna === "mes") + 1;
    const tabela = $("#datatable-emplacamentos").DataTable({
        responsive: true, autoWidth: false, processing: true, serverSide: true, searching: false, pageLength: 25,
        lengthMenu: [[10, 25, 50, 100], [10, 25, 50, 100]], order: colunaMes ? [[colunaMes, "desc"]] : [], language: IDIOMA_DATATABLE,
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: [
            { targets: 0, orderable: false, checkboxes: { selectRow: true }, responsivePriority: 3 },
            ...colunas.map((c, i) => ({ targets: i + 1, orderable: !!c.ordem, responsivePriority: prioridadeColuna(PRIORIDADE, c, i), className: direita(c) ? "text-right text-nowrap" : "" })),
            { targets: colunas.length + 1, orderable: false, responsivePriority: 2, className: "text-right text-nowrap" },
        ],
        select: { style: "multi", selector: "td:first-child" },
        ajax: async (data, callback) => {
            const ordem = data.order && data.order[0];
            const params = new URLSearchParams({
                ...getFiltros(), offset: data.start, limit: data.length, colunas: colunas.map((c) => c.coluna).join(","),
                ordem: JSON.stringify([{ campo: (ordem && ordenacao[ordem.column]) || "mes", ordem: ordem ? ordem.dir : "desc" }]),
            });
            const r = await api_requisicao("GET", `/tagliari_planilha/?${params}`);
            const itens = r.ok && r.dados && Array.isArray(r.dados.data) ? r.dados.data : [];
            const total = r.ok ? Number(r.dados.total) || 0 : 0;
            if (r.ok) aoCarregar(r.dados);
            else toastr["error"](r.status === 422 && r.mensagem ? r.mensagem : "Não foi possível carregar os emplacamentos. Tente novamente.");
            callback({ draw: data.draw, recordsTotal: total, recordsFiltered: total, data: itens.map((x) => [x.chassi, ...colunas.map((c) => desenharCelula(c, x)), colunaAcoes(x)]) });
        },
    });
    // O clique na linha abre o registro; a primeira coluna só marca
    $("#datatable-emplacamentos tbody").on("click", "td:not(:first-child)", function (e) {
        if ($(e.target).closest("a, button").length || $(this).hasClass("dtr-control")) return;
        const linha = tabela.row($(this).closest("tr")).data();
        if (linha) location.href = `${base()}/${ROTA}/view/${encodeURIComponent(linha[0])}`;
    });
    return { tabela, ordenacao };
}

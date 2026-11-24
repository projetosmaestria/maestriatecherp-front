import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";
import { escapar, dataBr } from "../../../helpers/acoes_registro.js";
import { consultarApi } from "../../../helpers/api/consulta.js";

/*
 * Grid do Relatório MDF-e (GET /relatorio_mdfe), com as colunas escolhidas pelo usuário
 * (GET /grid_preferencia/relatorio_mdfe). A 1ª coluna (escondida) é o código do MDF-e, que abre a prévia. Com
 * agrupamento, a grid vem na ordem do grupo e cada grupo ganha uma linha de cabeçalho (o GroupHeader do desktop).
 */

export const registros = new Map();
export const seloSituacao = (m) => `<span class="selo-mdfe ${escapar(m.situacao)}">${escapar(m.situacao_nome)}</span>`;
export const n2 = (v) => Number(v || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const peso = (v) => Number(v || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 4 });
export const placaUf = (placa, uf) => [placa, uf].filter(Boolean).join(" ");
export const dataHora = (d, h) => (d ? `${dataBr(d)}${h ? ` ${h}` : ""}` : "");

const DESENHOS = {
    mdfe: (c, r) => `<div class="grid-titulo text-nowrap">${escapar(r.numero)}</div><div class="grid-subtitulo">${escapar(r.empresa_nome)}</div>`,
    data_hora: (c, r) => `<span class="text-nowrap">${escapar(dataHora(r.emissao, r.hora_emissao))}</span>`,
    situacao: (c, r) => seloSituacao(r),
    encerramento: (c, r) => (r.encerramento ? `<span class="text-nowrap">${escapar(dataHora(r.encerramento, r.hora_encerramento))}</span>` : ""),
    trajeto: (c, r) => `${escapar(r.uf_carregamento)} → ${escapar(r.uf_descarregamento)}`,
    ceps: (c, r) => [r.cep_carregamento, r.cep_descarregamento].filter(Boolean).map(escapar).join(" → "),
    veiculo: (c, r) => `<span class="text-nowrap">${escapar(placaUf(r.placa, r.veiculo_uf))}</span>${r.reboque_placa ? `<div class="grid-subtitulo">Reboque ${escapar(r.reboque_placa)}</div>` : ""}`,
    condutor: (c, r) => `${escapar(r.condutor)}${r.condutores_qtd > 1 ? `<div class="grid-subtitulo">e mais ${r.condutores_qtd - 1}</div>` : ""}`,
    moeda: (c, r) => `<span class="grid-numero">${n2(r[c.dado])}</span>`,
    peso: (c, r) => `<span class="grid-numero">${peso(r[c.dado])}</span>`,
    dias: (c, r) => (r.dias === null || r.dias === undefined ? "" : `<span class="grid-numero">${r.dias}</span>`),
    data: (c, r) => (r[c.dado] ? dataBr(r[c.dado]) : ""),
};
const PRIORIDADE = { numero: 1, situacao: 2, emissao: 3, valor_carga: 4, condutor: 5, veiculo: 6 };
const DIREITA = new Set(["moeda", "peso", "dias"]);

export function criarListagem({ getFiltros, aoCarregar, colunas }) {
    $("#grid-lista").html(`
        <table id="datatable-mdfe" class="table grid-padrao">
            <thead><tr><th>Código</th>${colunas.map((c) => `<th${DIREITA.has(c.tipo) ? ' class="text-right"' : ""}>${escapar(c.rotulo)}</th>`).join("")}</tr></thead>
            <tbody></tbody>
        </table>`);
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    let ultimoPedido = 0;
    const tabela = $("#datatable-mdfe").DataTable({
        responsive: true, autoWidth: false, processing: true, serverSide: true, searching: false, pageLength: 50,
        lengthMenu: [[25, 50, 100, 300], [25, 50, 100, 300]], order: [], language: IDIOMA_DATATABLE,
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: [
            { targets: 0, visible: false, orderable: false },
            ...colunas.map((c, i) => ({
                targets: i + 1, orderable: !!c.ordem, responsivePriority: prioridadeColuna(PRIORIDADE, c, i),
                className: DIREITA.has(c.tipo) ? "text-right text-nowrap" : "",
            })),
        ],
        createdRow: (linha, dados) => { const r = registros.get(String(dados[0])); if (r) linha.classList.add(`situacao-${r.situacao}`); },
        // Cabeçalho de cada grupo (só quando a ordem é a do agrupamento)
        drawCallback() {
            const api = this.api();
            if (api.order().length) return;
            let anterior = null;
            const visiveis = api.columns(":visible").count();
            api.rows({ page: "current" }).every(function () {
                const r = registros.get(String(this.data()[0]));
                if (!r || r.grupo_rotulo === undefined || r.grupo === anterior) return;
                anterior = r.grupo;
                $(this.node()).before(`<tr class="linha-grupo"><td colspan="${visiveis}">${escapar(r.grupo_rotulo)}</td></tr>`);
            });
        },
        ajax: (data, callback) => {
            const ordem = data.order && data.order[0];
            const params = { ...getFiltros(), offset: data.start, limit: data.length };
            if (ordem && ordenacao[ordem.column]) params.ordem = JSON.stringify([{ campo: ordenacao[ordem.column], ordem: ordem.dir }]);
            const pedido = ++ultimoPedido;
            consultarApi("/relatorio_mdfe", params).then((r) => {
                if (pedido !== ultimoPedido) return;
                if (!r.ok) {
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    toastr["error"](r.mensagem || "Não foi possível carregar os MDF-e.");
                    aoCarregar(null);
                    return;
                }
                const itens = r.dados.data || [];
                itens.forEach((x) => registros.set(String(x.id), x));
                callback({
                    draw: data.draw, recordsTotal: r.dados.total, recordsFiltered: r.dados.total,
                    data: itens.map((x) => [x.id, ...colunas.map((c) => (DESENHOS[c.tipo] ? DESENHOS[c.tipo](c, x) : formatarValor(c, x[c.dado])))]),
                });
                aoCarregar(r.dados);
            });
        },
    });
    return { tabela, ordenacao };
}

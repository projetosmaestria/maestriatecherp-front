import { botaoMaisAcoes, itensMenu, escapar, dataBr } from "../../../helpers/acoes_registro.js";
import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";
import { seloCor } from "../../leads/utils/comum.js";

/*
 * Grid do Histórico de leads (443): colunas escolhidas pelo usuário (GET /grid_preferencia/crm_leads_historico),
 * caixa de seleção na 1ª coluna e, na última, "Abrir lead" (191.01) com o menu Mais ações.
 */

export const rotaLead = (codigo) => `${window.base_url || ""}/crm/leads/view/${encodeURIComponent(codigo)}`;
const vazio = '<span class="grid-subtitulo">—</span>';

/** Mensagem em uma linha (a inteira fica na prévia e na planilha). */
export const resumoMensagem = (t, limite = 140) => {
    const s = String(t ?? "").replace(/\s+/g, " ").trim();
    return s.length > limite ? `${s.slice(0, limite)}…` : s;
};

/** Situação ou tipo escolhido com a nota; NOTA e HISTORICO (gravados sem escolha) ficam vazios: a coluna Origem já diz. */
export const textoStatus = (s) => (["NOTA", "HISTORICO"].includes(String(s || "").trim().toUpperCase()) ? "" : String(s || "").trim());

export const seloOrigem = (r) => (r.automatico === "S"
    ? '<span class="badge badge-light border" title="Registrado automaticamente pelo sistema"><i class="fas fa-robot mr-1"></i>Automático</span>'
    : '<span class="badge badge-info" title="Nota incluída por um usuário"><i class="fas fa-sticky-note mr-1"></i>Nota</span>');

export const dataHora = (r) => (r.data ? `${dataBr(r.data)}${r.hora ? ` ${escapar(r.hora)}` : ""}` : "");

/** Itens do menu Mais ações (linha da grid e rodapé da prévia). */
export function itensMais(r) {
    return itensMenu([
        ["Lead", [
            ["abrir_lead", "fa-external-link-alt", "Abrir lead (detalhes)", { permissao: "lead" }],
            ["so_lead", "fa-filter", "Ver só o histórico deste lead"],
        ]],
        ["Registro", [["copiar", "fa-copy", "Copiar a mensagem"]]],
    ], { atributo: "acao-historico", codigo: r.codigo });
}

function colunaAcoes(r) {
    return `
        <div class="btn-group">
            <a ${linkPermitido(rotaLead(r.lead_id), "lead")} class="btn btn-sm btn-light border" title="Abrir o lead">Abrir lead</a>
            ${botaoMaisAcoes(itensMais(r))}
        </div>`;
}

// Desenho das colunas próprias da tela (pelo tipo do catálogo); as demais usam formatarValor()
const DESENHOS = {
    codigo: (r) => `<span class="grid-numero">${escapar(r.codigo)}</span>`,
    data_hora: (r) => (r.data ? `<span class="grid-numero">${dataBr(r.data)}</span>${r.hora ? `<div class="grid-subtitulo">${escapar(r.hora)}</div>` : ""}` : vazio),
    tipo_registro: (r) => seloOrigem(r),
    status_registro: (r) => (textoStatus(r.status) ? escapar(textoStatus(r.status)) : vazio),
    lead: (r) => `<div class="grid-titulo">${escapar(r.lead_nome || `Lead ${r.lead_id}`)}</div><div class="grid-subtitulo">Lead nº ${escapar(r.lead_id)}</div>`,
    fase: (r) => `${seloCor(r.fase, r.fase_cor)}${r.estrategia ? `<div class="grid-subtitulo">${escapar(r.estrategia)}</div>` : ""}`,
    mensagem: (r) => (r.mensagem ? `<span class="historico-mensagem" title="${escapar(resumoMensagem(r.mensagem, 600))}">${escapar(resumoMensagem(r.mensagem))}</span>` : vazio),
};
// Colunas principais ficam por último no "+" do responsivo
const PRIORIDADE = { lead: 1, data_hora: 4, mensagem: 5, status: 6 };

function desenharCelula(c, r) {
    const d = DESENHOS[c.tipo];
    if (d) return d(r);
    const valor = r[`col_${c.coluna}`] !== undefined ? r[`col_${c.coluna}`] : r[c.dado];
    return formatarValor(c, valor);
}

function htmlTabela(colunas) {
    return `
        <table id="datatable-historico-lista" class="table grid-padrao">
            <thead>
                <tr>
                    <th></th>
                    ${colunas.map((c) => `<th>${escapar(c.rotulo)}</th>`).join("")}
                    <th></th>
                </tr>
            </thead>
            <tbody></tbody>
        </table>`;
}

/**
 * Cria a grid com as colunas escolhidas. aoCarregar(total, linhas): resumo dos filtros e cache das linhas da página
 * (a prévia usa o que já veio). Devolve { tabela, ordenacao }.
 */
export function criarListagem({ getFiltros, aoCarregar, colunas }) {
    $("#datatable-list-historico").html(htmlTabela(colunas));
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    const ultima = colunas.length + 1;
    // Mais recentes primeiro (data e hora do registro)
    const inicial = colunas.findIndex((c) => c.coluna === "data_hora");

    const tabela = $("#datatable-historico-lista").DataTable({
        responsive: true,
        autoWidth: false,
        processing: true,
        serverSide: true,
        searching: false,
        pageLength: 25,
        lengthMenu: [[10, 25, 50, 100], [10, 25, 50, 100]],
        order: inicial >= 0 ? [[inicial + 1, "desc"]] : [],
        language: IDIOMA_DATATABLE,
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: [
            { targets: 0, orderable: false, checkboxes: { selectRow: true }, responsivePriority: 3 },
            ...colunas.map((c, i) => ({
                targets: i + 1,
                orderable: !!c.ordem,
                responsivePriority: prioridadeColuna(PRIORIDADE, c, i),
                className: ["codigo", "data_hora", "data", "tipo_registro", "sn"].includes(c.tipo) ? "text-nowrap"
                    : ["lead", "mensagem"].includes(c.tipo) ? "grid-quebra" : "",
            })),
            { targets: ultima, orderable: false, responsivePriority: 2, className: "text-right text-nowrap" },
        ],
        select: { style: "multi", selector: "td:first-child" },
        ajax: (data, callback) => {
            const ordem = data.order && data.order[0] ? data.order[0] : null;
            const params = {
                offset: data.start,
                limit: data.length,
                colunas: colunas.map((c) => c.coluna).join(","),
                ...getFiltros(),
            };
            if (ordem && ordenacao[ordem.column]) params.ordem = JSON.stringify([{ campo: ordenacao[ordem.column], ordem: ordem.dir }]);

            api_get("/crm_lead_historico/", params)
                .then((response) => {
                    const lista = response && Array.isArray(response.data) ? response.data : [];
                    const total = response && response.total ? parseInt(response.total, 10) : 0;
                    callback({
                        draw: data.draw,
                        recordsTotal: total,
                        recordsFiltered: total,
                        data: lista.map((r) => [r.codigo, ...colunas.map((c) => desenharCelula(c, r)), colunaAcoes(r)]),
                    });
                    if (aoCarregar) aoCarregar(total, lista);
                })
                .catch(() => {
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    toastr["error"]("Não foi possível carregar o histórico de leads. Tente novamente.");
                });
        },
    });
    return { tabela, ordenacao };
}

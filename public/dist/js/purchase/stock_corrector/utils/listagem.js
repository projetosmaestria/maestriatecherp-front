import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";
import { botaoMaisAcoes } from "../../../helpers/acoes_registro.js";
import { menuAcoes } from "./acoes.js";

/*
 * Grid de Compras > Estoque > Corretor de estoque, com as colunas escolhidas pelo usuário
 * (GET /grid_preferencia/corretor_estoque). Os registros da página ficam em `registros` (nº -> linha da API), usados
 * pelo menu "Mais ações".
 */

export const registros = new Map();
export const escapar = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export const qtd = (v) => (Number(v) || 0).toLocaleString("pt-BR", { maximumFractionDigits: 4 });
export const dataBr = (d) => (d && String(d).slice(0, 4) > "1900" ? String(d).slice(0, 10).split("-").reverse().join("/") : "");

export const TIPOS = { E: "Considerar o estoque atual", M: "Considerar a movimentação", B: "Balanço", Z: "Sem diferenças" };
const CORES_TIPO = { E: "info", M: "primary", B: "warning", Z: "light border" };
const SITUACOES = { A: ["Em processamento", "warning"], E: ["Encerrado", "success"], R: ["Não concluído", "danger"] };

export const seloTipo = (t) => `<span class="badge badge-${CORES_TIPO[t] || "light border"}">${escapar(TIPOS[t] || t)}</span>`;
export function seloSituacao(s) {
    const [texto, cor] = SITUACOES[s] || [s, "light border"];
    return `<span class="badge badge-${cor}">${escapar(texto)}</span>`;
}

/*
 * Sentido da diferença para o usuário. O Maestria ERP grava, como o desktop, o sentido do movimento que faltava (E = o estoque
 * do setor era maior que a movimentação). No tipo "Considerar a movimentação" quem muda é o saldo do setor, no
 * sentido oposto: aí a tela mostra "Saldo −/+" para não parecer uma entrada quando o estoque diminui.
 */
export function sentidoDiferenca(l, tipo) {
    if (tipo === "M") {
        const sobe = l.ent_sai === "S";
        return { texto: `Saldo ${sobe ? "+" : "−"}${qtd(l.diferenca)}`, sinal: sobe ? "+" : "−", classe: sobe ? "text-success" : "text-danger" };
    }
    const sai = l.ent_sai === "S";
    return { texto: `${sai ? "Saída" : "Entrada"} ${qtd(l.diferenca)}`, sinal: sai ? "−" : "+", classe: sai ? "text-danger" : "text-success" };
}

/** Quantidade com o sinal e a cor do sentido. */
export function diferencaHtml(r, tipo) {
    const s = sentidoDiferenca(r, tipo);
    return `<span class="grid-numero ${s.classe}">${s.sinal} ${qtd(r.diferenca)}</span>`;
}

function colunaAcoes(r) {
    return `
        <div class="btn-group">
            <button type="button" class="btn btn-sm btn-light border btn-ver-corretor" data-codigo="${escapar(r.codigo)}">Ver</button>
            ${botaoMaisAcoes(menuAcoes(r))}
        </div>`;
}

// Desenho das colunas próprias da tela (pelo tipo do catálogo); as demais usam formatarValor()
const DESENHOS = {
    data_hora: (r) => `<div class="grid-numero">${dataBr(r.data)}</div><div class="grid-subtitulo">${escapar(r.hora || "")}</div>`,
    tipo_corretor: (r) => seloTipo(r.tipo),
    situacao_corretor: (r) => seloSituacao(r.situacao),
    filtros_corretor: (r) => `<div class="text-truncate" style="max-width:22rem" title="${escapar(r.filtros_texto || "")}">${escapar(r.filtros_texto || "Todos os produtos do setor")}</div>${r.observacao ? `<div class="grid-subtitulo text-truncate" style="max-width:22rem" title="${escapar(r.observacao)}">${escapar(r.observacao)}</div>` : ""}`,
};
const PRIORIDADE = { codigo: 1, tipo: 2, setor: 3, produtos: 4, data: 5, situacao: 6 };
const DIREITA = new Set(["moeda", "quantidade", "numero"]);

function desenharCelula(c, r) {
    if (DESENHOS[c.tipo]) return DESENHOS[c.tipo](r);
    return formatarValor(c, r[c.dado]);
}

function htmlTabela(colunas) {
    return `
        <table id="datatable-corretor-lista" class="table grid-padrao">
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

/**
 * Cria a grid com as colunas escolhidas. Devolve { tabela, ordenacao } — ordenacao: índice da coluna -> campo da API.
 * Ordem inicial: o nº da correção, da mais recente para a mais antiga (como a consulta do desktop).
 */
export function criarListagem({ getFiltros, aoCarregar, colunas }) {
    $("#grid-lista").html(htmlTabela(colunas));
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    const ultima = colunas.length + 1;
    const inicial = colunas.findIndex((c) => c.coluna === "codigo") + 1 || 1;

    const tabela = $("#datatable-corretor-lista").DataTable({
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
                className: DIREITA.has(c.tipo) && c.coluna !== "codigo" ? "text-right text-nowrap" : c.tipo === "data_hora" ? "text-nowrap" : "",
            })),
            { targets: ultima, orderable: false, responsivePriority: 2, className: "text-right text-nowrap" },
        ],
        select: { style: "multi", selector: "td:first-child" },
        ajax: (data, callback) => {
            const ordem = data.order && data.order[0] ? data.order[0] : { column: inicial, dir: "desc" };
            const params = {
                offset: data.start,
                limit: data.length,
                ordem: JSON.stringify([{ campo: ordenacao[ordem.column] || "codigo", ordem: ordem.dir }]),
                colunas: colunas.map((c) => c.coluna).join(","),
            };
            Object.entries(getFiltros()).forEach(([k, v]) => { if (v !== "" && v !== undefined) params[k] = v; });

            api_get("/corretor_estoque/", params)
                .then((response) => {
                    if (typeof response === "string") throw new Error(response);
                    const lista = response && Array.isArray(response.data) ? response.data : [];
                    const total = response && response.total ? parseInt(response.total, 10) : 0;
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
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    const status = erro && erro.message ? (erro.message.match(/HTTP error: (\d+)/) || [])[1] : "";
                    toastr["error"](status === "403"
                        ? "Você não tem permissão para consultar o corretor de estoque (379.01)."
                        : status === "422" ? "O filtro avançado tem uma condição inválida. Revise o filtro." : "Não foi possível carregar as correções de estoque. Tente novamente.");
                });
        },
    });
    if (aoCarregar) tabela.on("draw", () => aoCarregar(tabela.page.info().recordsDisplay));
    return { tabela, ordenacao };
}

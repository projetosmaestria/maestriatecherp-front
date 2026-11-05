import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";
import { botaoMaisAcoes } from "../../../helpers/acoes_registro.js";
import { itensMenu } from "./acoes.js";

/* Grid da listagem de Compras > Cotações (API /cotacoes_compra), com as colunas escolhidas pelo usuário. */

export const SITUACOES = {
    EA: ["Em aberto", "warning"],
    AP: ["Aprovada", "success"],
    RE: ["Cancelada", "secondary"],
};

export function escapar(texto) {
    return String(texto ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

const moeda = (v) => (parseFloat(v) || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const dataBr = (d) => (/^\d{4}-\d{2}-\d{2}/.test(String(d || "")) && String(d) > "1900" ? String(d).slice(0, 10).split("-").reverse().join("/") : "");
const base = () => window.base_url || "";

/** Selo da situação; em aberto com orçamento gerado (o desktop reabre sem desfazer) ganha a indicação. */
export function seloSituacao(o) {
    const [nome, cor] = SITUACOES[o.situacao] || [o.situacao_nome || o.situacao, "secondary"];
    let html = `<span class="badge badge-${cor}">${escapar(nome)}</span>`;
    if (o.situacao === "EA" && o.orcamentos > 0) html += '<div class="grid-subtitulo mt-1">com orçamento gerado</div>';
    else if (o.situacao === "EA" && o.fornecedores && !o.pendentes) html += '<div class="grid-subtitulo mt-1 text-success">todas respondidas</div>';
    return html;
}

function colunaNumero(o) {
    return `<div class="grid-titulo grid-numero">${escapar(o.codigo)}</div><div class="grid-subtitulo text-nowrap">${dataBr(o.data_cadastro)}</div>`;
}

function colunaPrazo(o) {
    if (!o.prazo_resposta) return '<span class="grid-subtitulo">—</span>';
    const [d, h] = String(o.prazo_resposta).split(" ");
    const aviso = o.prazo_vencido ? '<div class="grid-subtitulo text-danger"><i class="fas fa-exclamation-circle mr-1"></i>vencido</div>' : `<div class="grid-subtitulo">${escapar(h || "")}</div>`;
    return `<span class="text-nowrap">${dataBr(d)}</span>${aviso}`;
}

function colunaRespostas(o) {
    if (!o.fornecedores) return '<span class="grid-subtitulo">sem fornecedores</span>';
    const cor = o.pendentes ? "" : " text-success";
    const nomes = o.fornecedores_nomes ? `<div class="grid-subtitulo grid-quebra">${escapar(o.fornecedores_nomes)}</div>` : "";
    return `<div class="grid-titulo${cor}" style="font-size:inherit">${o.respondidos} de ${o.fornecedores}</div>${nomes}`;
}

function colunaOrcamentos(o) {
    const lista = Array.isArray(o.orcamentos_lista) ? o.orcamentos_lista : [];
    if (!lista.length) return '<span class="grid-subtitulo">—</span>';
    return lista.map((n) => `<a href="${base()}/purchase/purchase_quotes/view/${n}" class="grid-numero" title="Abrir o orçamento ${n}">${n}</a>`).join(", ");
}

function colunaAcoes(o) {
    const editar = o.situacao === "EA"
        ? `<a ${linkPermitido(`${base()}/purchase/quotations/edit/${o.codigo}`, "alterar")} class="btn btn-sm btn-light border" title="Editar"><i class="fas fa-pen"></i></a>`
        : "";
    return `
        <div class="btn-group">
            <a href="${base()}/purchase/quotations/view/${o.codigo}" class="btn btn-sm btn-light border">Ver</a>
            ${editar}
            ${botaoMaisAcoes(itensMenu(o))}
        </div>`;
}

// Desenho das colunas próprias da tela (pelo tipo do catálogo); as demais usam formatarValor()
const DESENHOS = {
    numero_cotacao: colunaNumero,
    prazo: colunaPrazo,
    respostas: colunaRespostas,
    orcamentos: colunaOrcamentos,
    situacao: seloSituacao,
};
const PRIORIDADE = { numero: 1, respostas: 4, situacao: 5, prazo_resposta: 6, melhor_total: 7, comprador: 8, itens: 9 };
const DIREITA = new Set(["moeda", "quantidade"]);

function desenharCelula(c, o) {
    if (DESENHOS[c.tipo]) return DESENHOS[c.tipo](o);
    if (c.coluna === "comprador") return `<span class="text-nowrap">${escapar(o.comprador_nome || "")}</span>`;
    if (c.coluna === "empresa") return escapar(o.empresa || (o.filial ? `Empresa ${o.filial}` : "Sem empresa"));
    if (c.coluna === "melhor_total") return o.melhor_total ? `<span class="grid-numero">${moeda(o.melhor_total)}</span>` : '<span class="grid-subtitulo">—</span>';
    return formatarValor(c, o[c.dado]);
}

function htmlTabela(colunas) {
    return `
        <table id="datatable-cotacoes-lista" class="table grid-padrao">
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
 * Cria a grid com as colunas escolhidas (GET /grid_preferencia/cotacoes_compra, na ordem).
 * Devolve { tabela, ordenacao } — ordenacao: índice da coluna -> campo de ordenação da API.
 */
export function criarListagem({ getFiltros, aoCarregar, colunas }) {
    $("#datatable-list-cotacoes").html(htmlTabela(colunas));
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    const ultima = colunas.length + 1;

    const tabela = $("#datatable-cotacoes-lista").DataTable({
        responsive: true,
        autoWidth: false,
        processing: true,
        serverSide: true,
        searching: false,
        pageLength: 25,
        lengthMenu: [[10, 25, 50, 100], [10, 25, 50, 100]],
        order: [[1, "desc"]],
        language: IDIOMA_DATATABLE,
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: [
            { targets: 0, orderable: false, checkboxes: { selectRow: true }, responsivePriority: 3 },
            ...colunas.map((c, i) => ({
                targets: i + 1,
                orderable: !!c.ordem,
                responsivePriority: prioridadeColuna(PRIORIDADE, c, i),
                className: DIREITA.has(c.tipo) ? "text-right text-nowrap" : ["texto", "situacao", "respostas"].includes(c.tipo) ? "grid-quebra" : "",
            })),
            { targets: ultima, orderable: false, responsivePriority: 2, className: "text-right text-nowrap" },
        ],
        select: { style: "multi", selector: "td:first-child" },
        createdRow: (linha, dados) => $(linha).attr("data-codigo", dados.codigo),
        ajax: (data, callback) => {
            const ordem = data.order && data.order[0] ? data.order[0] : { column: 1, dir: "desc" };
            const filtros = getFiltros();
            const params = {
                offset: data.start,
                limit: data.length,
                ordem: JSON.stringify([{ campo: ordenacao[ordem.column] || "codigo", ordem: ordem.dir }]),
                situacao: filtros.situacao || "todas",
                colunas: colunas.map((c) => c.coluna).join(","),
            };
            ["etapa", "texto", "filial", "data_inicio", "data_fim", "avancado"].forEach((k) => { if (filtros[k]) params[k] = filtros[k]; });

            api_get("/cotacoes_compra/", params)
                .then((response) => {
                    const lista = response && Array.isArray(response.data) ? response.data : [];
                    const total = response && response.total ? parseInt(response.total, 10) : 0;
                    callback({
                        draw: data.draw,
                        recordsTotal: total,
                        recordsFiltered: total,
                        data: lista.map((o) => {
                            const linha = { codigo: o.codigo, 0: o.codigo };
                            colunas.forEach((c, i) => { linha[i + 1] = desenharCelula(c, o); });
                            linha[ultima] = colunaAcoes(o);
                            return linha;
                        }),
                    });
                })
                .catch(() => {
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    toastr["error"]("Não foi possível carregar as cotações de compra. Tente novamente.");
                });
        },
    });
    if (aoCarregar) tabela.on("draw", () => aoCarregar(tabela.page.info().recordsDisplay));
    return { tabela, ordenacao };
}

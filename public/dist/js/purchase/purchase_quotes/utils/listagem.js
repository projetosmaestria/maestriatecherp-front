import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";
import { botaoMaisAcoes } from "../../../helpers/acoes_registro.js";
import { itensMenu, urlRegistro } from "./acoes.js";

/*
 * Grid da listagem de Compras > Orçamentos de compra e de Compras > Pedidos de compra (API /orcamentos_compra com
 * tipo=orcamento|pedido), com as colunas escolhidas pelo usuário.
 */

const SITUACOES = {
    EA: ["Em aberto", "warning"],
    AI: ["Aprovado", "success"],
    AP: ["Aprovado parcial", "success"],
    FP: ["Faturado parcial", "info"],
    FI: ["Finalizado", "primary"],
    BM: ["Baixado", "secondary"],
    RE: ["Reprovado", "danger"],
    CA: ["Cancelado", "secondary"],
};

function escapar(texto) {
    return String(texto ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

const textoValido = (t) => (/[\p{L}\p{N}]/u.test(String(t ?? "")) ? String(t).trim() : "");
const moeda = (v) => (parseFloat(v) || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const dataBr = (d) => (/^\d{4}-\d{2}-\d{2}/.test(String(d || "")) && String(d) > "1900" ? String(d).slice(0, 10).split("-").reverse().join("/") : "");

// Cor do status do desktop (inteiro BGR) -> #rrggbb
function corStatus(bgr) {
    const n = parseInt(bgr, 10);
    if (!n && n !== 0) return "";
    const hex = (v) => v.toString(16).padStart(2, "0");
    return `#${hex(n & 0xff)}${hex((n >> 8) & 0xff)}${hex((n >> 16) & 0xff)}`;
}

function seloSituacao(o) {
    const [nome, cor] = SITUACOES[o.situacao] || [o.situacao_nome || o.situacao, "secondary"];
    let html = `<span class="badge badge-${cor}">${escapar(nome)}</span>`;
    if (o.status_nome) {
        const cor = corStatus(o.status_cor);
        html += `<div class="grid-subtitulo mt-1">${cor ? `<i class="fas fa-circle mr-1" style="color:${cor}" aria-hidden="true"></i>` : ""}${escapar(o.status_nome)}</div>`;
    }
    return html;
}

function colunaFornecedor(o) {
    const nome = textoValido(o.fornecedor_nome) || `Fornecedor ${o.fornecedor_codigo}`;
    const razao = textoValido(o.fornecedor_razao_social);
    const local = [o.fornecedor_cidade, o.fornecedor_uf].filter(Boolean).join("/");
    const sub = [razao && razao.toLowerCase() !== nome.toLowerCase() ? razao : "", local].filter(Boolean).join(" · ");
    return `<div class="grid-titulo">${escapar(nome)}</div>${sub ? `<div class="grid-subtitulo">${escapar(sub)}</div>` : ""}`;
}

function colunaNumero(o) {
    // Pedido: a data do pedido; orçamento: a do cadastro (com os dias em aberto)
    if (o.tipo === "pedido") {
        const destaque = o.destacar === "S" ? ' <i class="fas fa-star text-warning" title="Destacado"></i>' : "";
        return `<div class="grid-titulo grid-numero">${escapar(o.codigo)}${destaque}</div><div class="grid-subtitulo text-nowrap">${dataBr(o.data_pedido || o.data_cadastro)}</div>`;
    }
    const dias = o.situacao === "EA" && o.dias_em_aberto > 0 ? ` · há ${o.dias_em_aberto} ${o.dias_em_aberto === 1 ? "dia" : "dias"}` : "";
    const destaque = o.destacar === "S" ? ' <i class="fas fa-star text-warning" title="Destacado"></i>' : "";
    return `<div class="grid-titulo grid-numero">${escapar(o.codigo)}${destaque}</div><div class="grid-subtitulo text-nowrap">${dataBr(o.data_cadastro)}${dias}</div>`;
}

function colunaAcoes(o) {
    // Só orçamento em aberto pode ser editado; sem a permissão Alterar (027.03) o clique mostra o aviso; ▾ = "Mais ações" (utils/acoes.js)
    const editar = o.situacao === "EA"
        ? `<a ${linkPermitido(urlRegistro(o, "edit"), "alterar")} class="btn btn-sm btn-light border" title="Editar"><i class="fas fa-pen"></i></a>`
        : "";
    return `
        <div class="btn-group">
            <a href="${urlRegistro(o)}" class="btn btn-sm btn-light border">Ver</a>
            ${editar}
            ${botaoMaisAcoes(itensMenu(o))}
        </div>`;
}

// Desenho das colunas próprias da tela (pelo tipo do catálogo); as demais usam formatarValor()
const DESENHOS = {
    numero_compra: (o) => colunaNumero(o),
    fornecedor: (o) => colunaFornecedor(o),
    situacao: (o) => seloSituacao(o),
};
// Colunas principais (1 a 3) são as últimas a ir para o "+"; as demais seguem a ordem escolhida (prioridadeColuna)
const PRIORIDADE = { fornecedor: 1, numero: 4, total_geral: 5, situacao: 6, comprador: 7, data_recebimento: 8, itens: 9 };
const DIREITA = new Set(["moeda", "quantidade"]);

function desenharCelula(c, o) {
    if (DESENHOS[c.tipo]) return DESENHOS[c.tipo](o);
    if (c.coluna === "comprador") return `<span class="text-nowrap">${escapar(textoValido(o.comprador_nome))}</span>`;
    if (c.coluna === "total_geral") return `<span class="grid-numero">${moeda(o.total_geral)}</span>`;
    return formatarValor(c, o[c.dado]);
}

function htmlTabela(colunas) {
    return `
        <table id="datatable-orcamentos-lista" class="table grid-padrao">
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
 * Cria a grid com as colunas escolhidas (metadados de GET /grid_preferencia/<orcamentos_compra|pedidos_compra>, na ordem).
 * tipo: "orcamento" ou "pedido". Devolve { tabela, ordenacao } — ordenacao: índice da coluna -> campo de ordenação da API.
 */
function criarListagem({ tipo = "orcamento", getFiltros, aoCarregar, colunas }) {
    $("#datatable-list-orcamentos").html(htmlTabela(colunas));
    let valorTotal = 0;
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    const ultima = colunas.length + 1;

    const tabela = $("#datatable-orcamentos-lista").DataTable({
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
                // Textos (comprador, empresa...) e situação com o status quebram linha em vez de ir para o "+"
                className: DIREITA.has(c.tipo) ? "text-right text-nowrap" : c.tipo === "data" ? "text-nowrap" : ["texto", "situacao"].includes(c.tipo) ? "grid-quebra" : "",
            })),
            { targets: ultima, orderable: false, responsivePriority: 2, className: "text-right text-nowrap" },
        ],
        select: { style: "multi", selector: "td:first-child" },
        createdRow: (linha, dados) => $(linha).attr("data-codigo", dados.codigo),
        ajax: (data, callback) => {
            const ordem = data.order && data.order[0] ? data.order[0] : { column: 1, dir: "desc" };
            const filtros = getFiltros();
            const params = {
                tipo,
                offset: data.start,
                limit: data.length,
                ordem: JSON.stringify([{ campo: ordenacao[ordem.column] || "codigo", ordem: ordem.dir }]),
                situacao: String(filtros.situacao || "").split(":")[0] || "todas",
                colunas: colunas.map((c) => c.coluna).join(","),
            };
            // "EA:aprovado" / "EA:pendente": orçamentos em aberto já aprovados (a finalizar) ou aguardando aprovação
            const aprovacao = String(filtros.situacao || "").split(":")[1];
            if (aprovacao) params.aprovacao = aprovacao;
            ["texto", "filial", "data_inicio", "data_fim", "avancado"].forEach((k) => { if (filtros[k]) params[k] = filtros[k]; });

            api_get("/orcamentos_compra/", params)
                .then((response) => {
                    const lista = response && Array.isArray(response.data) ? response.data : [];
                    const total = response && response.total ? parseInt(response.total, 10) : 0;
                    valorTotal = response ? parseFloat(response.valor_total) || 0 : 0;
                    callback({
                        draw: data.draw,
                        recordsTotal: total,
                        recordsFiltered: total,
                        data: lista.map((item) => {
                            const o = { ...item, tipo };
                            const linha = { codigo: o.codigo, 0: o.codigo };
                            colunas.forEach((c, i) => { linha[i + 1] = desenharCelula(c, o); });
                            linha[ultima] = colunaAcoes(o);
                            return linha;
                        }),
                    });
                })
                .catch(() => {
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    toastr["error"](`Não foi possível carregar os ${tipo === "pedido" ? "pedidos" : "orçamentos"} de compra. Tente novamente.`);
                });
        },
    });
    // Resumo pelo desenho da grid: o DataTables descarta respostas antigas quando os filtros mudam rápido
    if (aoCarregar) tabela.on("draw", () => aoCarregar(tabela.page.info().recordsDisplay, valorTotal));
    return { tabela, ordenacao };
}

export { criarListagem, SITUACOES, corStatus };

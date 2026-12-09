import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { escapar, dataBr } from "../../../helpers/acoes_registro.js";
import { consultarApi } from "../../../helpers/api/consulta.js";

/*
 * Grid do Relatório de comissões (GET /relatorio_comissoes): uma linha por comissão a pagar, na ordem de impressão
 * escolhida (vendedor, cadastro e faturamento), com as colunas do relatório do desktop mais a situação.
 */

const n2 = (v) => Number(v || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function situacao(r) {
    const selos = [r.liberado ? '<span class="selo-com liberada">Liberada</span>' : '<span class="selo-com bloqueada">Bloqueada</span>'];
    if (r.data_pgto || r.comissao_paga) selos.push(`<span class="selo-com paga" title="Pagamento gerado">Paga${r.data_pgto ? ` ${dataBr(r.data_pgto)}` : ""}</span>`);
    return selos.join(" ");
}

// [título, desenho, classe]
const COLUNAS = [
    ["Vendedor", (r) => `<div class="grid-titulo">${escapar(`${r.vendedor} - ${r.vendedor_nome}`)}</div>${r.indicacao ? '<div class="grid-subtitulo">Indicação</div>' : ""}`, ""],
    ["Cadastro", (r) => dataBr(r.data_cadastro), "text-nowrap"],
    ["Vencimento", (r) => dataBr(r.vencimento), "text-nowrap"],
    ["Faturamento", (r) => `<div class="text-nowrap">${escapar(r.faturamento)}</div>${r.parcela ? `<div class="grid-subtitulo">Parcela ${escapar(r.parcela)}</div>` : ""}${r.pedidos && r.pedidos.length ? `<div class="grid-subtitulo">Pedido ${r.pedidos.map(escapar).join(", ")}</div>` : ""}`, ""],
    ["Cliente", (r) => `<div class="grid-titulo">${escapar(r.cliente)}</div>${r.cidade_uf ? `<div class="grid-subtitulo">${escapar(r.cidade_uf)}</div>` : ""}`, ""],
    ["Base", (r) => n2(r.base), "text-right text-nowrap"],
    ["%", (r) => n2(r.percentual), "text-right text-nowrap"],
    ["Comissão", (r) => `<b>${n2(r.comissao)}</b>`, "text-right text-nowrap"],
    ["Situação", situacao, "text-nowrap"],
];
// Vendedor, faturamento e comissão sempre à vista no celular
const PRIORIDADE = [1, 6, 7, 2, 4, 5, 8, 3, 9];

export function criarListagem({ getFiltros, aoCarregar }) {
    $("#grid-lista").html(`
        <table id="datatable-comissoes" class="table grid-padrao w-100">
            <thead><tr>${COLUNAS.map(([t, , c]) => `<th class="${c}">${escapar(t)}</th>`).join("")}</tr></thead>
            <tbody></tbody>
        </table>`);
    let ultimoPedido = 0;
    return $("#datatable-comissoes").DataTable({
        responsive: true, autoWidth: false, processing: true, serverSide: true, searching: false, ordering: false, pageLength: 50,
        lengthMenu: [[25, 50, 100, 300], [25, 50, 100, 300]], language: IDIOMA_DATATABLE,
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: COLUNAS.map(([, , classe], i) => ({ targets: i, className: classe, responsivePriority: PRIORIDADE[i] })),
        createdRow: (linha, dados) => { if (dados.devolucao) linha.classList.add("devolucao"); },
        ajax: (data, callback) => {
            const params = { ...getFiltros(), offset: data.start, limit: data.length };
            const pedido = ++ultimoPedido;
            consultarApi("/relatorio_comissoes", params).then((r) => {
                if (pedido !== ultimoPedido) return;
                if (!r.ok) {
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    aoCarregar(null, r.mensagem || "Não foi possível carregar as comissões.");
                    return;
                }
                const itens = r.dados.data || [];
                const total = r.dados.totais.quantidade;
                callback({ draw: data.draw, recordsTotal: total, recordsFiltered: total, data: itens.map((x) => Object.assign(COLUNAS.map(([, desenho]) => desenho(x)), { devolucao: x.devolucao })) });
                aoCarregar(r.dados);
            });
        },
    });
}

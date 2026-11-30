import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { escapar, dataBr } from "../../../helpers/acoes_registro.js";
import { consultarApi } from "../../../helpers/api/consulta.js";

/*
 * Grid do Relatório Gerenciador de Faturamento (GET /relatorio_faturamentos): uma linha por nota, com as colunas do
 * relatório HTML do desktop (número, data, cliente/fornecedor, produtos, serviços, descontos, frete, outros, total,
 * E/S e pedido). Sem ordem escolhida na grid, vale a do filtro "Ordenar por".
 */

const n2 = (v) => Number(v || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const numeroNota = (r) => `${r.serie_nome ? `${escapar(r.serie_nome)}-` : ""}${String(r.numero).padStart(9, "0")}`;

// [título, campo de ordem da API, desenho, classe]
const COLUNAS = [
    ["Número", "numero", (r) => `<div class="grid-titulo text-nowrap">${numeroNota(r)}</div><div class="grid-subtitulo">${escapar(r.transacao_nome)}</div>`, ""],
    ["Emissão", "emissao", (r) => dataBr(r.emissao), "text-nowrap"],
    ["Saída/entrada", "saida", (r) => dataBr(r.saida), "text-nowrap"],
    ["Cliente/fornecedor", "clifor_nome", (r) => `<div class="grid-titulo">${escapar(r.clifor_nome)}</div><div class="grid-subtitulo">${r.clifor ? `${r.cli_for === "F" ? "Fornecedor" : "Cliente"} ${r.clifor}` : ""}${r.documento ? ` · ${escapar(r.documento)}` : ""}</div>`, ""],
    ["Vendedor", "vendedor_nome", (r) => escapar(r.vendedor_nome), ""],
    ["Produtos", "produtos", (r) => n2(r.produtos), "text-right text-nowrap"],
    ["Serviços", "servicos", (r) => n2(r.servicos), "text-right text-nowrap"],
    ["Descontos", null, (r) => n2(r.desc_prod + r.desc_serv), "text-right text-nowrap"],
    ["Frete", "frete", (r) => n2(r.frete), "text-right text-nowrap"],
    ["Outros", null, (r) => n2(r.outros), "text-right text-nowrap"],
    ["Total", "total", (r) => `<b>${n2(r.total)}</b>`, "text-right text-nowrap"],
    ["E/S", null, (r) => (r.ent_sai ? `<span class="selo-es ${escapar(r.ent_sai)}" title="${r.ent_sai === "E" ? "Entrada" : "Saída"}">${escapar(r.ent_sai)}</span>` : ""), "text-center"],
    ["CFOP", "cfop", (r) => escapar(r.cfop), "text-nowrap"],
    ["Pedido", "pedido", (r) => (r.pedido ? r.pedido : ""), "text-right"],
];
// Número, cliente e total sempre à vista no celular
const PRIORIDADE = [1, 4, 6, 2, 7, 8, 9, 11, 12, 13, 3, 5, 14, 10];

export function criarListagem({ getFiltros, aoCarregar }) {
    $("#grid-lista").html(`
        <table id="datatable-faturamentos" class="table grid-padrao w-100">
            <thead><tr>${COLUNAS.map(([t, , , c]) => `<th class="${c}">${escapar(t)}</th>`).join("")}</tr></thead>
            <tbody></tbody>
        </table>`);
    let ultimoPedido = 0;
    const tabela = $("#datatable-faturamentos").DataTable({
        responsive: true, autoWidth: false, processing: true, serverSide: true, searching: false, pageLength: 50,
        lengthMenu: [[25, 50, 100, 300], [25, 50, 100, 300]], order: [], language: IDIOMA_DATATABLE,
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: COLUNAS.map(([, campo, , classe], i) => ({ targets: i, orderable: !!campo, className: classe, responsivePriority: PRIORIDADE[i] })),
        createdRow: (linha, dados, i) => { if (dados.cancelada) linha.classList.add("cancelada"); },
        ajax: (data, callback) => {
            const ordem = data.order && data.order[0];
            const params = { ...getFiltros(), offset: data.start, limit: data.length };
            if (ordem && COLUNAS[ordem.column] && COLUNAS[ordem.column][1]) params.ordem_grid = JSON.stringify([{ campo: COLUNAS[ordem.column][1], ordem: ordem.dir }]);
            const pedido = ++ultimoPedido;
            consultarApi("/relatorio_faturamentos", params).then((r) => {
                if (pedido !== ultimoPedido) return;
                if (!r.ok) {
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    aoCarregar(null, r.mensagem || "Não foi possível carregar os faturamentos.");
                    return;
                }
                const itens = r.dados.data || [];
                callback({
                    draw: data.draw, recordsTotal: r.dados.total, recordsFiltered: r.dados.total,
                    data: itens.map((x) => Object.assign(COLUNAS.map(([, , desenho]) => desenho(x)), { cancelada: x.cancelada })),
                });
                aoCarregar(r.dados);
            });
        },
    });
    return tabela;
}

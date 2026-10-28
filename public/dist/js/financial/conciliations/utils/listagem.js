import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";

// Mapeamento da coluna da tabela para o campo correspondente no banco/API
const ORDENACAO = {
    1: "CODIGO",
    2: "DOCUMENTO",
    3: "DATA_MVTO",
    4: "DATA_CONCILIACAO",
    5: "N_CLI_FOR",
    6: "N_PAGAR_RECEBER",
    7: "VALOR",
    8: "VALOR",
    10: "N_CENTROCUSTO",
};

function escapar(texto) {
    return String(texto ?? "").replace(/[&<>"']/g, (c) => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
    }[c]));
}

function formatarMoeda(valor) {
    const num = parseFloat(valor) || 0;
    return num.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function formatarData(dataStr) {
    if (!dataStr) return "-";
    const partes = String(dataStr).substring(0, 10).split("-");
    if (partes.length === 3) {
        return `${partes[2]}/${partes[1]}/${partes[0]}`;
    }
    const d = new Date(dataStr);
    return !isNaN(d.getTime()) ? d.toLocaleDateString("pt-BR") : dataStr;
}

function colunaDocumentoPlano(c) {
    const doc = c.DOCUMENTO ? escapar(c.DOCUMENTO) : '<span class="text-muted">Sem documento</span>';
    const plano = c.N_PLANO ? `<div class="grid-subtitulo">${escapar(c.N_PLANO)}</div>` : "";
    return `<div class="grid-titulo">${doc}</div>${plano}`;
}

function colunaClienteFornecedor(c) {
    const cliFor = c.N_CLI_FOR ? escapar(c.N_CLI_FOR) : '<span class="text-muted">-</span>';
    return `<div class="grid-titulo">${cliFor}</div>`;
}

function colunaOrigem(c) {
    const pagarReceber = String(c.N_PAGAR_RECEBER || "").toLowerCase();
    const origem = String(c.ORIGEM || "").toUpperCase();

    if (pagarReceber.includes("receb") || origem === "R") {
        return '<span class="badge badge-info">Recebimento</span>';
    }
    if (pagarReceber.includes("pag") || origem === "P") {
        return '<span class="badge badge-secondary">Pagamento</span>';
    }
    return '<span class="badge badge-light border">Lanç. Direto</span>';
}

function htmlTabela() {
    return `
        <table id="datatable-conciliations" class="table grid-padrao">
            <thead>
                <tr>
                    <th style="width: 30px;"></th>
                    <th>Cód.</th>
                    <th>Documento / Plano</th>
                    <th>Lançamento</th>
                    <th>Conciliação</th>
                    <th>Cliente / Fornecedor</th>
                    <th>Origem</th>
                    <th>Entrada</th>
                    <th>Saída</th>
                    <th>Saldo</th>
                    <th>Centro de Custo</th>
                </tr>
            </thead>
            <tbody></tbody>
        </table>`;
}

function criarListagem({ getFiltros, aoCarregar, aoAtualizarSaldo }) {
    $("#datatable-list-conciliations").html(htmlTabela());

    return $("#datatable-conciliations").DataTable({
        responsive: true,
        autoWidth: false,
        processing: true,
        serverSide: true,
        searching: false,
        pageLength: 25,
        lengthMenu: [
            [10, 25, 50, 100],
            [10, 25, 50, 100],
        ],
        order: [[3, "asc"], [1, "asc"]],
        language: {
            ...IDIOMA_DATATABLE,
            lengthMenu: "Mostrar _MENU_ registros por página",
            zeroRecords: "Nenhum lançamento encontrado",
            info: "Mostrando de _START_ até _END_ de _TOTAL_ registros",
            infoEmpty: "Mostrando 0 até 0 de 0 registros",
            infoFiltered: "(filtrado de _MAX_ registros no total)",
            search: "Buscar:",
            paginate: {
                first: "Primeiro",
                previous: "Anterior",
                next: "Próximo",
                last: "Último",
            },
        },
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: [
            { targets: 0, orderable: false, checkboxes: { selectRow: true }, responsivePriority: 1, className: "text-center" },
            { targets: 1, responsivePriority: 5, className: "grid-numero text-nowrap" },
            { targets: 2, responsivePriority: 1 },
            { targets: 3, responsivePriority: 4, className: "grid-numero text-nowrap" },
            { targets: 4, responsivePriority: 6, className: "grid-numero text-nowrap" },
            { targets: 5, responsivePriority: 3 },
            { targets: 6, responsivePriority: 7 },
            { targets: 7, responsivePriority: 2, className: "text-right text-nowrap" },
            { targets: 8, responsivePriority: 2, className: "text-right text-nowrap" },
            { targets: 9, responsivePriority: 8, orderable: false, className: "text-right text-nowrap" },
            { targets: 10, responsivePriority: 9 },
        ],
        select: { style: "multi", selector: "td:first-child" },
        ajax: (data, callback) => {
            const ordem = data.order && data.order[0] ? data.order[0] : { column: 3, dir: "asc" };
            const campoOrdem = ORDENACAO[ordem.column] || "DATA_MVTO";
            const f = getFiltros();

            const params = {
                offset: data.start,
                limit: data.length,
                ordem: JSON.stringify([{ campo: campoOrdem, ordem: ordem.dir }]),
                calcular_saldo_anterior: "S",
                qtxt: f.texto || "",
                texto: f.texto || "",
                conciliado: f.conciliado || "N",
                origem: f.origem || "todas",
                tipo: f.tipo || "",
                data_inicial: f.data_inicial || "",
                data_final: f.data_final || "",
                conta_id: f.conta_id || "",
            };

            api_get("/conciliacoes/", params)
                .then((response) => {
                    const lista = response && Array.isArray(response.data) ? response.data : [];
                    const total = response && response.total ? parseInt(response.total, 10) : 0;
                    let saldoAcumulado = parseFloat(response && response.saldo_anterior) || 0;

                    if (aoAtualizarSaldo) {
                        aoAtualizarSaldo(response ? response.saldo_anterior : 0);
                    }

                    const dadosFormatados = lista.map((c) => {
                        const valor = parseFloat(c.VALOR) || 0;
                        let entradaHtml = '<span class="grid-numero text-muted">R$ 0,00</span>';
                        let saidaHtml = '<span class="grid-numero text-muted">R$ 0,00</span>';

                        if (c.CREDITO_DEBITO === "C") {
                            entradaHtml = `<span class="grid-numero text-success font-weight-bold">${formatarMoeda(valor)}</span>`;
                            saldoAcumulado += valor;
                        } else if (c.CREDITO_DEBITO === "D" || c.CREDITO_DEBITO === "R") {
                            saidaHtml = `<span class="grid-numero text-danger font-weight-bold">${formatarMoeda(valor)}</span>`;
                            saldoAcumulado -= valor;
                        }

                        const corSaldo = saldoAcumulado >= 0 ? "text-primary" : "text-danger";
                        const saldoHtml = `<span class="grid-numero font-weight-bold ${corSaldo}">${formatarMoeda(saldoAcumulado)}</span>`;
                        const dataConciliacao = c.CONCILIACAO_FORMATADA
                            ? `<span class="grid-numero">${escapar(c.CONCILIACAO_FORMATADA)}</span>`
                            : '<span class="text-muted">-</span>';

                        return [
                            c.CODIGO,
                            `<span class="grid-numero">${escapar(c.CODIGO)}</span>`,
                            colunaDocumentoPlano(c),
                            `<span class="grid-numero">${formatarData(c.DATA_MVTO)}</span>`,
                            dataConciliacao,
                            colunaClienteFornecedor(c),
                            colunaOrigem(c),
                            entradaHtml,
                            saidaHtml,
                            saldoHtml,
                            `<span class="small text-muted">${escapar(c.N_CENTROCUSTO || "-")}</span>`,
                        ];
                    });

                    callback({
                        draw: data.draw,
                        recordsTotal: total,
                        recordsFiltered: total,
                        data: dadosFormatados,
                    });

                    if (aoCarregar) aoCarregar(total, response);
                })
                .catch((error) => {
                    console.error("Erro ao carregar conciliações:", error);
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    if (window.toastr) {
                        window.toastr["error"]("Não foi possível carregar as conciliações. Tente novamente.");
                    }
                });
        },
        drawCallback: function () {
            const f = getFiltros();
            const table = $("#datatable-conciliations").DataTable();
            // A coluna de saldo (índice 9) só deve ficar visível se a busca for de conciliados
            table.column(9).visible(f.conciliado === "S");
        },
    });
}

export { criarListagem, htmlTabela, ORDENACAO, formatarMoeda, formatarData };

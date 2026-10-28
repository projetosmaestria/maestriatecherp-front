import { api_get } from "../../../helpers/api/get.js";
import { avisoPermissao, linkPermitido } from "../../../helpers/permissao.js";

function escaparAtributo(texto) {
    return String(texto ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

const TIPOS_CONTA = {
    B: "Bancária",
    C: "Caixa",
    F: "Financeiro",
    T: "Transição"
};

function formatarMoeda(valor) {
    const num = Number(valor);
    if (isNaN(num)) return "R$ 0,00";
    return num.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function montarTabelaHtml() {
    return `
        <table id="datatable-contas_movimento" class="table grid-padrao w-100">
            <thead>
                <tr>
                    <th style="width: 80px;">Cód.</th>
                    <th>Conta / Descrição</th>
                    <th>Empresa</th>
                    <th>Dados Bancários</th>
                    <th style="width: 140px; text-align: right;">Saldo Sistema</th>
                    <th style="width: 130px; text-align: center;">Situação</th>
                    <th style="width: 100px; text-align: center;">Ações</th>
                </tr>
            </thead>
            <tbody></tbody>
        </table>
    `;
}

// filiaisOpenFinance: função que devolve o Set de códigos de empresa com o Open Finance liberado
function inicializarGrid(seletorContainer, obterFiltros, aoAtualizarResumo, filiaisOpenFinance) {
    const $container = $(seletorContainer);
    $container.html(montarTabelaHtml());

    const urlBase = window.base_url || "";

    const dt = $("#datatable-contas_movimento").DataTable({
        responsive: true,
        lengthChange: true,
        pageLength: 25,
        autoWidth: false,
        ordering: true,
        searching: false,
        processing: true,
        serverSide: true,
        order: [[0, "desc"]],
        dom: "rt<'row align-items-center mt-3'<'col-sm-12 col-md-5 d-flex align-items-center'li><'col-sm-12 col-md-7'p>>",
        lengthMenu: [[10, 25, 50, 100], [10, 25, 50, 100]],
        language: {
            url: "//cdn.datatables.net/plug-ins/1.11.5/i18n/pt-BR.json",
            lengthMenu: "Mostrar _MENU_ registros por página",
            zeroRecords: "Nenhuma conta movimento encontrada",
            info: "Mostrando _START_ a _END_ de _TOTAL_ registros",
            infoEmpty: "Mostrando 0 a 0 de 0 registros",
            infoFiltered: "(filtrado de _MAX_ registros no total)",
            processing: "Carregando contas movimento...",
            paginate: {
                first: "Primeira",
                last: "Última",
                next: "Próxima",
                previous: "Anterior"
            }
        },
        columnDefs: [
            { targets: 0, className: "grid-numero text-center" },
            { targets: 4, className: "grid-numero text-right" },
            { targets: 5, className: "text-center" },
            { targets: 6, className: "text-center", orderable: false }
        ],
        ajax: async (data, callback) => {
            const filtros = obterFiltros ? obterFiltros() : {};
            const colunasOrdem = ["codigo", "nome", "filial", "banco", "saldo_sistema", "ativa", "codigo"];
            const colunaIndex = data.order?.[0]?.column ?? 0;
            const campoOrdem = colunasOrdem[colunaIndex] || "codigo";
            const direcaoOrdem = data.order?.[0]?.dir || "desc";

            const params = {
                offset: data.start,
                limit: data.length,
                ordem: JSON.stringify([{ campo: campoOrdem, ordem: direcaoOrdem }]),
                texto: filtros.texto || "",
                // A API filtra a situação pelo parâmetro "ativa"
                ativa: filtros.ativo !== undefined ? filtros.ativo : "S",
                filial: filtros.filial || "",
                tipo_conta: filtros.tipo_conta || ""
            };

            try {
                const response = await api_get("/contas_movimento/", params);
                const linhas = (response.data || []).map((item) => {
                    const tipoDesc = TIPOS_CONTA[item.tipo_conta] || item.tipo_conta || "Não informada";
                    const titularTxt = item.titular ? ` | Titular: ${escaparAtributo(item.titular)}` : "";
                    
                    const descHtml = `
                        <div class="grid-titulo">${item.nome ? escaparAtributo(item.nome) : "(Sem descrição)"}</div>
                        <div class="grid-subtitulo">Tipo: <strong>${escaparAtributo(tipoDesc)}</strong>${titularTxt}</div>
                    `;

                    let empresaTxt = item.filial ? `Filial ${item.filial}` : "-";
                    if (item.empresa_nome) {
                        empresaTxt = `${item.filial} - ${escaparAtributo(item.empresa_nome)}`;
                    }

                    let dadosBancarios = "-";
                    if (item.banco || item.agencia || item.conta) {
                        const partes = [];
                        if (item.banco) partes.push(`Banco: ${escaparAtributo(item.banco)}`);
                        if (item.agencia) partes.push(`Ag: ${escaparAtributo(item.agencia)}`);
                        if (item.conta) partes.push(`Cc: ${escaparAtributo(item.conta)}`);
                        dadosBancarios = `<span class="grid-numero">${partes.join(" | ")}</span>`;
                    }

                    const saldoFmt = formatarMoeda(item.saldo_sistema);
                    const saldoClasse = Number(item.saldo_sistema) < 0 ? "text-danger font-weight-bold" : "text-dark";

                    const isAtiva = item.ativa === "S" || item.ativo === "S" || item.ativa === 1 || item.ativa === true;
                    const badgeSituacao = isAtiva 
                        ? `<span class="badge badge-success">Ativa</span>` 
                        : `<span class="badge badge-secondary">Inativa</span>`;

                    const isOpenFinance = item.open_finance === true || item.open_finance === 1 || item.open_finance === "1" || item.open_finance === "S";
                    const badgeOpenFinance = isOpenFinance
                        ? `<span class="badge badge-info ml-1" title="Open Finance Habilitado"><i class="fas fa-university mr-1"></i>OF</span>`
                        : "";

                    const situacaoHtml = `<div>${badgeSituacao}${badgeOpenFinance}</div>`;

                    // Open Finance: só para contas de empresas com o módulo liberado (verificado em index.js).
                    // Usa a permissão Alterar (122.03): sem ela o clique mostra o aviso (a API confere de novo).
                    const avisoAlterar = avisoPermissao("alterar");
                    const empresaLiberadaOF = filiaisOpenFinance ? filiaisOpenFinance().has(String(item.filial)) : false;
                    const botaoOpenFinance = empresaLiberadaOF ? `
                        <button type="button" class="btn btn-sm ${isOpenFinance ? "btn-info" : "btn-outline-info"} btn-open-finance"
                            data-codigo="${item.codigo}" data-tipo="${item.tipo_conta || ""}" data-open-finance="${isOpenFinance ? "1" : "0"}"
                            ${avisoAlterar ? `data-sem-permissao="${escaparAtributo(avisoAlterar)}"` : ""}
                            title="${isOpenFinance ? "Open Finance habilitado" : "Conectar Open Finance"}">
                            <i class="fas fa-university"></i>
                        </button>
                    ` : "";

                    const acoesHtml = `
                        <div class="btn-group">
                            <a ${linkPermitido(`${urlBase}/financial/movement_accounts/edit/${item.codigo}`, "alterar")} class="btn btn-sm btn-outline-secondary" title="Editar" onclick="event.stopPropagation();">
                                <i class="fas fa-edit"></i>
                            </a>
                            ${botaoOpenFinance}
                        </div>
                    `;


                    return [
                        item.codigo,
                        descHtml,
                        empresaTxt,
                        dadosBancarios,
                        `<span class="${saldoClasse}">${saldoFmt}</span>`,
                        situacaoHtml,
                        acoesHtml
                    ];
                });

                if (aoAtualizarResumo) {
                    aoAtualizarResumo(response.total || 0, filtros);
                }

                callback({
                    draw: data.draw,
                    recordsTotal: response.total || 0,
                    recordsFiltered: response.total || 0,
                    data: linhas
                });
            } catch (err) {
                console.error("Erro ao carregar contas movimento:", err);
                callback({
                    draw: data.draw,
                    recordsTotal: 0,
                    recordsFiltered: 0,
                    data: []
                });
            }
        }
    });

    // Clique na linha abre a edição; sem a permissão Alterar (122.03), abre a visualização
    $("#datatable-contas_movimento tbody").on("click", "tr", function (e) {
        if ($(e.target).closest("a, button, .dropdown-menu, .custom-control").length) {
            return;
        }
        const dataLinha = dt.row(this).data();
        if (dataLinha && dataLinha[0]) {
            const codigo = dataLinha[0];
            const destino = avisoPermissao("alterar") ? "view" : "edit";
            window.location.href = `${urlBase}/financial/movement_accounts/${destino}/${codigo}`;
        }
    });

    return dt;
}

export { inicializarGrid, TIPOS_CONTA };

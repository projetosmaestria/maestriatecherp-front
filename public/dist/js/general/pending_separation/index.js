import { api_get } from "../../helpers/api/get.js";
import { api_post } from "../../helpers/api/post.js";
import { api_delete } from "../../helpers/api/delete.js";

let separacoesTodas = [];
let separacoesPendentes = [];
let separacaoAtiva = null;
let itensSeparacaoAtiva = [];
let modoLeituraAtivo = false;
let ultimaDataBuscada = null;

// Controle de Paginação (padrão 15 registros por página)
let paginaAtual = 1;
let itensPorPagina = 15;

// Gerenciamento de fotos (idêntico à expedição)
let fotosExistentes = [];
let fotosAdicionar = [];
let fotosRemover = [];

$(document).ready(function () {
    if (!$("#filtroDataCadastro").val()) {
        $("#filtroDataCadastro").val(moment().format("YYYY-MM-DD"));
    }
    carregarSeparacoesPendentes();
    configurarEventosFotos();
    configurarEventosFiltros();
});

// Formata o badge visual da Situação (A = Aberto, AL = Aguardando Liberação, L = Liberado)
function formatarBadgeSituacao(situacao, notaId) {
    let badge = '';
    const sit = (situacao || 'A').toUpperCase();
    if (sit === 'A') {
        badge = '<span class="badge badge-warning text-dark px-2 py-1 font-weight-bold"><i class="fas fa-clock mr-1"></i> Aberto</span>';
    } else if (sit === 'AL') {
        badge = '<span class="badge badge-info px-2 py-1 font-weight-bold"><i class="fas fa-hourglass-half mr-1"></i> Aguardando Liberação</span>';
    } else if (sit === 'L') {
        badge = '<span class="badge badge-success px-2 py-1 font-weight-bold"><i class="fas fa-check-circle mr-1"></i> Liberado</span>';
    } else {
        badge = `<span class="badge badge-secondary px-2 py-1">${situacao}</span>`;
    }

    if (notaId && parseInt(notaId, 10) > 0) {
        badge += ` <span class="badge badge-dark px-2 py-1 ml-1 font-weight-bold" title="Faturado - Nota #${notaId}"><i class="fas fa-file-invoice mr-1"></i>NF #${notaId}</span>`;
    }
    return badge;
}

// Verifica se há algum filtro preenchido pelo usuário
function temFiltrosAtivos() {
    const dataHoje = moment().format("YYYY-MM-DD");
    const dataFiltro = ($("#filtroDataCadastro").val() || "").trim();
    const dataDiferenteHoje = Boolean(dataFiltro && dataFiltro !== dataHoje);

    return Boolean(
        ($("#filtroCodigoPedido").val() || "").trim() ||
        ($("#filtroCliente").val() || "").trim() ||
        ($("#filtroVendedor").val() || "").trim() ||
        ($("#filtroSituacao").val() || "").trim() ||
        dataDiferenteHoje
    );
}

// Aplica os filtros sobre os dados carregados
function aplicarFiltrosSeparacoes() {
    const dataCadastro = ($("#filtroDataCadastro").val() || "").trim();

    // Se a data informada no filtro for diferente da data atualmente carregada da API, recarrega via API
    if (ultimaDataBuscada !== null && dataCadastro !== ultimaDataBuscada) {
        carregarSeparacoesPendentes();
        return;
    }

    const codPedido = ($("#filtroCodigoPedido").val() || "").trim().toLowerCase();
    const termoCliente = ($("#filtroCliente").val() || "").trim().toLowerCase();
    const termoVendedor = ($("#filtroVendedor").val() || "").trim().toLowerCase();
    const situacao = ($("#filtroSituacao").val() || "").trim().toUpperCase();

    separacoesPendentes = separacoesTodas.filter((sep) => {
        // Exclui pedidos que possuem a situação CA (Cancelado), RE (Reprovado), FI (Finalizado) e BM (Bloqueado Manualmente)
        const situacoesIgnoradasPedido = ['CA', 'RE', 'FI', 'BM'];
        if (sep.pedido_situacao && situacoesIgnoradasPedido.includes(String(sep.pedido_situacao).trim().toUpperCase())) {
            return false;
        }

        // Filtro por Data Cadastro do Pedido
        if (dataCadastro) {
            const dataPed = sep.data_cadastro || sep.data_pedido;
            if (dataPed) {
                const dataPedFormatada = moment(dataPed).format("YYYY-MM-DD");
                if (dataPedFormatada !== dataCadastro) {
                    return false;
                }
            } else {
                return false;
            }
        }

        // Filtro por Código do Pedido (orçamento_id ou id_interna)
        if (codPedido) {
            const orcId = String(sep.orcamento_id || "").toLowerCase();
            const idInterna = String(sep.id_interna || "").toLowerCase();
            if (!orcId.includes(codPedido) && !idInterna.includes(codPedido)) {
                return false;
            }
        }

        // Filtro por Cliente (Código OU Nome)
        if (termoCliente) {
            const cliCodigo = String(sep.cliente_codigo || "").toLowerCase();
            const cliNome = String(sep.cliente_nome || "").toLowerCase();
            if (!cliCodigo.includes(termoCliente) && !cliNome.includes(termoCliente)) {
                return false;
            }
        }

        // Filtro por Vendedor (Código OU Nome)
        if (termoVendedor) {
            const vendCodigo = String(sep.vendedor_codigo || "").toLowerCase();
            const vendNome = String(sep.vendedor_nome || "").toLowerCase();
            if (!vendCodigo.includes(termoVendedor) && !vendNome.includes(termoVendedor)) {
                return false;
            }
        }

        // Filtro por Situação (A = Aberto, AL = Aguardando Liberação, L = Liberado)
        if (situacao) {
            const sit = String(sep.situacao || "A").toUpperCase();
            if (sit !== situacao) {
                return false;
            }
        }

        return true;
    });

    paginaAtual = 1;
    renderizarTabelaPendentes();
}

// Limpa todos os filtros e restaura a listagem com a data atual padrão
function limparFiltrosSeparacoes() {
    $("#filtroCodigoPedido").val("");
    $("#filtroCliente").val("");
    $("#filtroVendedor").val("");
    $("#filtroSituacao").val("");
    $("#filtroDataCadastro").val(moment().format("YYYY-MM-DD"));
    carregarSeparacoesPendentes();
}

// Configura os ouvintes de eventos para os campos de filtro
function configurarEventosFiltros() {
    // Filtrar ao pressionar Enter nos campos de filtro
    $(document).on("keydown", "#filtroDataCadastro, #filtroCodigoPedido, #filtroCliente, #filtroVendedor, #filtroSituacao", function (e) {
        if (e.key === "Enter" || e.keyCode === 13) {
            e.preventDefault();
            aplicarFiltrosSeparacoes();
        }
    });

    // Submissão do formulário de filtros via Enter
    $(document).on("submit", "#formFiltrosSeparacoes", function (e) {
        e.preventDefault();
        aplicarFiltrosSeparacoes();
    });

    // Ao mudar a data, recarrega da API imediatamente
    $(document).on("change", "#filtroDataCadastro", function () {
        carregarSeparacoesPendentes();
    });

    // Botão Filtrar
    $(document).on("click", "#btnFiltrarSeparacoes", function () {
        aplicarFiltrosSeparacoes();
    });

    // Botão Limpar Filtros
    $(document).on("click", "#btnLimparFiltrosSeparacoes", function () {
        limparFiltrosSeparacoes();
    });
}

// 1. Carrega todas as separações para a data filtrada
function carregarSeparacoesPendentes() {
    paginaAtual = 1;
    const tbody = $("#tbodySeparacoesPendentes");
    const containerCards = $("#containerCardsSeparacoesPendentes");
    const loadingHtml = '<div class="text-center py-4 text-muted"><i class="fas fa-spinner fa-spin mr-1"></i> Carregando separações...</div>';

    tbody.html('<tr><td colspan="7" class="text-center py-4 text-muted"><i class="fas fa-spinner fa-spin mr-1"></i> Carregando separações...</td></tr>');
    containerCards.html(loadingHtml);

    const dataCadastro = ($("#filtroDataCadastro").val() || "").trim();
    ultimaDataBuscada = dataCadastro;

    const params = {};
    if (dataCadastro) {
        params.data_cadastro = dataCadastro;
    }

    api_get("/movimento_pro_orca/pendentes", params)
        .then((response) => {
            separacoesTodas = (response && response.data) ? response.data : (Array.isArray(response) ? response : []);
            aplicarFiltrosSeparacoes();
        })
        .catch((error) => {
            console.error("Erro ao carregar separações pendentes:", error);
            const erroHtml = '<div class="text-center py-4 text-danger"><i class="fas fa-exclamation-triangle mr-1"></i> Erro ao carregar as separações.</div>';
            tbody.html('<tr><td colspan="7" class="text-center py-4 text-danger"><i class="fas fa-exclamation-triangle mr-1"></i> Erro ao carregar as separações.</td></tr>');
            containerCards.html(erroHtml);
        });
}

function renderizarTabelaPendentes() {
    const tbody = $("#tbodySeparacoesPendentes");
    const containerCards = $("#containerCardsSeparacoesPendentes");
    const infoPaginacao = $("#infoPaginacao");
    const infoPaginacaoTopo = $("#infoPaginacaoTopo");
    const containerPaginacao = $("#paginacaoSeparacoes");

    tbody.empty();
    containerCards.empty();

    const totalRegistros = separacoesPendentes.length;

    if (totalRegistros === 0) {
        const ativo = temFiltrosAtivos();
        const msgVazio = ativo
            ? 'Nenhuma separação encontrada para os filtros aplicados.'
            : 'Nenhuma separação cadastrada no momento.';
        const iconeVazio = ativo ? 'fa-filter' : 'fa-check-circle text-success';
        const vazioHtml = `<div class="text-center py-4 text-muted"><i class="fas ${iconeVazio} mr-1"></i> ${msgVazio}</div>`;
        tbody.html(`<tr><td colspan="7" class="text-center py-4 text-muted"><i class="fas ${iconeVazio} mr-1"></i> ${msgVazio}</td></tr>`);
        containerCards.html(vazioHtml);
        infoPaginacao.html('Nenhum registro encontrado');
        infoPaginacaoTopo.html('0 registros');
        containerPaginacao.empty();
        return;
    }

    const totalPaginas = Math.ceil(totalRegistros / itensPorPagina);
    if (paginaAtual > totalPaginas) {
        paginaAtual = totalPaginas;
    }
    if (paginaAtual < 1) {
        paginaAtual = 1;
    }

    const inicio = (paginaAtual - 1) * itensPorPagina;
    const fim = Math.min(inicio + itensPorPagina, totalRegistros);
    const itensExibidos = separacoesPendentes.slice(inicio, fim);

    const totalTodas = separacoesTodas.length;
    if (totalRegistros < totalTodas) {
        infoPaginacao.html(`Mostrando <b>${inicio + 1}</b> a <b>${fim}</b> de <b>${totalRegistros}</b> separação(ões) filtrada(s) <span class="text-muted">(${totalTodas} no total)</span>`);
        infoPaginacaoTopo.html(`Página <b>${paginaAtual}</b> de <b>${totalPaginas}</b> (${totalRegistros} de ${totalTodas} registros)`);
    } else {
        infoPaginacao.html(`Mostrando <b>${inicio + 1}</b> a <b>${fim}</b> de <b>${totalRegistros}</b> separação(ões)`);
        infoPaginacaoTopo.html(`Página <b>${paginaAtual}</b> de <b>${totalPaginas}</b> (${totalRegistros} registros)`);
    }

    itensExibidos.forEach((sep, idxRelativo) => {
        const indexGlobal = inicio + idxRelativo;
        const orcamentoId = sep.orcamento_id;
        const sequencia = sep.sequencia;
        const dataPedFormatada = (sep.data_cadastro || sep.data_pedido) ? moment(sep.data_cadastro || sep.data_pedido).format("DD/MM/YYYY") : "-";
        const dataReg = sep.data_registro ? moment(sep.data_registro).format("DD/MM/YYYY HH:mm") : "-";
        const cliente = sep.cliente_nome ? `${sep.cliente_codigo || ''} - ${sep.cliente_nome}` : "Cliente não informado";
        const vendedor = sep.vendedor_nome
            ? (sep.vendedor_codigo ? `${sep.vendedor_codigo} - ${sep.vendedor_nome}` : sep.vendedor_nome)
            : "-";
        const totalItens = sep.total_itens || 0;
        const situacaoHtml = formatarBadgeSituacao(sep.situacao, sep.nota_id);
        const faturadoComNota = (sep.situacao === 'L' && parseInt(sep.nota_id || 0, 10) > 0);

        // Tabela Desktop
        const tr = `
            <tr class="cursor-pointer linha-separacao-pendente" data-index="${indexGlobal}">
                <td class="text-center font-weight-bold text-primary">${orcamentoId}</td>
                <td class="text-center small">
                    <span class="font-weight-bold text-dark d-block" title="Data do Pedido (data_cadastro)"><i class="fas fa-calendar-alt text-primary mr-1"></i>${dataPedFormatada}</span>
                    <span class="text-muted d-block" style="font-size: 0.8rem;" title="Data do Registro da Separação">Sep: ${dataReg}</span>
                </td>
                <td class="font-weight-bold text-dark">${cliente}</td>
                <td class="text-secondary">${vendedor}</td>
                <td class="text-center">
                    <span class="badge badge-secondary px-2 py-1">${totalItens} item(ns)</span>
                </td>
                <td class="text-center">${situacaoHtml}</td>
                <td class="text-center align-middle text-nowrap">
                    <div class="btn-group btn-group-sm">
                        <button type="button" class="btn btn-outline-primary btn-abrir-itens" data-index="${indexGlobal}" title="Ver itens da separação">
                            <i class="fas fa-search-plus mr-1"></i>Ver Itens
                        </button>
                        <button type="button" class="btn btn-outline-info btn-abrir-detalhes-direto" data-index="${indexGlobal}" title="Detalhes completos da separação, fotos e histórico">
                            <i class="fas fa-eye mr-1"></i>Detalhes
                        </button>
                    </div>
                </td>
            </tr>
        `;
        tbody.append(tr);

        // Cards para Mobile
        const cardMobile = `
            <div class="card-separacao-item linha-separacao-pendente cursor-pointer" data-index="${indexGlobal}">
                <div class="card-separacao-item-header d-flex justify-content-between align-items-center flex-wrap">
                    <div class="d-flex align-items-center mb-1 mb-sm-0">
                        <span class="badge badge-primary px-2 py-1 mr-2" style="font-size: 0.95rem;">
                            <i class="fas fa-file-invoice mr-1"></i> #${orcamentoId}
                        </span>
                        <span class="badge badge-info px-2 py-1 font-weight-bold" style="font-size: 0.85rem;">
                            Seq. ${sequencia}
                        </span>
                    </div>
                    <div>
                        ${situacaoHtml}
                    </div>
                </div>
                <div class="card-separacao-item-body">
                    <div class="mb-2">
                        <div class="text-muted small mb-1"><i class="fas fa-user text-primary mr-1"></i> <strong>Cliente:</strong></div>
                        <div class="font-weight-bold text-dark text-truncate" style="font-size: 0.95rem;" title="${cliente}">
                            ${cliente}
                        </div>
                    </div>
                    <div class="row pt-2 border-top mt-2 small text-muted">
                        <div class="col-7 pr-1">
                            <i class="fas fa-user-tag text-secondary mr-1"></i> Vendedor:<br>
                            <strong class="text-dark text-truncate d-block">${vendedor}</strong>
                        </div>
                        <div class="col-5 pl-1 text-right">
                            <i class="fas fa-calendar-alt text-secondary mr-1"></i> Pedido:<br>
                            <span class="text-dark font-weight-bold">${dataPedFormatada}</span>
                        </div>
                    </div>
                </div>
                <div class="card-separacao-item-footer d-flex justify-content-between align-items-center flex-wrap">
                    <span class="text-muted small mb-2 mb-sm-0">
                        <i class="fas fa-boxes mr-1"></i> ${totalItens} item(ns)
                    </span>
                    <div class="btn-group btn-group-sm">
                        <button type="button" class="btn btn-outline-primary btn-abrir-itens" data-index="${indexGlobal}">
                            <i class="fas fa-search-plus mr-1"></i>Ver Itens
                        </button>
                        <button type="button" class="btn btn-outline-info btn-abrir-detalhes-direto" data-index="${indexGlobal}">
                            <i class="fas fa-eye mr-1"></i>Detalhes
                        </button>
                    </div>
                </div>
            </div>
        `;
        containerCards.append(cardMobile);
    });

    renderizarBotoesPaginacao(totalPaginas);
}

// Renderiza a navegação de páginas
function renderizarBotoesPaginacao(totalPaginas) {
    const container = $("#paginacaoSeparacoes");
    container.empty();

    if (totalPaginas <= 1) {
        return;
    }

    let html = '<div class="paginacao-wrapper">';

    // Botão Anterior
    const prevDisabled = paginaAtual === 1 ? 'disabled' : '';
    html += `<button type="button" class="btn-page ${prevDisabled}" data-page="${paginaAtual - 1}" title="Página anterior"><i class="fas fa-chevron-left"></i></button>`;

    // Determina quais páginas mostrar (até 5 números)
    let startPage = Math.max(1, paginaAtual - 2);
    let endPage = Math.min(totalPaginas, paginaAtual + 2);

    if (endPage - startPage < 4) {
        if (paginaAtual < 3) {
            endPage = Math.min(5, totalPaginas);
        } else if (paginaAtual > totalPaginas - 2) {
            startPage = Math.max(1, totalPaginas - 4);
        }
    }

    // Primeira página se startPage > 1
    if (startPage > 1) {
        html += `<button type="button" class="btn-page ${paginaAtual === 1 ? 'active' : ''}" data-page="1">1</button>`;
        if (startPage > 2) {
            html += `<span class="page-ellipsis">…</span>`;
        }
    }

    // Páginas intermediárias
    for (let p = startPage; p <= endPage; p++) {
        const activeClass = p === paginaAtual ? 'active' : '';
        html += `<button type="button" class="btn-page ${activeClass}" data-page="${p}">${p}</button>`;
    }

    // Última página se endPage < totalPaginas
    if (endPage < totalPaginas) {
        if (endPage < totalPaginas - 1) {
            html += `<span class="page-ellipsis">…</span>`;
        }
        html += `<button type="button" class="btn-page ${paginaAtual === totalPaginas ? 'active' : ''}" data-page="${totalPaginas}">${totalPaginas}</button>`;
    }

    // Botão Próximo
    const nextDisabled = paginaAtual === totalPaginas ? 'disabled' : '';
    html += `<button type="button" class="btn-page ${nextDisabled}" data-page="${paginaAtual + 1}" title="Próxima página"><i class="fas fa-chevron-right"></i></button>`;

    html += '</div>';
    container.html(html);
}

// Mudança na quantidade de registros por página
$(document).on("change", "#selectItensPorPagina", function () {
    itensPorPagina = parseInt($(this).val(), 10) || 15;
    paginaAtual = 1;
    renderizarTabelaPendentes();
});

// Clique nos botões de navegação da paginação
$(document).on("click", "#paginacaoSeparacoes .btn-page:not(.disabled):not(.active)", function (e) {
    e.preventDefault();
    const page = parseInt($(this).data("page"), 10);
    if (!isNaN(page) && page >= 1) {
        paginaAtual = page;
        renderizarTabelaPendentes();
        const cardLista = $("#cardListaPendentes");
        if (cardLista.length) {
            const topo = cardLista.offset().top - 20;
            if ($(window).scrollTop() > topo) {
                $('html, body').animate({ scrollTop: topo }, 200);
            }
        }
    }
});

// Botão de atualizar lista
$(document).on("click", "#btnRecarregarLista", function () {
    carregarSeparacoesPendentes();
});

// Clique no botão "Detalhes" diretamente na coluna de ações da listagem
$(document).on("click", ".btn-abrir-detalhes-direto", function (e) {
    e.stopPropagation();
    e.preventDefault();
    const index = $(this).data("index");
    const sep = separacoesPendentes[index];
    if (!sep) return;

    separacaoAtiva = sep;
    const modoLeitura = (sep.situacao === 'L' && parseInt(sep.nota_id || 0, 10) > 0);

    // Se os itens desta separação já foram carregados previamente
    if (itensSeparacaoAtiva.length > 0 && separacaoAtiva && separacaoAtiva.orcamento_id === sep.orcamento_id && separacaoAtiva.sequencia === sep.sequencia) {
        exibirTelaConferenciaEFotos(sep, itensSeparacaoAtiva, modoLeitura);
        return;
    }

    Swal.fire({
        title: "Carregando detalhes...",
        text: "Buscando dados da separação.",
        allowOutsideClick: false,
        didOpen: () => { Swal.showLoading(); }
    });

    api_get(`/movimento_pro_orca/itens/${sep.orcamento_id}/${sep.sequencia}`, {})
        .then((itens) => {
            Swal.close();
            itensSeparacaoAtiva = Array.isArray(itens) ? itens : [];
            exibirTelaConferenciaEFotos(sep, itensSeparacaoAtiva, modoLeitura);
        })
        .catch((err) => {
            console.error("Erro ao carregar detalhes da separação:", err);
            Swal.fire({
                title: "Erro",
                text: "Não foi possível carregar os detalhes da separação.",
                icon: "error"
            });
        });
});

// Clique na linha ou card para abrir o modal listando produtos com código e descrição
$(document).on("click", ".linha-separacao-pendente", function (e) {
    // Se o clique foi no botão de detalhes direto ou dentro dele, não abre o modal
    if ($(e.target).closest(".btn-abrir-detalhes-direto").length) {
        return;
    }
    const index = $(this).data("index");
    const sep = separacoesPendentes[index];
    if (!sep) return;

    separacaoAtiva = sep;
    abrirModalProdutosSeparacao(sep);
});

// Modal de listagem de produtos com opções conforme situação
function abrirModalProdutosSeparacao(sep) {
    $("#modalOrcamentoNumero").text(`Pedido / Orçamento #${sep.orcamento_id}`);
    $("#modalSequenciaNumero").text(`Sequência ${sep.sequencia}`);
    $("#modalSituacaoBadge").html(formatarBadgeSituacao(sep.situacao, sep.nota_id));

    const sit = (sep.situacao || 'A').toUpperCase();
    const isAL = (sit === 'AL');
    const isL = (sit === 'L');
    const isA = (!isAL && !isL);
    const temNota = (sep.nota_id && parseInt(sep.nota_id, 10) > 0);

    // O botão de Detalhes da Separação fica sempre disponível
    $("#btnDetalhesModal").removeClass("d-none");

    // Controle de exibição dos demais botões do modal
    if (isA) {
        $("#btnIniciarSeparacaoModal").removeClass("d-none");
        $("#btnLiberarModal").addClass("d-none");
        $("#btnCancelarLiberacaoModal").addClass("d-none");
    } else if (isAL) {
        $("#btnIniciarSeparacaoModal").addClass("d-none");
        $("#btnLiberarModal").removeClass("d-none");
        $("#btnCancelarLiberacaoModal").addClass("d-none");
    } else if (isL) {
        $("#btnIniciarSeparacaoModal").addClass("d-none");
        $("#btnLiberarModal").addClass("d-none");

        if (temNota) {
            $("#btnCancelarLiberacaoModal").addClass("d-none");
        } else {
            $("#btnCancelarLiberacaoModal").removeClass("d-none");
        }
    }

    // Coluna Efetiva é exibida em AL e L
    if (isAL || isL) {
        $("#thModalQtdEfetiva").show();
    } else {
        $("#thModalQtdEfetiva").hide();
    }

    const tbody = $("#tbodyModalProdutos");
    const containerCards = $("#containerCardsModalProdutos");
    const loadingHtml = '<div class="text-center py-3 text-muted"><i class="fas fa-spinner fa-spin mr-1"></i> Buscando produtos da separação...</div>';

    tbody.html('<tr><td colspan="5" class="text-center py-3 text-muted"><i class="fas fa-spinner fa-spin mr-1"></i> Buscando produtos da separação...</td></tr>');
    containerCards.html(loadingHtml);

    $("#modalProdutosSeparacao").modal("show");

    api_get(`/movimento_pro_orca/itens/${sep.orcamento_id}/${sep.sequencia}`, {})
        .then((itens) => {
            itensSeparacaoAtiva = Array.isArray(itens) ? itens : [];
            tbody.empty();
            containerCards.empty();

            if (itensSeparacaoAtiva.length === 0) {
                tbody.html('<tr><td colspan="5" class="text-center py-3 text-muted">Nenhum produto encontrado nesta sequência.</td></tr>');
                containerCards.html('<div class="text-center py-3 text-muted">Nenhum produto encontrado nesta sequência.</div>');
                return;
            }

            itensSeparacaoAtiva.forEach((item) => {
                const prodCodigo = item.produto_codigo || item.pro_orca_id || "-";
                const prodDescricao = item.produto_descricao || "Produto sem descrição";
                const unidade = item.unidade || "UN";
                const qtdOrcada = parseFloat(item.quantidade_orcada || 0);
                const qtdSep = parseFloat(item.qtde_separada || 0);
                const qtdEfetiva = parseInt(item.qtde_separada_efetiva || 0, 10);

                let tdEfetiva = '';
                if (isAL || isL) {
                    tdEfetiva = `<td class="text-center font-weight-bold text-success bg-light" style="font-size: 1.05rem;">${qtdEfetiva}</td>`;
                }

                // Tabela para Desktop
                const row = `
                    <tr>
                        <td class="text-center font-weight-bold text-dark">${prodCodigo}</td>
                        <td>${prodDescricao}</td>
                        <td class="text-center font-weight-bold">${qtdOrcada}</td>
                        <td class="text-center font-weight-bold text-primary">${qtdSep}</td>
                        ${tdEfetiva}
                    </tr>
                `;
                tbody.append(row);

                // Card para Mobile
                let cardEfetivaMobile = '';
                if (isAL || isL) {
                    cardEfetivaMobile = `
                        <div class="col-4 border-left">
                            <small class="text-muted d-block">Qtd. Efetiva</small>
                            <strong class="text-success font-weight-bold" style="font-size: 1.05rem;">${qtdEfetiva}</strong>
                        </div>
                    `;
                }

                const cardModal = `
                    <div class="card-produto-item">
                        <div class="card-produto-item-header d-flex justify-content-between align-items-center">
                            <span class="badge badge-secondary">Cód: ${prodCodigo}</span>
                            <span class="badge badge-light border">${unidade}</span>
                        </div>
                        <div class="card-produto-item-body">
                            <div class="font-weight-bold text-dark mb-2">${prodDescricao}</div>
                            <div class="row text-center pt-2 border-top">
                                <div class="col-${(isAL || isL) ? '4' : '6'} border-right">
                                    <small class="text-muted d-block">Qtd. Orçada</small>
                                    <strong class="text-dark">${qtdOrcada}</strong>
                                </div>
                                <div class="col-${(isAL || isL) ? '4' : '6'}">
                                    <small class="text-muted d-block">Qtd. Separada</small>
                                    <strong class="text-primary font-weight-bold" style="font-size: 1.05rem;">${qtdSep}</strong>
                                </div>
                                ${cardEfetivaMobile}
                            </div>
                        </div>
                    </div>
                `;
                containerCards.append(cardModal);
            });
        })
        .catch((error) => {
            console.error("Erro ao obter itens do modal:", error);
            tbody.html('<tr><td colspan="5" class="text-center py-3 text-danger">Erro ao carregar produtos.</td></tr>');
            containerCards.html('<div class="text-center py-3 text-danger">Erro ao carregar produtos.</div>');
        });
}

// Ao clicar em "Liberar" no modal
$(document).on("click", "#btnLiberarModal", function () {
    if (!separacaoAtiva) return;

    Swal.fire({
        title: "Liberar Separação?",
        html: `Deseja liberar a separação do Pedido <b>#${separacaoAtiva.orcamento_id}</b> (Sequência <b>${separacaoAtiva.sequencia}</b>)?<br><br><span class="text-muted small">• A situação mudará para <b>Liberado (L)</b>.<br>• A quantidade separada será atualizada com o valor da quantidade efetiva.</span>`,
        icon: "question",
        showCancelButton: true,
        confirmButtonColor: "#28a745",
        cancelButtonColor: "#6c757d",
        confirmButtonText: '<i class="fas fa-check-circle mr-1"></i> Sim, Liberar',
        cancelButtonText: 'Cancelar'
    }).then((result) => {
        if (result.isConfirmed) {
            Swal.fire({
                title: "Liberando separação...",
                text: "Por favor, aguarde.",
                allowOutsideClick: false,
                didOpen: () => { Swal.showLoading(); }
            });

            api_post("/movimento_pro_orca/liberar", JSON.stringify({
                orcamento_id: separacaoAtiva.orcamento_id,
                sequencia: separacaoAtiva.sequencia
            }))
            .then((resp) => {
                $("#modalProdutosSeparacao").modal("hide");

                Swal.fire({
                    title: "Sucesso!",
                    text: resp.message || "Separação liberada com sucesso!",
                    icon: "success",
                    timer: 2000,
                    showConfirmButton: false
                });

                carregarSeparacoesPendentes();
            })
            .catch((err) => {
                console.error("Erro ao liberar separação:", err);
                Swal.fire({
                    title: "Erro ao Liberar",
                    text: err.message || "Ocorreu um erro ao liberar a separação.",
                    icon: "error"
                });
            });
        }
    });
});

// Ao clicar em "Cancelar Liberação" no modal
$(document).on("click", "#btnCancelarLiberacaoModal", function () {
    if (!separacaoAtiva) return;

    Swal.fire({
        title: "Cancelar Liberação?",
        html: `Deseja cancelar a liberação da separação do Pedido <b>#${separacaoAtiva.orcamento_id}</b> (Sequência <b>${separacaoAtiva.sequencia}</b>)?<br><br><span class="text-muted small">• A situação retornará para <b>Aguardando Liberação (AL)</b>.</span>`,
        icon: "warning",
        showCancelButton: true,
        confirmButtonColor: "#ffc107",
        cancelButtonColor: "#6c757d",
        confirmButtonText: '<i class="fas fa-undo mr-1"></i> Sim, Cancelar Liberação',
        cancelButtonText: 'Voltar'
    }).then((result) => {
        if (result.isConfirmed) {
            Swal.fire({
                title: "Cancelando liberação...",
                text: "Por favor, aguarde.",
                allowOutsideClick: false,
                didOpen: () => { Swal.showLoading(); }
            });

            api_post("/movimento_pro_orca/cancelar-liberacao", JSON.stringify({
                orcamento_id: separacaoAtiva.orcamento_id,
                sequencia: separacaoAtiva.sequencia
            }))
            .then((resp) => {
                $("#modalProdutosSeparacao").modal("hide");

                Swal.fire({
                    title: "Liberação Cancelada!",
                    text: resp.message || "A liberação foi cancelada com sucesso.",
                    icon: "success",
                    timer: 2000,
                    showConfirmButton: false
                });

                carregarSeparacoesPendentes();
            })
            .catch((err) => {
                console.error("Erro ao cancelar liberação:", err);
                Swal.fire({
                    title: "Erro ao Cancelar",
                    text: err.message || "Ocorreu um erro ao cancelar a liberação.",
                    icon: "error"
                });
            });
        }
    });
});

// Ao clicar em "Iniciar Separação", fecha o modal e abre a tela de conferência e fotos em modo normal
$(document).on("click", "#btnIniciarSeparacaoModal", function () {
    if (!separacaoAtiva || itensSeparacaoAtiva.length === 0) {
        Swal.fire({
            title: "Atenção",
            text: "Não há itens para iniciar a separação nesta sequência.",
            icon: "warning"
        });
        return;
    }

    $("#modalProdutosSeparacao").modal("hide");
    exibirTelaConferenciaEFotos(separacaoAtiva, itensSeparacaoAtiva, false);
});

// Ao clicar em "Detalhes", fecha o modal e abre a tela de conferência em modo somente leitura com histórico
$(document).on("click", "#btnDetalhesModal", function () {
    if (!separacaoAtiva || itensSeparacaoAtiva.length === 0) return;

    $("#modalProdutosSeparacao").modal("hide");
    const modoLeitura = (separacaoAtiva.situacao === 'L' && parseInt(separacaoAtiva.nota_id || 0, 10) > 0);
    exibirTelaConferenciaEFotos(separacaoAtiva, itensSeparacaoAtiva, modoLeitura);
});

// Alterna da lista para a tela de conferência e histórico
function exibirTelaConferenciaEFotos(sep, itens, modoLeitura = false) {
    modoLeituraAtivo = Boolean(modoLeitura);

    $("#cardListaPendentes").addClass("d-none");
    $("#cardConferenciaSeparacao").removeClass("d-none");

    $("#badgeDetalheOrcamento").text(`Orçamento #${sep.orcamento_id}`);
    $("#badgeDetalheSequencia").text(`Sequência ${sep.sequencia}`);
    const vendTxt = sep.vendedor_nome ? (sep.vendedor_codigo ? `${sep.vendedor_codigo} - ${sep.vendedor_nome}` : sep.vendedor_nome) : '-';
    $("#detalhePedidoInfo").text(`Vendedor: ${vendTxt} | ID Interna: ${sep.id_interna || '-'}`);
    $("#detalheSeqNumero").text(sep.sequencia);
    $("#detalheDataPedido").text((sep.data_cadastro || sep.data_pedido) ? moment(sep.data_cadastro || sep.data_pedido).format("DD/MM/YYYY") : "-");
    $("#detalheDataRegistro").text(sep.data_registro ? moment(sep.data_registro).format("DD/MM/YYYY HH:mm") : "-");

    // Ajusta visual conforme modo leitura ou edição
    if (modoLeituraAtivo) {
        $("#alertaModoLeitura").removeClass("d-none");
        $("#footerConferenciaAcoes").addClass("d-none");
        $("#btnAdicionarFotos").addClass("d-none");
        $("#dropAreaFotos").addClass("d-none");
        $("#footerFotosAcoes").addClass("d-none");
    } else {
        $("#alertaModoLeitura").addClass("d-none");
        $("#footerConferenciaAcoes").removeClass("d-none");
        $("#btnAdicionarFotos").removeClass("d-none");
        $("#dropAreaFotos").removeClass("d-none");
        $("#footerFotosAcoes").removeClass("d-none");
    }

    renderizarTabelaConferencia(itens, modoLeituraAtivo);
    carregarFotosSeparacao(sep.orcamento_id, sep.sequencia);
    carregarHistoricoSeparacao(sep.orcamento_id, sep.sequencia);
}

// Botão voltar para a lista
$(document).on("click", "#btnVoltarLista", function () {
    $("#cardConferenciaSeparacao").addClass("d-none");
    $("#cardListaPendentes").removeClass("d-none");
    carregarSeparacoesPendentes();
});

// Renderiza produtos na tela com o campo de quantidade efetiva (menor ou igual que qtde_separada)
function renderizarTabelaConferencia(itens, modoLeitura = false) {
    const tbody = $("#tbodyItensConferencia");
    const containerCards = $("#containerCardsItensConferencia");
    tbody.empty();
    containerCards.empty();

    itens.forEach((item, index) => {
        const prodCodigo = item.produto_codigo || item.pro_orca_id || "-";
        const prodDescricao = item.produto_descricao || "Produto sem descrição";
        const unidade = item.unidade || "UN";
        const qtdSep = Math.floor(parseFloat(item.qtde_separada || 0));

        // Se já tiver qtde_separada_efetiva salva e > 0, inicializa com ela, senão com qtdSep (sempre número inteiro)
        const qtdEfetivaSalva = parseInt(item.qtde_separada_efetiva || 0, 10);
        const valorInicial = (qtdEfetivaSalva > 0) ? qtdEfetivaSalva : qtdSep;

        const disabledAttr = modoLeitura ? 'disabled="disabled" readonly="readonly"' : '';
        const helpText = modoLeitura ? '<i class="fas fa-lock mr-1"></i> Modo de visualização somente leitura' : `Número inteiro (Máx: ${qtdSep})`;

        // Versão Desktop (Linha da Tabela)
        const row = `
            <tr data-movimento-id="${item.movimento_id}" data-max="${qtdSep}">
                <td class="text-center font-weight-bold text-dark align-middle">${prodCodigo}</td>
                <td class="align-middle">
                    <strong>${prodDescricao}</strong>
                </td>
                <td class="text-center align-middle">${unidade}</td>
                <td class="text-center align-middle font-weight-bold text-primary" style="font-size: 1.1rem;">
                    ${qtdSep}
                </td>
                <td class="text-center align-middle">
                    <div class="input-group" style="max-width: 220px; margin: 0 auto;">
                        <input type="number" 
                               step="1" 
                               min="0" 
                               max="${qtdSep}" 
                               class="form-control text-center font-weight-bold input-qtde-efetiva" 
                               value="${valorInicial}" 
                               data-max="${qtdSep}" 
                               data-movimento-id="${item.movimento_id}"
                               inputmode="numeric"
                               onkeypress="return event.charCode >= 48 && event.charCode <= 57"
                               ${disabledAttr}>
                        <div class="input-group-append">
                            <span class="input-group-text small">Máx: ${qtdSep}</span>
                        </div>
                    </div>
                    <small class="text-muted d-block mt-1">${helpText}</small>
                </td>
            </tr>
        `;
        tbody.append(row);

        // Versão Mobile (Card de Produto)
        const cardConferencia = `
            <div class="card-produto-item" data-movimento-id="${item.movimento_id}">
                <div class="card-produto-item-header d-flex justify-content-between align-items-center">
                    <div>
                        <span class="badge badge-secondary mr-1">Cód: ${prodCodigo}</span>
                        <span class="badge badge-light border">${unidade}</span>
                    </div>
                    <span class="badge badge-primary px-2 py-1 font-weight-bold">
                        Qtd. Separada: ${qtdSep}
                    </span>
                </div>
                <div class="card-produto-item-body">
                    <div class="font-weight-bold text-dark mb-3">${prodDescricao}</div>
                    
                    <div class="bg-light p-3 rounded border">
                        <label class="small font-weight-bold text-secondary mb-1">
                            <i class="fas fa-edit mr-1"></i> Quantidade Efetiva (Inteiro) <span class="text-danger">*</span>
                        </label>
                        <div class="input-group">
                            <input type="number" 
                                   step="1" 
                                   min="0" 
                                   max="${qtdSep}" 
                                   class="form-control text-center font-weight-bold input-qtde-efetiva" 
                                   value="${valorInicial}" 
                                   data-max="${qtdSep}" 
                                   data-movimento-id="${item.movimento_id}"
                                   inputmode="numeric"
                                   onkeypress="return event.charCode >= 48 && event.charCode <= 57"
                                   style="font-size: 1.1rem; height: 42px;"
                                   ${disabledAttr}>
                            <div class="input-group-append">
                                <span class="input-group-text small bg-white font-weight-bold">Máx: ${qtdSep}</span>
                            </div>
                        </div>
                        <small class="text-muted d-block mt-1">
                            ${helpText}
                        </small>
                    </div>
                </div>
            </div>
        `;
        containerCards.append(cardConferencia);
    });
}

// Validação em tempo real do campo de quantidade separada efetiva com sincronização mobile/desktop (número inteiro)
$(document).on("input change", ".input-qtde-efetiva", function () {
    const movId = $(this).data("movimento-id");
    const max = parseInt($(this).data("max"), 10) || 0;
    let digitado = parseInt($(this).val(), 10);

    if (isNaN(digitado) || digitado < 0) {
        digitado = 0;
    }

    if (digitado > max) {
        digitado = max;
        Swal.fire({
            title: "Quantidade Inválida",
            text: `A quantidade separada efetiva deve ser um número inteiro e não pode ser maior que ${max}.`,
            icon: "warning",
            timer: 2000,
            showConfirmButton: false
        });
    }

    $(this).val(digitado);

    // Sincroniza qualquer outro input com o mesmo movimento_id (mobile e desktop)
    $(`.input-qtde-efetiva[data-movimento-id="${movId}"]`).not(this).val(digitado);
});



// Carrega e renderiza o histórico da separação
function carregarHistoricoSeparacao(orcamentoId, sequencia) {
    const tbody = $("#tbodyHistoricoSeparacao");
    tbody.html('<tr><td colspan="5" class="text-center py-3 text-muted"><i class="fas fa-spinner fa-spin mr-1"></i> Carregando histórico...</td></tr>');

    api_get(`/movimento_pro_orca/historico/${orcamentoId}/${sequencia}`)
        .then((historico) => {
            const lista = Array.isArray(historico) ? historico : [];
            tbody.empty();

            if (lista.length === 0) {
                tbody.html('<tr><td colspan="5" class="text-center py-3 text-muted"><i class="fas fa-info-circle mr-1"></i> Nenhum histórico registrado até o momento.</td></tr>');
                return;
            }

            lista.forEach((h) => {
                const dataFormatada = h.data_registro ? moment(h.data_registro).format("DD/MM/YYYY HH:mm:ss") : "-";
                const usuario = h.usuario_nome || ("Usuário #" + h.usuario_id);

                let acaoBadge = `<span class="badge badge-secondary px-2 py-1 font-weight-bold">${h.acao}</span>`;
                if (h.acao === 'CRIACAO') {
                    acaoBadge = '<span class="badge badge-primary px-2 py-1 font-weight-bold"><i class="fas fa-plus-circle mr-1"></i> Criação</span>';
                } else if (h.acao === 'CONFERENCIA') {
                    acaoBadge = '<span class="badge badge-info px-2 py-1 font-weight-bold"><i class="fas fa-clipboard-check mr-1"></i> Conferência</span>';
                } else if (h.acao === 'LIBERACAO') {
                    acaoBadge = '<span class="badge badge-success px-2 py-1 font-weight-bold"><i class="fas fa-check-circle mr-1"></i> Liberação</span>';
                } else if (h.acao === 'CANCELAMENTO_LIBERACAO') {
                    acaoBadge = '<span class="badge badge-warning text-dark px-2 py-1 font-weight-bold"><i class="fas fa-undo mr-1"></i> Liberação Cancelada</span>';
                }

                let situacaoTexto = '-';
                if (h.situacao_nova) {
                    const badgeNova = formatarBadgeSituacao(h.situacao_nova, 0);
                    if (h.situacao_anterior && h.situacao_anterior !== h.situacao_nova) {
                        const badgeAnterior = formatarBadgeSituacao(h.situacao_anterior, 0);
                        situacaoTexto = `
                            <div class="d-inline-flex align-items-center justify-content-center text-nowrap" style="gap: 4px;">
                                ${badgeAnterior}
                                <span class="text-primary font-weight-bold mx-2" style="font-size: 1.15rem; line-height: 1;" title="Alterado para">
                                    <i class="fas fa-long-arrow-alt-right"></i>
                                </span>
                                ${badgeNova}
                            </div>
                        `;
                    } else {
                        situacaoTexto = badgeNova;
                    }
                }

                const row = `
                    <tr>
                        <td class="text-center text-muted small font-weight-bold align-middle">${dataFormatada}</td>
                        <td class="font-weight-bold text-dark align-middle"><i class="fas fa-user-circle mr-1 text-secondary"></i> ${usuario}</td>
                        <td class="text-center align-middle">${acaoBadge}</td>
                        <td class="text-center align-middle" style="white-space: nowrap;">${situacaoTexto}</td>
                        <td class="text-secondary small align-middle">${h.descricao || '-'}</td>
                    </tr>
                `;
                tbody.append(row);
            });
        })
        .catch((err) => {
            console.error("Erro ao carregar histórico da separação:", err);
            tbody.html('<tr><td colspan="5" class="text-center py-3 text-muted">Não foi possível carregar o histórico.</td></tr>');
        });
}

// ==========================================
// SEÇÃO DE FOTOS DA SEPARAÇÃO (IDÊNTICO À EXPEDIÇÃO)
// ==========================================

function carregarFotosSeparacao(orcamentoId, sequencia) {
    fotosExistentes = [];
    fotosAdicionar = [];
    fotosRemover = [];

    const container = $("#containerFotosPreview");
    container.html('<div class="col-12 text-center py-3 text-muted"><i class="fas fa-spinner fa-spin mr-1"></i> Carregando fotos da separação...</div>');

    api_get(`/fotos_separacao?orcamento_id=${orcamentoId}&sequencia=${sequencia}`)
        .then((resp) => {
            fotosExistentes = (resp && resp.data && Array.isArray(resp.data)) ? resp.data : [];
            renderizarContainerFotos();
        })
        .catch((err) => {
            console.error("Erro ao buscar fotos de separação:", err);
            container.html('<div class="col-12 text-center py-3 text-muted">Nenhuma foto salva para esta separação.</div>');
        });
}

function renderizarContainerFotos() {
    const container = $("#containerFotosPreview");
    container.empty();

    const todasFotos = [
        ...fotosExistentes.map(f => ({ ...f, tipo: "existente" })),
        ...fotosAdicionar.map((f, idx) => ({ ...f, tipo: "nova", indexNovo: idx }))
    ];

    if (todasFotos.length === 0) {
        container.html('<div class="col-12 text-center py-3 text-muted">Nenhuma foto cadastrada.</div>');
        return;
    }

    todasFotos.forEach((foto) => {
        const col = document.createElement("div");
        col.className = "col-md-3 col-sm-4 col-6 mb-3";

        const badgeStatus = foto.tipo === "existente"
            ? '<small class="text-success d-block"><i class="fas fa-check-circle mr-1"></i>Salva no servidor</small>'
            : '<small class="text-warning font-weight-bold d-block"><i class="fas fa-clock mr-1"></i>Aguardando salvar</small>';

        const btnDelHtml = modoLeituraAtivo ? '' : `
            <button type="button" class="btn btn-danger btn-sm btn-del-foto" data-tipo="${foto.tipo}" data-codigo="${foto.codigo || ''}" data-index="${foto.indexNovo || ''}" title="Remover Foto">
                <i class="fas fa-trash-alt"></i>
            </button>
        `;

        col.innerHTML = `
            <div class="card h-100 shadow-sm border">
                <div class="foto-card-thumb">
                    <img src="${foto.imagem_base64 || ''}" class="btn-visualizar-foto" alt="${foto.nome_arquivo || ''}">
                    ${btnDelHtml}
                </div>
                <div class="card-body p-2">
                    <small class="text-truncate d-block font-weight-bold text-dark" title="${foto.nome_arquivo || ''}">
                        ${foto.nome_arquivo || 'foto'}
                    </small>
                    ${badgeStatus}
                </div>
            </div>
        `;
        container.append(col);
    });
}

// Configuração dos eventos de upload, drag/drop e visualização
function configurarEventosFotos() {
    const dropArea = document.getElementById("dropAreaFotos");
    const inputFotos = document.getElementById("inputFotosSeparacao");
    const btnAdicionar = document.getElementById("btnAdicionarFotos");

    if (btnAdicionar && inputFotos) {
        btnAdicionar.addEventListener("click", () => inputFotos.click());
    }

    if (dropArea && inputFotos) {
        dropArea.addEventListener("click", () => inputFotos.click());

        ["dragenter", "dragover", "dragleave", "drop"].forEach(eventName => {
            dropArea.addEventListener(eventName, (e) => {
                e.preventDefault();
                e.stopPropagation();
            }, false);
        });

        ["dragenter", "dragover"].forEach(eventName => {
            dropArea.addEventListener(eventName, () => {
                dropArea.classList.add("border-primary");
                dropArea.style.backgroundColor = "#eef5fc";
            }, false);
        });

        ["dragleave", "drop"].forEach(eventName => {
            dropArea.addEventListener(eventName, () => {
                dropArea.classList.remove("border-primary");
                dropArea.style.backgroundColor = "#fafbfc";
            }, false);
        });

        dropArea.addEventListener("drop", (e) => {
            const files = e.dataTransfer.files;
            processarArquivosFotos(files);
        });

        inputFotos.addEventListener("change", (e) => {
            processarArquivosFotos(e.target.files);
        });
    }
}

function processarArquivosFotos(files) {
    if (!files || files.length === 0) return;

    Array.from(files).forEach((file) => {
        if (!file.type.match("image.*")) {
            Swal.fire({
                title: "Arquivo Inválido",
                text: "Por favor, selecione apenas arquivos de imagem.",
                icon: "warning"
            });
            return;
        }

        const reader = new FileReader();
        reader.onload = function (e) {
            const base64 = e.target.result;
            const timestamp = Date.now();
            const random = Math.random().toString(36).substring(2, 7);
            const ext = (file.name.split(".").pop() || "jpg").toLowerCase();
            const orcId = separacaoAtiva ? separacaoAtiva.orcamento_id : "0";
            const seq = separacaoAtiva ? separacaoAtiva.sequencia : "1";
            const nomeUnico = `separacao_${orcId}_seq${seq}_${timestamp}_${random}.${ext}`;

            // Pega o id do primeiro registro de movimento_pro_orca desta separação
            const primeiroMovId = (itensSeparacaoAtiva.length > 0) ? itensSeparacaoAtiva[0].movimento_id : 0;

            fotosAdicionar.push({
                orcamento_id: orcId,
                sequencia: seq,
                movimento_pro_orca_id: primeiroMovId,
                nome_arquivo: nomeUnico,
                imagem_base64: base64
            });

            renderizarContainerFotos();
        };
        reader.readAsDataURL(file);
    });
}

// Remover foto
$(document).on("click", ".btn-del-foto", function () {
    const tipo = $(this).data("tipo");

    if (tipo === "existente") {
        const codigo = $(this).data("codigo");
        Swal.fire({
            title: "Remover Foto?",
            text: "A foto será excluída ao confirmar as alterações.",
            icon: "warning",
            showCancelButton: true,
            confirmButtonText: "Sim, remover",
            cancelButtonText: "Cancelar"
        }).then((result) => {
            if (result.isConfirmed) {
                fotosRemover.push(codigo);
                fotosExistentes = fotosExistentes.filter(f => f.codigo != codigo);
                renderizarContainerFotos();
            }
        });
    } else {
        const index = $(this).data("index");
        fotosAdicionar.splice(index, 1);
        renderizarContainerFotos();
    }
});

// Salvar quantidades efetivas e fotos juntos (botão único) e retornar para a listagem
$(document).on("click", "#btnSalvarFotosSeparacao, #btnSalvarQtdeEfetiva", async function () {
    if (!separacaoAtiva) return;

    // 1. Validação dos itens de quantidade efetiva (sempre número inteiro)
    let erroValidacao = false;
    let mensagemErro = "";
    const mapItens = new Map();

    $(".input-qtde-efetiva").each(function () {
        const movId = $(this).data("movimento-id");
        if (!mapItens.has(movId)) {
            const max = parseInt($(this).data("max"), 10) || 0;
            const rawVal = $(this).val();
            const val = parseInt(rawVal, 10);

            if (isNaN(val) || val < 0) {
                erroValidacao = true;
                mensagemErro = "A quantidade informada deve ser um número inteiro válido maior ou igual a zero.";
            } else if (val > max) {
                erroValidacao = true;
                mensagemErro = `A quantidade informada não pode ser maior que a quantidade original (${max}).`;
            }

            mapItens.set(movId, {
                movimento_id: movId,
                qtde_separada_efetiva: isNaN(val) ? 0 : val
            });
        }
    });

    if (erroValidacao) {
        Swal.fire({
            title: "Atenção",
            text: mensagemErro || "Há produtos com quantidade informada inválida!",
            icon: "error"
        });
        return;
    }

    const itensPayload = Array.from(mapItens.values());
    if (itensPayload.length === 0) {
        Swal.fire({
            title: "Atenção",
            text: "Nenhum produto encontrado para salvar.",
            icon: "info"
        });
        return;
    }

    const btn = $("#btnSalvarFotosSeparacao");
    const htmlOriginal = btn.html();
    btn.prop("disabled", true).html('<i class="fas fa-spinner fa-spin mr-1"></i> Salvando...');

    Swal.fire({
        title: "Salvando separação e fotos...",
        html: "Por favor, aguarde enquanto as quantidades e fotos são gravadas.",
        allowOutsideClick: false,
        didOpen: () => { Swal.showLoading(); }
    });

    try {
        // 1. Grava as quantidades efetivas
        const payload = {
            orcamento_id: separacaoAtiva.orcamento_id,
            sequencia: separacaoAtiva.sequencia,
            itens: itensPayload
        };
        await api_post("/movimento_pro_orca/separacao-efetiva", JSON.stringify(payload));

        // 2. Grava novas fotos se houver
        if (fotosAdicionar.length > 0) {
            await api_post("/fotos_separacao", JSON.stringify(fotosAdicionar));
        }

        // 3. Exclui fotos marcadas se houver
        for (const codigo of fotosRemover) {
            await api_delete(`/fotos_separacao/${codigo}`);
        }

        // Limpa estado local de fotos
        fotosAdicionar = [];
        fotosRemover = [];

        Swal.fire({
            title: "Sucesso!",
            text: "Separação e fotos salvas com sucesso. Situação alterada para Aguardando Liberação.",
            icon: "success",
            timer: 2000,
            showConfirmButton: false
        });

        // Retorna diretamente para a listagem
        $("#cardConferenciaSeparacao").addClass("d-none");
        $("#cardListaPendentes").removeClass("d-none");
        carregarSeparacoesPendentes();

    } catch (err) {
        console.error("Erro ao salvar separação e fotos:", err);
        Swal.fire({
            title: "Erro ao Salvar",
            text: err.message || "Ocorreu um erro ao salvar as alterações da separação.",
            icon: "error"
        });
    } finally {
        btn.prop("disabled", false).html(htmlOriginal);
    }
});

// Botão secundário de voltar para a lista
$(document).on("click", "#btnVoltarListaSecundario", function () {
    $("#cardConferenciaSeparacao").addClass("d-none");
    $("#cardListaPendentes").removeClass("d-none");
    carregarSeparacoesPendentes();
});

// Visualizador de foto em tamanho grande
$(document).on("click", ".btn-visualizar-foto", function () {
    const src = $(this).attr("src");
    if (!src) return;

    $("#imgFullSeparacao").attr("src", src);
    $("#imgViewerSeparacao").fadeIn(200).css("display", "flex");
});

$(document).on("click", "#closeViewerSeparacao, #imgViewerSeparacao", function (e) {
    if (e.target.id === "imgViewerSeparacao" || e.target.id === "closeViewerSeparacao") {
        $("#imgViewerSeparacao").fadeOut(200);
    }
});

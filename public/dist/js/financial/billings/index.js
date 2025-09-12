import { datatable_html_faturamentos, datatable_faturamentos } from "./utils/datatable.js";
import { filters } from "../../helpers/filters.js";
import { Transmitir } from "./transmitir.js";
import { api_get } from "../../helpers/api/get.js";

var dataTable;
var isMobile = window.matchMedia("(max-width: 768px)").matches;
var currentPage = 1;
var totalPages = 1;
var totalRecords = 0;
var limitPerPage = 10; // 10 registros por página para mobile

$(document).ready(function() {
    if (isMobile) {
        // Renderizar cards para mobile
        $("#cards-list-faturamentos").html('<div class="text-center py-4"><i class="fas fa-spinner fa-spin"></i> Carregando...</div>');
        loadMobileData(1);
    } else {
        // Renderizar tabela para desktop
        $("#datatable-list-faturamentos").html(datatable_html_faturamentos());
        dataTable = datatable_faturamentos();
        filters(dataTable, '/faturamentos/');
    }
    
    // Ajustar ao redimensionar a janela
    $(window).resize(function() {
        var newIsMobile = window.matchMedia("(max-width: 768px)").matches;
        if (newIsMobile !== isMobile) {
            isMobile = newIsMobile;
            location.reload();
        }
    });
    
    // Carrega as filiais quando o modal é aberto
    $('#modalFiltroList').on('show.bs.modal', function() {
        loadFiliais();
    });
    
    // Evento quando uma filial é selecionada
    $('select[name="filial"]').on('change', function() {
        const codigoFilial = $(this).val();
        loadSeries(codigoFilial);
    });
    
    // Evento do botão Buscar
    $('#btnBuscar').on('click', function() {
        if (isMobile) {
            loadMobileData(1);
        } else {
            applyFilters();
        }
    });
    
    // Evento do botão Limpar
    $('#btnLimparBusca').on('click', function() {
        if (isMobile) {
            clearFilters();
            loadMobileData(1);
        } else {
            clearFilters();
        }
    });
});

// Função para carregar dados no formato mobile com paginação
function loadMobileData(page = 1) {
    const filial = $('select[name="filial"]').val();
    const serie = $('select[name="serie"]').val();
    const cli_for = $('input[name="cli_for"]').val();
    const situacao_nfe = $('select[name="situacao_nfe"]').val();
    const data_inicial = $('input[name="data_inicial"]').val();
    const data_final = $('input[name="data_final"]').val();
    const qtxt = $('input[name="qtxt"]').val();
    
    var params_get = { 
        offset: (page - 1) * limitPerPage,
        limit: limitPerPage,
        texto: qtxt,
        filial: filial,
        serie: serie,
        cli_for: cli_for,
        situacao_nfe: situacao_nfe,
        data_inicial: data_inicial,
        data_final: data_final
    };

    $("#cards-list-faturamentos").html('<div class="text-center py-4"><i class="fas fa-spinner fa-spin"></i> Carregando...</div>');
    
    if ($('#mobile-pagination-container').length) {
        $('#mobile-pagination-container').html('<div class="text-center py-2"><i class="fas fa-spinner fa-spin"></i></div>');
    }
    
    api_get('/faturamentos/', params_get).then(response => {
        totalRecords = response.total;
        totalPages = Math.ceil(totalRecords / limitPerPage);
        currentPage = page;
        
        renderMobileCards(response.data, $("#cards-list-faturamentos"));
        renderMobilePagination();
    }).catch(error => {
        console.error('Erro ao carregar dados:', error);
        $("#cards-list-faturamentos").html('<div class="text-center py-4 text-danger">Erro ao carregar os dados.</div>');
        
        // Resetar paginação em caso de erro
        if ($('#mobile-pagination-container').length) {
            $('#mobile-pagination-container').html('');
        }
    });
}

// Função para renderizar a paginação mobile
function renderMobilePagination() {
    let paginationHtml = `
        <div id="mobile-pagination">
    `;
    
    // Botão anterior
    if (currentPage > 1) {
        paginationHtml += `
            <a href="javascript:void(0)" class="paginate_button" onclick="loadMobileData(${currentPage - 1})" title="Página anterior">
                <i class="fas fa-chevron-left"></i>
            </a>
        `;
    } else {
        paginationHtml += `
            <a class="paginate_button disabled" title="Página anterior">
                <i class="fas fa-chevron-left"></i>
            </a>
        `;
    }
    
    // Calcular quais números de página mostrar
    const maxVisiblePages = 5;
    let startPage = Math.max(1, currentPage - Math.floor(maxVisiblePages / 2));
    let endPage = Math.min(totalPages, startPage + maxVisiblePages - 1);
    
    // Ajustar se estiver no final
    if (endPage - startPage + 1 < maxVisiblePages) {
        startPage = Math.max(1, endPage - maxVisiblePages + 1);
    }
    
    // Botão para primeira página se necessário
    if (startPage > 1) {
        paginationHtml += `
            <a href="javascript:void(0)" class="paginate_button" onclick="loadMobileData(1)" title="Primeira página">
                1
            </a>
            ${startPage > 2 ? '<span class="paginate_ellipsis">...</span>' : ''}
        `;
    }
    
    // Números das páginas
    for (let i = startPage; i <= endPage; i++) {
        if (i === currentPage) {
            paginationHtml += `
                <a class="paginate_button current" title="Página ${i}">
                    ${i}
                </a>
            `;
        } else {
            paginationHtml += `
                <a href="javascript:void(0)" class="paginate_button" onclick="loadMobileData(${i})" title="Página ${i}">
                    ${i}
                </a>
            `;
        }
    }
    
    // Botão para última página se necessário
    if (endPage < totalPages) {
        paginationHtml += `
            ${endPage < totalPages - 1 ? '<span class="paginate_ellipsis">...</span>' : ''}
            <a href="javascript:void(0)" class="paginate_button" onclick="loadMobileData(${totalPages})" title="Última página">
                ${totalPages}
            </a>
        `;
    }
    
    // Botão próximo
    if (currentPage < totalPages) {
        paginationHtml += `
            <a href="javascript:void(0)" class="paginate_button" onclick="loadMobileData(${currentPage + 1})" title="Próxima página">
                <i class="fas fa-chevron-right"></i>
            </a>
        `;
    } else {
        paginationHtml += `
            <a class="paginate_button disabled" title="Próxima página">
                <i class="fas fa-chevron-left"></i>
            </a>
        `;
    }
    
    paginationHtml += `</div>`;
    
    // Informação do total de registros (separado da paginação)
    const infoHtml = `
        <div style="text-align: center; margin: 10px 0; color: #6c757d; font-size: 0.9rem;">
            ${totalRecords} registros encontrados
        </div>
    `;
    
    // Adicionar ou atualizar a paginação
    if ($('#mobile-pagination-container').length) {
        $('#mobile-pagination-container').html(paginationHtml + infoHtml);
    } else {
        $('#cards-list-faturamentos').after(`<div id="mobile-pagination-container">${paginationHtml}${infoHtml}</div>`);
    }
}

// Função para renderizar cards em dispositivos móveis
function renderMobileCards(data, container) {
    if (data.length === 0) {
        container.html('<div class="text-center py-4">Nenhum faturamento encontrado.</div>');
        $('#mobile-pagination-container').remove();
        return;
    }
    
    let cardsHtml = '';
    
    $.each(data, function (index, value) {
        // Determinar a classe de situação
        let situacaoClass = '';
        let situacaoText = '';
        
        switch(value.situacao_nfe) {
            case 'N':
                situacaoClass = 'nao-transmitida';
                situacaoText = 'Não Transmitida';
                break;
            case 'T':
                situacaoClass = 'transmitida';
                situacaoText = 'Transmitida (Aguardando Receita)';
                break;
            case 'R':
                situacaoClass = 'rejeitada';
                situacaoText = 'Rejeitada';
                break;
            case 'P':
                situacaoClass = 'pendente';
                situacaoText = 'Pendente de Transmissão';
                break;
            case 'A':
                situacaoClass = 'autorizada';
                situacaoText = 'Autorizada';
                break;
            case 'D':
                situacaoClass = 'denegada';
                situacaoText = 'Denegada';
                break;
            case 'C':
                situacaoClass = 'cancelada';
                situacaoText = 'Cancelada';
                break;
            default:
                situacaoClass = '';
                situacaoText = value.situacao_nfe;
        }
        
        // Formatar valores monetários
        const formatCurrency = (value) => {
            return 'R$ ' + parseFloat(value || 0).toLocaleString('pt-BR', { 
                minimumFractionDigits: 2, 
                maximumFractionDigits: 2 
            });
        };
        
        // Obter nome do cliente/fornecedor
        let nomeCliFor = '';
        if (value.cli_for === 'C' && value.cliente) {
            nomeCliFor = value.cliente.nome || value.codigo_cli_for;
        } else if (value.cli_for === 'F' && value.fornecedor) {
            nomeCliFor = value.fornecedor.razao_social || value.codigo_cli_for;
        } else {
            nomeCliFor = value.codigo_cli_for;
        }
        
        // Formatar data
        const dataFormatada = (moment(value.dt_saida_entrada).isValid()) ? 
            moment(value.dt_saida_entrada).format('DD/MM/YYYY') : "";
        
        // Construir o card
        cardsHtml += `
            <div class="card-item ${situacaoClass}">
                <div class="card-item-header bg-primary">
                    <span>${value.serie.nome} - ${value.numero_nf}</span>
                    <span class="badge" style="background-color: ${getBadgeColor(value.situacao_nfe)}">${situacaoText}</span>
                </div>
                <div class="card-item-body">
                    <div class="card-item-row">
                        <span>Empresa: ${value.filial} - ${value.serie.nome}</span>
                    </div>
                    <div class="card-item-row">
                        <span class="card-item-label">Data Entr./Saída:</span>
                        <span class="card-item-value">${dataFormatada}</span>
                    </div>
                    <div class="card-item-row">
                        <span class="card-item-label">Cliente/Fornecedor:</span>
                        <span class="card-item-value">${nomeCliFor}</span>
                    </div>
                    <div class="card-item-row">
                        <span class="card-item-label">Produtos:</span>
                        <span class="card-item-value">${formatCurrency(value.total_produtos)}</span>
                    </div>
                    <div class="card-item-row">
                        <span class="card-item-label">Serviços:</span>
                        <span class="card-item-value">${formatCurrency(value.total_servicos)}</span>
                    </div>
                    <div class="card-item-row">
                        <span class="card-item-label">Desc. Produtos:</span>
                        <span class="card-item-value">${formatCurrency(value.desc_prod)}</span>
                    </div>
                    <div class="card-item-row">
                        <span class="card-item-label">Desc. Serviços:</span>
                        <span class="card-item-value">${formatCurrency(value.desc_serv)}</span>
                    </div>
                    <div class="card-item-row">
                        <span class="card-item-label">Total:</span>
                        <span class="card-item-value"><strong>${formatCurrency(value.total_nf)}</strong></span>
                    </div>
                </div>
                <div class="card-item-actions">
                    <a href="${base_url}/financial/billings/view/${value.codigo}" class="btn btn-sm btn-default">Ver</a>
                    ${value.situacao_nfe == "N" ? 
                        `<button class="btn btn-sm btn-primary btn-transmitir-lista" data-id="${value.codigo}" data-toggle="modal" data-target="#modal-transmitir">Transmitir</button>` : 
                        ''}
                </div>
            </div>
        `;
    });
    
    container.html(cardsHtml);
    
    // Adicionar event listeners aos botões de transmitir
    $('.btn-transmitir-lista').on('click', function() {
        const nota_id = $(this).data('id');
        $('#nota_id').val(nota_id);
    });
}

// Função auxiliar para obter a cor do badge
function getBadgeColor(situacao) {
    switch(situacao) {
        case 'N': return 'inherit';
        case 'T': return '#4FD8E6';
        case 'R': return '#B0B0B0';
        case 'P': return '#FFEB3B';
        case 'A': return '#66BB6A';
        case 'D': return '#8E4A5F';
        case 'C': return '#FF8A80';
        default: return 'inherit';
    }
}

// Função para carregar as filiais
function loadFiliais() {
    api_get('/empresa/', {situacao: 'A'}).then((response) => {
        const selectFilial = $('select[name="filial"]');
        selectFilial.empty();
        selectFilial.append('<option value="">Todas</option>');
        
        response.data.forEach(empresa => {
            selectFilial.append(`<option value="${empresa.codigo}">${empresa.nome_fantasia}</option>`);
        });
    }).catch(error => {
        console.error('Erro ao carregar filiais:', error);
    });
}

// Função para carregar as séries baseadas na filial selecionada
function loadSeries(filialCodigo) {
    const params = filialCodigo ? {filial: filialCodigo} : {};
    api_get('/serie/', params).then((response) => {
        const selectSerie = $('select[name="serie"]');
        selectSerie.empty();
        selectSerie.append('<option value="">Todas</option>');
        
        response.data.forEach(serie => {
            selectSerie.append(`<option value="${serie.codigo}">${serie.nome}</option>`);
        });
    }).catch(error => {
        console.error('Erro ao carregar séries:', error);
    });
}

// Função para aplicar os filtros
function applyFilters() {
    const filial = $('select[name="filial"]').val();
    const serie = $('select[name="serie"]').val();
    const cli_for = $('input[name="cli_for"]').val();
    const situacao_nfe = $('select[name="situacao_nfe"]').val();
    const data_inicial = $('input[name="data_inicial"]').val();
    const data_final = $('input[name="data_final"]').val();
    const qtxt = $('input[name="qtxt"]').val();
    
    // Atualiza os parâmetros do DataTable
    dataTable.ajax.url('/faturamentos/?' + $.param({
        filial: filial,
        serie: serie,
        cli_for: cli_for,
        situacao_nfe: situacao_nfe,
        data_inicial: data_inicial,
        data_final: data_final,
        qtxt: qtxt
    })).load();
}

// Função para limpar os filtros
function clearFilters() {
    $('select[name="filial"]').val('');
    $('select[name="serie"]').val('');
    $('input[name="cli_for"]').val('');
    $('select[name="situacao_nfe"]').val('');
    $('input[name="data_inicial"]').val('');
    $('input[name="data_final"]').val('');
    $('input[name="qtxt"]').val('');
    
    if (isMobile) {
        // Não precisa recarregar, pois loadMobileData será chamado
    } else {
        // Recarrega o DataTable sem filtros
        dataTable.ajax.url('/faturamentos/').load();
    }
}

$('#modal-transmitir').on('shown.bs.modal', function (e) {
    var nota_id = $(e.relatedTarget).data('id');
    $('#nota_id').val(nota_id);
});

$("#transmitirButton").click(function () {
    Transmitir($('#nota_id').val());
});

// Reorganizar filtros para mobile
if (isMobile) {
    reorganizeFiltersForMobile();
}

function reorganizeFiltersForMobile() {
    // Mover a legenda para cima dos botões no mobile
    $('.card-header .legenda-status').insertBefore($('.card-header .buttons-grade'));
    
    // Adicionar botão de filtro flutuante para mobile
    $('body').append(`
        <div class="mobile-filter-btn" style="position: fixed; bottom: 20px; right: 20px; z-index: 1000;">
            <button class="btn btn-primary btn-circle btn-lg" data-toggle="modal" data-target="#modalFiltroList">
                <i class="fas fa-filter"></i>
            </button>
        </div>
    `);
    
    // Ajustar os campos do modal para mobile
    $('#modalFiltroList .row').addClass('mobile-filter-row');
}

// Tornar funções globais para acesso via onclick nos botões de paginação
window.loadMobileData = loadMobileData;
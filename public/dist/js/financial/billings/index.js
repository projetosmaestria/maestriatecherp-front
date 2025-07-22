import { datatable_html_faturamentos, datatable_faturamentos } from "./utils/datatable.js";
import { filters } from "../../helpers/filters.js";
import { Transmitir } from "./transmitir.js";
import { api_get } from "../../helpers/api/get.js";

var dataTable;

$(document).ready(function() {
    $("#datatable-list-faturamentos").html(datatable_html_faturamentos());
    dataTable = datatable_faturamentos();
    filters(dataTable, '/faturamentos/');
    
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
        applyFilters();
    });
    
    // Evento do botão Limpar
    $('#btnLimparBusca').on('click', function() {
        clearFilters();
    });
});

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
    
    // Recarrega o DataTable sem filtros
    dataTable.ajax.url('/faturamentos/').load();
}

$('#modal-transmitir').on('shown.bs.modal', function (e) {
    var nota_id = $(e.relatedTarget).data('id');
    $('#nota_id').val(nota_id);
});

$("#transmitirButton").click(function () {
    Transmitir($('#nota_id').val());
});
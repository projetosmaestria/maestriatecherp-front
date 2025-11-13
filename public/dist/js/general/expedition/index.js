import { datatable_html, datatable } from "./utils/datatable.js";
import { filters } from "../../helpers/filters.js";

var dataTable;

$(document).ready(function() {
    $("#datatable-list-expedition").html(datatable_html());
    dataTable = datatable();
    filters(dataTable, "/expedition/"); 
    
    // Adicionar evento de clique nas linhas da tabela
    $('#datatable-list-expedition').on('click', '#datatable tbody tr', function() {
        var codigo = dataTable.row(this).data()[0];
        
        window.location.href = base_url + '/general/expedition/exp_invoices/' + codigo;
    });
    
    $('#datatable-list-expedition').on('mouseenter', '#datatable tbody tr', function() {
        $(this).css('cursor', 'pointer');
    });
});
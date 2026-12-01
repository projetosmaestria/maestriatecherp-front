import { datatable_html, datatable } from "./utils/datatable.js";
import { filters } from "../../helpers/filters.js";

var dataTable;

$(document).ready(function() {
    $("#datatable-list-expedition").html(datatable_html());
    dataTable = datatable();
    filters(dataTable, "/expedition/"); 
    
    // Adicionar evento de clique nas linhas da tabela
    $('#datatable-list-expedition').on('click', 'tr td:nth-child(4)', function() {
        var codigo = $(this).closest("tr").find("td:nth-child(2)").text();
        
        window.location.href = base_url + '/general/expedition/exp_invoices/' + codigo;
    });
    
    $('#datatable-list-expedition').on('mouseenter', 'tr td:nth-child(4)', function() {
        $(this).css('cursor', 'pointer');
    });
});
import { datatable_html, datatable } from "./utils/datatable.js";
import { filters } from "../../helpers/filters.js";

var dataTable;

$(document).ready(function() {

      $("#datatable-list-receipt_type").html(datatable_html());
      dataTable = datatable();
      filters(dataTable, '/tipo_recebimento/');
      
});


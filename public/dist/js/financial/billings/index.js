import { datatable_html_faturamentos, datatable_faturamentos } from "./utils/datatable.js";
import { filters } from "../../helpers/filters.js";

var dataTable;

$(document).ready(function() {

      $("#datatable-list-faturamentos").html(datatable_html_faturamentos());
      dataTable = datatable_faturamentos();
      filters(dataTable, '/faturamentos/');
      
});

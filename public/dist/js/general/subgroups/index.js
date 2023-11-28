import { datatable_html_sub, datatable_sub } from "./utils/datatable.js";
import { filters } from "../../helpers/filters.js";

var dataTable;

$(document).ready(function() {

      $("#datatable-list-subgroup").html(datatable_html_sub());
      dataTable = datatable_sub();
      filters(dataTable, '/subgrupo/');
      
});
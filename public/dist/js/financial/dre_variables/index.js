import { datatable_html, datatable } from "./utils/datatable.js";
import { filters } from "../../helpers/filters.js";

var dataTable;

$(document).ready(function() {
      $("#datatable-list-dre_variables").html(datatable_html());
      dataTable = datatable();
      filters(dataTable, '/dre_variavel/');
});

import { datatable_html, datatable } from "./utils/datatable.js";
import { filters } from "../../helpers/filters.js";

var dataTable;

$(document).ready(function() {

      $("#datatable-list-movement_accounts").html(datatable_html());
      dataTable = datatable();
      filters(dataTable, '/contas_movimento/');
});
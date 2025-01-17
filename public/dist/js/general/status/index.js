import { datatable_html_status, datatable_status } from "./utils/datatable.js";
import { filters } from "../../helpers/filters.js";

var dataTable;

$(document).ready(function() {

      $("#datatable-list-status").html(datatable_html_status());
      dataTable = datatable_status();
      filters(dataTable, '/status/');
      
});

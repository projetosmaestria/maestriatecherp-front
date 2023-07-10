import { datatable_html_sector, datatable_sector } from "./utils/datatable.js";
import { filters } from "../../helpers/filters.js";

var dataTable;

$(document).ready(function() {

      $("#datatable-list-sectors").html(datatable_html_sector());
      dataTable = datatable_sector();
      filters(dataTable, '/setor/');
      
});
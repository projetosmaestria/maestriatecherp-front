import { datatable_html_brands, datatable_brands } from "./utils/datatable.js";
import { filters } from "../../helpers/filters.js";

var dataTable;

$(document).ready(function() {

      $("#datatable-list-brand").html(datatable_html_brands());
      dataTable = datatable_brands();
      filters(dataTable, '/marca/');
      
});


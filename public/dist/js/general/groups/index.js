import { datatable_html_groups, datatable_groups } from "./utils/datatable.js";
import { filters } from "../../helpers/filters.js";

var dataTable;

$(document).ready(function() {

      $("#datatable-list-group").html(datatable_html_groups());
      dataTable = datatable_groups();
      filters(dataTable, '/grupo/');
      
});


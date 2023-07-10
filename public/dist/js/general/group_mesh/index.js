import { datatable_html, datatable } from "./utils/datatable.js";
import { filters } from "../../helpers/filters.js";

var dataTable;

$(document).ready(function() {

      $("#datatable-list-group_mesh").html(datatable_html());
      dataTable = datatable();
      filters(dataTable, '/rede_grupo/');
      
});
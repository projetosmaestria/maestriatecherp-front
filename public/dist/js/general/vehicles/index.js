import { datatable_html_vehicles, datatable_vehicles } from "./utils/datatable.js";
import { filters } from "../../helpers/filters.js";

var dataTable;

$(document).ready(function() {

      $("#datatable-list-vehicles").html(datatable_html_vehicles());
      dataTable = datatable_vehicles();
      filters(dataTable, '/veiculos/');
      
});

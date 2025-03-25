import { datatable_html_vehicles_brands, datatable_vehicles_brands } from "./utils/datatable.js";
import { filters } from "../../helpers/filters.js";

var dataTable;

$(document).ready(function() {

      $("#datatable-list-vehicles_brands").html(datatable_html_vehicles_brands());
      dataTable = datatable_vehicles_brands();
      filters(dataTable, '/marca_veic/');
      
});


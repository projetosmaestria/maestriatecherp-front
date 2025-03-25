import { datatable_html_vehicles_models, datatable } from "./utils/datatable.js";
import { filters } from "../../helpers/filters.js";

var dataTable;

$(document).ready(function() {

      $("#datatable-list-vehicles_models").html(datatable_html_vehicles_models());
      dataTable = datatable(false, "#datatable-vehicles_models");
      filters(dataTable, '/modelo_veic/');
      
});


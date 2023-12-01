import { datatable_html_unids, datatable_unids } from "./utils/datatable.js";
import { filters } from "../../helpers/filters.js";

var dataTable;

$(document).ready(function() {

      $("#datatable-list-unit_measurement").html(datatable_html_unids());
      dataTable = datatable_unids();
      filters(dataTable, '/unidade_medida/');
      
});


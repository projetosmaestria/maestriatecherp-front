import { datatable_html_model_device, datatable } from "./utils/datatable.js";
import { filters } from "../../helpers/filters.js";

var dataTable;

$(document).ready(function() {
      $("#datatable-list-model_device").html(datatable_html_model_device());
      dataTable = datatable(false, "#datatable-model_device");

      filters(dataTable, '/dispositivo_model/');
});
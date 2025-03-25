import { datatable_html_device, datatable} from "./utils/datatable.js";
import { filters } from "../../helpers/filters.js";

var dataTable;

$(document).ready(function() {

      $("#datatable-device").html(datatable_html_device());
      dataTable = datatable();
      filters(dataTable, '/device/');
      
});

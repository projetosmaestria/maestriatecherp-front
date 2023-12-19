import { datatable_html_subs, datatable_subs } from "./utils/datatable.js";
import { filters } from "../../helpers/filters.js";

var dataTable;

$(document).ready(function() {

      $("#datatable-list-subgroup").html(datatable_html_subs());
      dataTable = datatable_subs();
      filters(dataTable, '/subgrupo/');
      
});
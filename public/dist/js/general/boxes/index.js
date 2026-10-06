import { datatable_html_boxes, datatable_boxes } from "./utils/datatable.js";
import { filters } from "../../helpers/filters.js";

var dataTable;

$(document).ready(function() {
      $("#datatable-list-box").html(datatable_html_boxes());
      dataTable = datatable_boxes();
      filters(dataTable, '/caixa_carrinho/');
});

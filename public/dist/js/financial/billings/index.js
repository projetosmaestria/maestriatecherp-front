import { datatable_html_faturamentos, datatable_faturamentos } from "./utils/datatable.js";
import { filters } from "../../helpers/filters.js";
import { Transmitir } from "./transmitir.js";

var dataTable;

$(document).ready(function() {
      $("#datatable-list-faturamentos").html(datatable_html_faturamentos());
      dataTable = datatable_faturamentos();
      filters(dataTable, '/faturamentos/');
});

$('#modal-transmitir').on('shown.bs.modal', function (e) {
      var nota_id = $(e.relatedTarget).data('id');
      $('#nota_id').val(nota_id);
});

$("#transmitirButton").click(function () {
  Transmitir($('#nota_id').val());
});

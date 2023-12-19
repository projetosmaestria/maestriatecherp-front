import { datatable_html_tax_class, datatable_tax_class } from "../../tax_class/utils/datatable.js";

$(function () {
  
  $(".content-wrapper").append(datatable_html_tax_class(true));

});

$( "#class_fiscal" ).focus(function() {
  getClassFiscal();
});
$( "#btn-get-class_fiscal" ).click(function() {
  getClassFiscal();
});

function getClassFiscal() {
  $( "#modal-dt-tax_class" ).modal( "show" );

  if ( ! $.fn.DataTable.isDataTable( '#datatable-tax_class' ) ) {
    var dt_class_fiscal = datatable_tax_class(true);
  } else {
    var dt_class_fiscal = $("#datatable-tax_class").DataTable();
  }

  $('#modal-dt-tax_class').find('#datatable-tax_class tbody').on('click', 'tr', function () {
        $("input[name='class_fiscal_id']").val(dt_class_fiscal.row( this ).data()[0]);
        $("input[name='class_fiscal']").val(dt_class_fiscal.row( this ).data()[0] + " - " + dt_class_fiscal.row( this ).data()[1] + " - " + dt_class_fiscal.row( this ).data()[3]);
        $( "#modal-dt-tax_class" ).modal( "hide" );
  });
}
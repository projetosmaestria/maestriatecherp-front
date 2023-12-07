import { datatable_html_unids, datatable_unids } from "../../unit_measurement/utils/datatable.js";

$(function () {
  
  $(".content-wrapper").append(datatable_html_unids(true));  

});

$( "#unidade_medida" ).focus(function() {
  getUnidadeMedida();
});
$( "#btn-get-unidade_medida" ).click(function() {
  getUnidadeMedida();
});

function getUnidadeMedida() {
  $( "#modal-dt-unids" ).modal( "show" );

  if ( ! $.fn.DataTable.isDataTable( '#datatable-unids' ) ) {
    var dt_unidade_medida = datatable_unids(true);
  } else {
    var dt_unidade_medida = $("#datatable-unids").DataTable();
  }

  $('#modal-dt-unids').find('#datatable-unids tbody').on('click', 'tr', function () {
    $("input[name='unidade_medida_id']").val(dt_unidade_medida.row( this ).data()[0]);
    $("input[name='unidade_medida']").val(dt_unidade_medida.row( this ).data()[0]);
    $("input[name='descricao_unidade_medida']").val(dt_unidade_medida.row( this ).data()[2]);
    $("input[name='sigla_unidade_medida']").val(dt_unidade_medida.row( this ).data()[1]);
    $( "#modal-dt-unids" ).modal( "hide" );
  });
}

$( ".addUnidadeMedida" ).click(function() {
  var dt_unidade_medida_add = $(".dt-unidades-medida-add").DataTable();
  var unidade_medida_id = $("input[name='unidade_medida_id']").val();
  var descricao_unidade_medida = $("input[name='descricao_unidade_medida']").val();
  var sigla_unidade_medida = $("input[name='sigla_unidade_medida']").val();
  var fracionavel_unidade_medida = $("select[name='fracionavel_unidade_medida']").val();
  var fator_valor_unidade_medida = $("input[name='fator_valor_unidade_medida']").val();
  var fator_qtde_unidade_medida = $("input[name='fator_qtde_unidade_medida']").val();
  var cod_barras_unidade_medida = $("input[name='cod_barras_unidade_medida']").val();
  if(fracionavel_unidade_medida == "S")
    fracionavel_unidade_medida = "Sim";
  else
    fracionavel_unidade_medida = "Não";
  dt_unidade_medida_add.row.add([descricao_unidade_medida, sigla_unidade_medida, fracionavel_unidade_medida, '<input type="radio" name="padrao" value="1" checked>', '<input type="radio" name="padrao_s" value="1" checked>', fator_valor_unidade_medida, fator_qtde_unidade_medida, cod_barras_unidade_medida, '<i class="fas fa-times"></i>']).draw();
});
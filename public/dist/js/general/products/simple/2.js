import { datatable_html_unids, datatable_unids } from "../../unit_measurement/utils/datatable.js";

$(function () {
  
  $(".content-wrapper").append(datatable_html_unids(true));  
  CarregaUnidadeMedida()

});

$( "#unidade_medida" ).focus(function() {
  getUnidadeMedida();
});
$( "#btn-get-unidade_medida" ).click(function() {
  getUnidadeMedida();
});

function CarregaUnidadeMedida(){
  if($('.dt-unidades-medida-add tbody')[0].children.length == 0){
    $.ajax({
      url: '/api/measurement_unit',
      method: 'get',
      success: result=>{
        let unidade = result.data[result.data.length-1]
        InsreUnidade(unidade.codigo, unidade.descricao)
      },
      error: result=>{
        console.log('erro',result)
      }
    })
  }
}

function getUnidadeMedida() {
  $( "#modal-dt-unids" ).modal( "show" );

  if ( ! $.fn.DataTable.isDataTable( '#datatable-unids' ) ) {
    var dt_unidade_medida = datatable_unids(true);
  } else {
    var dt_unidade_medida = $("#datatable-unids").DataTable();
  }

  $('#modal-dt-unids').find('#datatable-unids tbody').on('click', 'tr', function () {
    $("input[name='hidden_unidade_medida_id']").val(dt_unidade_medida.row( this ).data()[0]);
    $("input[name='hidden_unidade_medida']").val(dt_unidade_medida.row( this ).data()[0]);
    $("input[name='hidden_descricao_unidade_medida']").val(dt_unidade_medida.row( this ).data()[2]);
    $("input[name='hidden_sigla_unidade_medida']").val(dt_unidade_medida.row( this ).data()[1]);
    $( "#modal-dt-unids" ).modal( "hide" );
  });
}

$( ".addUnidadeMedida" ).click(function() {
  
  var unidade_medida_id = $("input[name='hidden_unidade_medida_id']").val();
  var descricao_unidade_medida = $("input[name='hidden_descricao_unidade_medida']").val();
  
  InsreUnidade(unidade_medida_id, descricao_unidade_medida)
})

function InsreUnidade(unidade_medida_id, descricao_unidade_medida){

  if($('#unidade_medida_id-'+unidade_medida_id).length > 0) {
    Swal.fire({
      title: "Atenção",
      text: "Esta unidade já está inclusa: + descricao_unidade_medida",
      icon: "warning",
    });
    return false;
  }

  var dt_unidade_medida_add = $(".dt-unidades-medida-add").DataTable();
  var sigla_unidade_medida = $("input[name='hidden_sigla_unidade_medida']").val();
  var fracionavel_unidade_medida = $("select[name='hidden_fracionavel_unidade_medida']").val();
  var fator_valor_unidade_medida = $("input[name='hidden_fator_valor_unidade_medida']").val();
  var fator_qtde_unidade_medida = $("input[name='hidden_fator_qtde_unidade_medida']").val();
  var cod_barras_unidade_medida = $("input[name='hidden_cod_barras_unidade_medida']").val();
  if(fracionavel_unidade_medida == "S")
    fracionavel_unidade_medida = "Sim";
  else
    fracionavel_unidade_medida = "Não";

  var row = dt_unidade_medida_add.row.add([descricao_unidade_medida, sigla_unidade_medida, fracionavel_unidade_medida, '<input type="radio" name="padrao" value="'+unidade_medida_id+'" checked>', '<input type="radio" name="padrao_s" value="'+unidade_medida_id+'" checked>', fator_valor_unidade_medida, fator_qtde_unidade_medida, cod_barras_unidade_medida, '<i class="fas fa-times" data-id="'+unidade_medida_id+'"></i>']).draw();
  
  $('<input>').attr({
        type: 'hidden',
        id: 'unidade_medida_id-'+unidade_medida_id,
        name: 'unidade_medida_id',
        value: unidade_medida_id
      }).appendTo('.row-unidade-medida');
  $('<input>').attr({
        type: 'hidden',
        id: 'descricao_unidade_medida-'+unidade_medida_id,
        name: 'descricao_unidade_medida',
        value: descricao_unidade_medida
      }).appendTo('.row-unidade-medida');
  $('<input>').attr({
        type: 'hidden',
        id: 'sigla_unidade_medida-'+unidade_medida_id,
        name: 'sigla_unidade_medida',
        value: sigla_unidade_medida
      }).appendTo('.row-unidade-medida');
  $('<input>').attr({
        type: 'hidden',
        id: 'fracionavel_unidade_medida-'+unidade_medida_id,
        name: 'fracionavel_unidade_medida',
        value: $("select[name='hidden_fracionavel_unidade_medida']").val()
      }).appendTo('.row-unidade-medida');
  $('<input>').attr({
        type: 'hidden',
        id: 'fator_valor_unidade_medida-'+unidade_medida_id,
        name: 'fator_valor_unidade_medida',
        value: fator_valor_unidade_medida
      }).appendTo('.row-unidade-medida');
  $('<input>').attr({
        type: 'hidden',
        id: 'fator_qtde_unidade_medida-'+unidade_medida_id,
        name: 'fator_qtde_unidade_medida',
        value: fator_qtde_unidade_medida
      }).appendTo('.row-unidade-medida');
  $('<input>').attr({
        type: 'hidden',
        id: 'cod_barras_unidade_medida-'+unidade_medida_id,
        name: 'cod_barras_unidade_medida',
        value: cod_barras_unidade_medida
      }).appendTo('.row-unidade-medida');

  $( ".row-unidade-medida" )
    .find("input:not([type=hidden], .decimal)")
       .val('')
       .end()
    .find('select[name="fracionavel_unidade_medida"]')
       .val('S')
       .end()
    .find("input.decimal")
       .val('1')
       .end();
}

$('.dt-unidades-medida-add tbody').on( 'click', 'i.fa-times', function () {
  var dt = $(this).closest('table').DataTable();
  $('input[type="hidden"][id$="unidade_medida_id-'+ $(this).data('id') +'"]').remove();
  $('input[type="hidden"][id$="unidade_medida-'+ $(this).data('id') +'"]').remove();
  dt
    .row( $(this).parents('tr') )
    .remove()
    .draw();
} );
import { datatable_html, datatable } from "../costs_center/utils/datatable.js";
import { api_get_id } from "../../helpers/api/get_id.js";
import { api_put } from "../../helpers/api/put.js";

$(function () {
  api_get_id('/tipo_pagamentos_recebimentos/', $("#id").val()).then(response => {
    if(response.ativo == 'S') {
      $("input[data-bootstrap-switch]").bootstrapSwitch('state', true);
    } else {
      $("input[data-bootstrap-switch]").bootstrapSwitch('state', false);
    }
    $("input[name=descricao]").val(response.descricao);
    $("input[name=prazo_medio]").val(response.prazo_medio);
    $("input[name=acrescimo]").val(response.acrescimo);
    $("input[name=desconto]").val(response.desconto);
    $("input[name=num_parcelas]").val(response.num_parcelas);
    $("input[name=intervalo]").val(response.intervalo);
    $("input[name=dias_entrada]").val(response.dias_entrada);
    $("input[name=desc_maximo]").val(response.desc_maximo);
    $("input[name=filial_id]").val(response.filial);
    $("input[name=filial]").val(response.filial + " - " + response.empresa.razao_social);
    $("input[name=descricao]").val(response.nome);
    $("select[name=tipo_juros]").val(response.tipo_juros);
  })
  $('form').on('submit', function(e){
    e.preventDefault();
    var form = $(this)[0];
    var body = JSON.stringify({
      cod_centrocusto: $('input[name="centrocusto_id"]').val(),
      nome: $('input[name="nome"]').val(),
      filial: $('input[name="filial_id"]').val(),
      juros: $('input[name="juros"]').val(),
      multa: $('input[name="multa"]').val(),
      dinheiro: $('[name="dinheiro"]').is(":checked") ? 'S' : 'N',
      cobranca: $('[name="cobranca"]').is(":checked") ? 'S' : 'N',
      conta: $('input[name="conta"]').val(),
      tipo_juros: $('select[name="tipo_juros"]').val(),
      tipo_juros: $('select[name="tipo_juros"]').val(),
      ativo: $('[name="ativo"]').is(":checked") ? 'S' : 'N'
    });
    api_put('/tipo_recebimentos/', $("#id").val(), body).then(response => {
      toastr["success"]("Tipo de Pagamento/Recebimento #"+$("#id").val()+" editada.", "Sucesso");
      window.history.back();
    });
  });
});

$( "#centrocusto" ).focus(function() {
      getCentroCusto();
});

function getCentroCusto() {
      $( "#modal-dt-costs_center" ).modal( "show" );

      if ( ! $.fn.DataTable.isDataTable( '#datatable-centrocusto' ) ) {
            var dt_centrocusto = datatable(true);
      }

      $('#modal-dt-costs_center').find('#datatable-centrocusto tbody').on('click', 'tr', function () {
            $("input[name='centrocusto_id']").val(dt_centrocusto.row( this ).data()[0]);
            $("input[name='centrocusto']").val(dt_centrocusto.row( this ).data()[0] + " - " + dt_centrocusto.row( this ).data()[1]);
            $( "#modal-dt-costs_center" ).modal( "hide" );
      });
}

$( "#filial" ).focus(function() {
  getFilial();
});

function getFilial() {
  $( "#modal-dt-companies" ).modal( "show" );

  if ( ! $.fn.DataTable.isDataTable( '#datatable' ) ) {
        var dt_filial = datatable(true);
  }

  $('#modal-dt-companies').find('#datatable tbody').on('click', 'tr', function () {
        $("input[name='filial_id']").val(dt_filial.row( this ).data()[0]);
        $("input[name='filial']").val(dt_filial.row( this ).data()[0] + " - " + dt_filial.row( this ).data()[1]);
        $( "#modal-dt-companies" ).modal( "hide" );
  });
}
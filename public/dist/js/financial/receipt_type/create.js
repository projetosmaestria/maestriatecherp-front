import { datatable_html, datatable } from "../costs_center/utils/datatable.js";
import { api_post } from "../../helpers/api/post.js";

$(function () {
  $("input[data-bootstrap-switch]").each(function(){
    $(this).bootstrapSwitch('state', $(this).prop('checked'));
  });

  $(".content-wrapper").append(datatable_html(true));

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
      ativo: $('[name="ativo"]').is(":checked") ? 'S' : 'N'
    });
    api_post('/tipo_recebimento/', body).then(response => {
      toastr["success"]("Tipo de Pagamento/Recebimento #"+response.codigo+" criado.", "Sucesso");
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
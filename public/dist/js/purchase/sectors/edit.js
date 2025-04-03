import { datatable_html, datatable } from "../../param/companies/utils/datatable.js";
import { api_get_id } from "../../helpers/api/get_id.js";
import { api_put } from "../../helpers/api/put.js";

$(function () {
  api_get_id('/setor/', $("#id").val()).then(response => {
    console.log(response);
    if(response.ativo == 'S') {
      $('input[name="ativo"]').bootstrapSwitch('state', true);
    } else {
      $('input[name="ativo"]').bootstrapSwitch('state', false);
    }
    if(response.est_atual == 'S') {
      $('input[name="est_atual"]').bootstrapSwitch('state', true);
    } else {
      $('input[name="est_atual"]').bootstrapSwitch('state', false);
    }
    if(response.estoque_real_vendas == 'S') {
      $('input[name="estoque_real_vendas"]').bootstrapSwitch('state', true);
    } else {
      $('input[name="estoque_real_vendas"]').bootstrapSwitch('state', false);
    }
    if(response.considerar_necessidade_compra == 'S') {
      $('input[name="considerar_necessidade_compra"]').bootstrapSwitch('state', true);
    } else {
      $('input[name="considerar_necessidade_compra"]').bootstrapSwitch('state', false);
    }
    $("input[name=filial_id]").val(response.filial.codigo);
    $("input[name=filial]").val(response.filial.codigo + " / " + response.filial.nome_fantasia);
    $("input[name=descricao]").val(response.nome);
  })

  $(".content-wrapper").append(datatable_html(true));
  
  $('form').on('submit', function(e){
    e.preventDefault();
    var form = $(this)[0];
    var body = JSON.stringify({
      filial: $('input[name="filial_id"]').val(),
      nome: $('input[name="descricao"]').val(),
      ativo: $('[name="ativo"]').is(":checked") ? 'S' : 'N',
      est_atual: $('[name="est_atual"]').is(":checked") ? 'S' : 'N',
      estoque_real_vendas: $('[name="estoque_real_vendas"]').is(":checked") ? 'S' : 'N',
      considerar_necessidade_compra: $('[name="considerar_necessidade_compra"]').is(":checked") ? 'S' : 'N'
    });
    api_put('/setor/', $("#id").val(), body).then(response => {
      toastr["success"]("Setor #"+$("#id").val()+" editado.", "Sucesso");
      window.history.back();
    });
  });
});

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
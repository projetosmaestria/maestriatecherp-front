import { datatable_html, datatable } from "../../param/companies/utils/datatable.js";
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
      filial: $('input[name="filial_id"]').val(),
      nome: $('input[name="descricao"]').val(),
      ativo: $('[name="ativo"]').is(":checked") ? 'S' : 'N',
      est_atual: $('[name="est_atual"]').is(":checked") ? 'S' : 'N',
      estoque_real_vendas: $('[name="estoque_real_vendas"]').is(":checked") ? 'S' : 'N',
      considerar_necessidade_compra: $('[name="considerar_necessidade_compra"]').is(":checked") ? 'S' : 'N'
    });
    api_post('/setor/', body).then(response => {
      toastr["success"]("Setor #"+response.codigo+" criado.", "Sucesso");
      form.reset();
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
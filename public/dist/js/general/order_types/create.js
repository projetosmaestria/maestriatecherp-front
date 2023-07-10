import { api_post } from "../../helpers/api/post.js";

$(function () {
  $("input[data-bootstrap-switch]").each(function(){
    $(this).bootstrapSwitch('state', $(this).prop('checked'));
  });

  $('form').on('submit', function(e){
    e.preventDefault();
    var form = $(this)[0];
    var body = JSON.stringify({
      descricao: $('input[name="descricao"]').val(),
      ativo: $('[name="ativo"]').is(":checked") ? 'S' : 'N',
      compras: $('[name="compras"]').is(":checked") ? 'S' : 'N',
      vendas: $('[name="vendas"]').is(":checked") ? 'S' : 'N',
      dias_parcela_faturamento: $('input[name="dias_parcela_faturamento"]').val(),
    });
    api_post('/tipo_pedido/', body).then(response => {
      toastr["success"]("Tipo de Pedido #"+response.codigo+" criado.", "Sucesso");
      window.history.back();
    });
  });
});
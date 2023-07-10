import { api_get_id } from "../../helpers/api/get_id.js";

$(function () {
  $("input[data-bootstrap-switch]").each(function(){
    $(this).bootstrapSwitch('state', $(this).prop('checked'));
  });

  api_get_id('/tipo_pedido/', $("#id").val()).then(response => {
    if(response.ativo == 'N') {
      $('input[name="ativo"]').bootstrapSwitch('disabled', false);
      $('input[name="ativo"]').bootstrapSwitch('state', false);
      $('input[name="ativo"]').bootstrapSwitch('disabled', true);
    }
    if(response.compras == 'N') {
      $('input[name="compras"]').bootstrapSwitch('disabled', false);
      $('input[name="compras"]').bootstrapSwitch('state', false);
      $('input[name="compras"]').bootstrapSwitch('disabled', true);
    }
    if(response.vendas == 'N') {
      $('input[name="vendas"]').bootstrapSwitch('disabled', false);
      $('input[name="vendas"]').bootstrapSwitch('state', false);
      $('input[name="vendas"]').bootstrapSwitch('disabled', true);
    }
    $("input[name=descricao]").val(response.descricao);
    $('input[name="dias_parcela_faturamento"]').val(response.dias_parcela_faturamento);
  })
});

import { api_get_id } from "../../helpers/api/get_id.js";

$(function () {
  $("input[data-bootstrap-switch]").each(function(){
    $(this).bootstrapSwitch('state', $(this).prop('checked'));
  });

  api_get_id('/tipo_pedido/', $("#id").val()).then(response => {
    if(response.ativo == 'N') {
      $("input[data-bootstrap-switch]").bootstrapSwitch('disabled', false);
      $("input[data-bootstrap-switch]").bootstrapSwitch('state', false);
      $("input[data-bootstrap-switch]").bootstrapSwitch('disabled', true);
    }
    $("input[name=tipo][value=" + response.tipo + "]").prop('checked', true);
    $("input[name=descricao]").val(response.descricao);
    $("input[name=compras]").val(response.compras);
    $('input[name="vendas"]').val(response.vendas);
    $('input[name="dias_parcela_faturamento"]').val(response.dias_parcela_faturamento);
  })
});

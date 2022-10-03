import { api_get_id } from "../../helpers/api/get_id.js";
import { api_put } from "../../helpers/api/put.js";

$(function () {
  api_get_id('/tipo_pedido/', $("#id").val()).then(response => {
    if(response.ativo == 'S') {
      $("input[data-bootstrap-switch]").bootstrapSwitch('state', true);
    } else {
      $("input[data-bootstrap-switch]").bootstrapSwitch('state', false);
    }
    if(response.compras == 'S') {
      $("input[data-bootstrap-switch]").bootstrapSwitch('state', true);
    } else {
      $("input[data-bootstrap-switch]").bootstrapSwitch('state', false);
    }
    if(response.vendas == 'S') {
      $("input[data-bootstrap-switch]").bootstrapSwitch('state', true);
    } else {
      $("input[data-bootstrap-switch]").bootstrapSwitch('state', false);
    }
    $("input[name=descricao]").val(response.descricao);
    $("input[name=data_cadastro]").val(response.data_cadastro);
    $("input[name=data_parcela_faturamento]").val(response.data_parcela_faturamento);
  })
  $('form').on('submit', function(e){
    e.preventDefault();
    var form = $(this)[0];
    var body = JSON.stringify({
      descricao: $('input[name="descricao"]').val(),
      ativo: $('[name="ativo"]').is(":checked") ? 'S' : 'N',
      compras: $('[name="compras"]').is(":checked") ? 'S' : 'N',
      vendas: $('[name="vendas"]').is(":checked") ? 'S' : 'N',
      data_cadastro: $('input[name="data_cadastro"]').val(),
      data_parcela_faturamento: $('input[name="data_parcela_faturamento"]').val()
    });
    api_put('/tipo_pedido/', $("#id").val(), body).then(response => {
      toastr["success"]("Tipo de Pedido #"+$("#id").val()+" editado.", "Sucesso");
    });
  });
});
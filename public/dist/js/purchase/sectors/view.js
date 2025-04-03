import { api_get_id } from "../../helpers/api/get_id.js";

$(function () {
  $("input[data-bootstrap-switch]").each(function(){
    $(this).bootstrapSwitch('state', $(this).prop('checked'));
  });

  api_get_id('/setor/',$("#id").val()).then(response => {
    if(response.ativo == 'N') {
      $('input[name="ativo"]').bootstrapSwitch('disabled', false);
      $('input[name="ativo"]').bootstrapSwitch('state', false);
      $('input[name="ativo"]').bootstrapSwitch('disabled', true);
    }
    if(response.est_atual == 'N') {
      $('input[name="est_atual"]').bootstrapSwitch('disabled', false);
      $('input[name="est_atual"]').bootstrapSwitch('state', false);
      $('input[name="est_atual"]').bootstrapSwitch('disabled', true);
    }
    if(response.estoque_real_vendas == 'N') {
      $('input[name="estoque_real_vendas"]').bootstrapSwitch('disabled', false);
      $('input[name="estoque_real_vendas"]').bootstrapSwitch('state', false);
      $('input[name="estoque_real_vendas"]').bootstrapSwitch('disabled', true);
    }
    if(response.considerar_necessidade_compra == 'N') {
      $('input[name="considerar_necessidade_compra"]').bootstrapSwitch('disabled', false);
      $('input[name="considerar_necessidade_compra"]').bootstrapSwitch('state', false);
      $('input[name="considerar_necessidade_compra"]').bootstrapSwitch('disabled', true);
    }
    $("input[name=filial_id]").val(response.filial.codigo);
    $("input[name=filial]").val(response.filial.codigo + " - " + response.filial.nome_fantasia);
    $("input[name=descricao]").val(response.nome);
  })
});
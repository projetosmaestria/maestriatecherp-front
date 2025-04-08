import { api_get_id } from "../../helpers/api/get_id.js";

$(function () {
  $("input[data-bootstrap-switch]").each(function(){
    $(this).bootstrapSwitch('state', $(this).prop('checked'));
  });

  api_get_id('/device/', $("#id").val()).then(response => {
    $("input[name=cliente_id]").val(response.cliente_id);
    $("#cliente").text(response.cliente.codigo + " / " + response.cliente.nome);
    $('input[name="modelo_disp_id"]').val(response.modelo_id);
    $('#modelo_disp').text(response.modelo_disp.id + " / " + response.modelo_disp.descricao);
    $("input[name=descricao]").val(response.descricao);
    $("input[name=imei]").val(response.imei);
    $("input[name=icc]").val(response.icc);
    $("input[name=telefone]").val(response.telefone);
    $("input[name=data_cadastro]").val(response.data_cadastro);
    $("input[name=status]").val(response.status);
  })
});

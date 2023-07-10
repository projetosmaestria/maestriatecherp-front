import { api_get_id } from "../../helpers/api/get_id.js";

$(function () {
  $("input[data-bootstrap-switch]").each(function(){
    $(this).bootstrapSwitch('state', $(this).prop('checked'));
  });
  $("select[data-bootstrap-switch]").each(function(){
    $(this).bootstrapSwitch('state', $(this).prop('checked'));
  });

  api_get_id('/unidade_medida/', $("#id").val()).then(response => {
    if(response.ativo == 'N') {
      $("input[data-bootstrap-switch]").bootstrapSwitch('disabled', false);
      $("input[data-bootstrap-switch]").bootstrapSwitch('state', false);
      $("input[data-bootstrap-switch]").bootstrapSwitch('disabled', true);

    }
    $("input[name=descricao]").val(response.descricao);
    $('input[name="sigla"]').val(response.sigla);
    $('input[name="sigla_unidade_tributaria"]').val(response.sigla_unidade_tributaria);
    $('input[name="descricao_unidade_tributaria"]').val(response.descricao_unidade_tributaria);
    $('select[name="tipo_medida"]').val(response.tipo_medida);
  })
});
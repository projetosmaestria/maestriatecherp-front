import { api_get_id } from "../../helpers/api/get_id.js";

$(function () {
  $("input[data-bootstrap-switch]").each(function(){
    $(this).bootstrapSwitch('state', $(this).prop('checked'));
  });

  api_get_id('/empresa/', $("#id").val()).then(response => {
    if(response.situacao == 'I') {
      $("input[data-bootstrap-switch]").bootstrapSwitch('disabled', false);
      $("input[data-bootstrap-switch]").bootstrapSwitch('state', false);
      $("input[data-bootstrap-switch]").bootstrapSwitch('disabled', true);
    }
    $("input[name=tipo][value=" + response.tipo + "]").prop('checked', true);
    $("input[name=razao_social]").val(response.razao_social);
    $("input[name=nome_fantasia]").val(response.nome_fantasia);
    $('input[name="cnpj"]').val(response.cnpj);
  })
});

import { api_get_id } from "../../helpers/api/get_id.js";

$(function () {
  $("input[data-bootstrap-switch]").each(function(){
    $(this).bootstrapSwitch('state', $(this).prop('checked'));
  });

  api_get_id('/status/', $("#id").val()).then(response => {
    if(response.ativo == 'False') {
      $("input[data-bootstrap-switch]").bootstrapSwitch('disabled', false);
      $("input[data-bootstrap-switch]").bootstrapSwitch('state', false);
      $("input[data-bootstrap-switch]").bootstrapSwitch('disabled', true);
    }
    $("input[name=situacao]").val(response.situacao);
    $("input[name=descricao]").val(response.descricao);
    let hexColor = Number(response.cor).toString(16).padStart(6, '0');
    $("input[name=colorBox]").val(`#${hexColor}`);
  })
});

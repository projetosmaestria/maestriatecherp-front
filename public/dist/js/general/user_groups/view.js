import { api_get_id } from "../../helpers/api/get_id.js";
import { get_modules_view } from "./utils/list.js";

$(function () {
  $("input[data-bootstrap-switch]").each(function(){
    $(this).bootstrapSwitch('state', $(this).prop('checked'));
  });

  api_get_id('/grupo_usuario/', $("#id").val()).then(response => {
    if(response.ativo == 'N') {
      $("input[data-bootstrap-switch]").bootstrapSwitch('disabled', false);
      $("input[data-bootstrap-switch]").bootstrapSwitch('state', false);
      $("input[data-bootstrap-switch]").bootstrapSwitch('disabled', true);
    }
    $("input[name=tipo][value=" + response.tipo + "]").prop('checked', true);
    $("input[name=descricao]").val(response.descricao);
  })

  get_modules_view()
});

import { api_get_id } from "../../helpers/api/get_id.js";

$(function () {
  $("input[data-bootstrap-switch]").each(function(){
    $(this).bootstrapSwitch('state', $(this).prop('checked'));
  });

  api_get_id('/tipo_os/', $("#id").val()).then(response => {
    $("input[name=codigo]").val(response.codigo);
    $("input[name=descricao]").val(response.descricao);
  })
});

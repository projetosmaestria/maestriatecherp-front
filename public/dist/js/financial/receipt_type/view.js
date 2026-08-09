import { api_get_id } from "../../helpers/api/get_id.js";
import { fillForm } from "./utils/serialize.js";
import { updateCobrancaTabVisibility } from "./utils/tabs.js";

$(function () {
  $("input[data-bootstrap-switch]").each(function () {
    $(this).bootstrapSwitch("state", $(this).prop("checked"));
  });

  api_get_id("/tipo_recebimento/", $("#id").val()).then(response => {
    fillForm(response);
    if (response.filial && response.empresa) {
      $("#filial").val(response.filial + " - " + response.empresa.razao_social);
    }
    $("input[data-bootstrap-switch]").each(function () {
      $(this).bootstrapSwitch("state", $(this).prop("checked"));
    });
    updateCobrancaTabVisibility();
  });
});

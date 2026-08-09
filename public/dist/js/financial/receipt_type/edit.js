import { api_get_id } from "../../helpers/api/get_id.js";
import { api_put } from "../../helpers/api/put.js";
import { initPickers } from "./utils/pickers.js";
import { serializeForm, fillForm } from "./utils/serialize.js";
import { initCobrancaTabVisibility, updateCobrancaTabVisibility } from "./utils/tabs.js";

$(function () {
  $("input[data-bootstrap-switch]").each(function () {
    $(this).bootstrapSwitch("state", $(this).prop("checked"));
  });

  initPickers();
  initCobrancaTabVisibility();

  $("#negativacao_automatica").on("switchChange.bootstrapSwitch", function (e, state) {
    $("#dias_negativacao").prop("disabled", !state);
  });

  api_get_id("/tipo_recebimento/", $("#id").val()).then(response => {
    fillForm(response);
    if (response.filial && response.empresa) {
      $("#filial").val(response.filial + " - " + response.empresa.razao_social);
    }
    $("#dias_negativacao").prop("disabled", !$("#negativacao_automatica").is(":checked"));
    updateCobrancaTabVisibility();
  });

  $("form").on("submit", function (e) {
    e.preventDefault();
    var body = JSON.stringify(serializeForm(this));

    api_put("/tipo_recebimento/", $("#id").val(), body).then(response => {
      toastr["success"]("Tipo de Pagamento/Recebimento #" + $("#id").val() + " editada.", "Sucesso");
      window.history.back();
    });
  });
});

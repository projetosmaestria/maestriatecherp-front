import { api_post } from "../../helpers/api/post.js";
import { initPickers } from "./utils/pickers.js";
import { serializeForm } from "./utils/serialize.js";
import { initCobrancaTabVisibility } from "./utils/tabs.js";

$(function () {
  $("input[data-bootstrap-switch]").each(function () {
    $(this).bootstrapSwitch("state", $(this).prop("checked"));
  });

  initPickers();
  initCobrancaTabVisibility();

  $("#negativacao_automatica").on("switchChange.bootstrapSwitch", function (e, state) {
    $("#dias_negativacao").prop("disabled", !state);
  });

  $("form").on("submit", function (e) {
    e.preventDefault();
    var body = JSON.stringify(serializeForm(this));

    api_post("/tipo_recebimento/", body).then(response => {
      toastr["success"]("Tipo de Pagamento/Recebimento #" + response.codigo + " criado.", "Sucesso");
      window.history.back();
    });
  });
});

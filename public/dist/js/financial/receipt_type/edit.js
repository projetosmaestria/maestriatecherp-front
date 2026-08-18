import { api_get } from "../../helpers/api/get.js";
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

  api_get_id("/tipo_recebimento/", $("#id").val()).then(async response => {
    fillForm(response);

    const filialCodigo = response.filial_id || response.filial;
    if (filialCodigo) {
      $("#filial_id").val(filialCodigo);
      if (response.empresa && response.empresa.razao_social) {
        $("#filial").val(filialCodigo + " - " + response.empresa.razao_social);
      } else {
        try {
          const emp = await api_get("/empresa/" + filialCodigo);
          const razao = emp ? (emp.razao_social || (emp.data ? emp.data.razao_social : "")) : "";
          if (razao) {
            $("#filial").val(filialCodigo + " - " + razao);
          }
        } catch (err) {
          console.error("Erro ao buscar dados da filial", err);
        }
      }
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

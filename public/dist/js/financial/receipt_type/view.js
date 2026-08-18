import { api_get } from "../../helpers/api/get.js";
import { api_get_id } from "../../helpers/api/get_id.js";
import { fillForm } from "./utils/serialize.js";
import { updateCobrancaTabVisibility } from "./utils/tabs.js";

$(function () {
  $("input[data-bootstrap-switch]").each(function () {
    $(this).bootstrapSwitch("state", $(this).prop("checked"));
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

    $("input[data-bootstrap-switch]").each(function () {
      $(this).bootstrapSwitch("state", $(this).prop("checked"));
    });
    updateCobrancaTabVisibility();
  });
});

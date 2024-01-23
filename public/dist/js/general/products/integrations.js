import { api_get_id } from "../../helpers/api/get_id.js";
import { api_put } from "../../helpers/api/put.js";

$(function () {

  var endpoint = "";
  if($("#type").val() == "simple") {
    endpoint = "/produto/";
  } else {
    endpoint = "/grade/";
  }
  api_get_id(endpoint, $("#id").val()).then(response => {
    if(response.integrar_wapstore == 'S') {
      $("input[data-bootstrap-switch]").bootstrapSwitch('state', true);
    } else {
      $("input[data-bootstrap-switch]").bootstrapSwitch('state', false);
    }
  });

  $('form').on('submit', function(e){
    e.preventDefault();
    var form = $(this)[0];
    var body = JSON.stringify({
      integrar_wapstore: $('[name="wapstore_ativo"]').is(":checked") ? 'S' : 'N'
    });
    api_put(endpoint, $("#id").val(), body).then(response => {
      toastr["success"]("Integrações do produto #"+$("#id").val()+" editada.", "Sucesso");
      window.history.back();
    });
  });
});

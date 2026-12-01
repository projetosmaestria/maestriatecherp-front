import { api_get_id } from "../../helpers/api/get_id.js";
import { api_put } from "../../helpers/api/put.js";

$(function () {
  api_get_id('/dispositivo_model/', $("#id").val()).then(response => {
    $("input[name=descricao]").val(response.descricao);
  })
  $('form').on('submit', function(e){
    e.preventDefault();
    var form = $(this)[0];
    var body = JSON.stringify({
      descricao: $('input[name="descricao"]').val()
    });
    api_put('/dispositivo_model/', $("#id").val(), body).then(response => {
      toastr["success"]("Modelo de Dispositivo #"+$("#id").val()+" editada.", "Sucesso");
      window.history.back();
    });
  });
});
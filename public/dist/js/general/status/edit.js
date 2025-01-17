import { api_get_id } from "../../helpers/api/get_id.js";
import { api_put } from "../../helpers/api/put.js";

$(function () {
  api_get_id('/status/', $("#id").val()).then(response => {
    if(response.ativo == 'S') {
      $("input[data-bootstrap-switch]").bootstrapSwitch('state', true);
    } else {
      $("input[data-bootstrap-switch]").bootstrapSwitch('state', false);
    }
    $("input[name=descricao]").val(response.descricao);
  })
  $('form').on('submit', function(e){
    e.preventDefault();
    var form = $(this)[0];
    var body = JSON.stringify({
      descricao: $('input[name="descricao"]').val(),
      situacao: $('[name="situacao"]').is(":checked") ? 'True' : 'False'
    });
    api_put('/status/', $("#id").val(), body).then(response => {
      toastr["success"]("Status #"+$("#id").val()+" editado.", "Sucesso");
      window.history.back();
    });
  });
});
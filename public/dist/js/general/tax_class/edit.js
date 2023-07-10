import { api_get_id } from "../../helpers/api/get_id.js";
import { api_put } from "../../helpers/api/put.js";

$(function () {
  api_get_id('/class_fiscal/', $("#id").val()).then(response => {
    if(response.ativo == 'S') {
      $("input[data-bootstrap-switch]").bootstrapSwitch('state', true);
    } else {
      $("input[data-bootstrap-switch]").bootstrapSwitch('state', false);
    }
    $("input[name=descricao]").val(response.descricao);
    $("input[name=data_cadastro]").val(response.data_cadastro);
  })
  $('form').on('submit', function(e){
    e.preventDefault();
    var form = $(this)[0];
    var body = JSON.stringify({
      codigo: $('input[name="codigo"]').val(),
      ncm: $('input[name="ncm"]').val(),
      ex: $('input[name="ex"]').val(),
      descricao: $('input[name="descricao"]').val()
    });
    api_put('/class_fiscal/', $("#id").val(), body).then(response => {
      toastr["success"]("Classificação Fiscal #"+$("#id").val()+" editado.", "Sucesso");
      window.history.back();
    });
  });
});
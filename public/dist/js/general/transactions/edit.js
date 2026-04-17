import { api_get_id } from "../../helpers/api/get_id.js";
import { api_put } from "../../helpers/api/put.js";

$(function () {
  api_get_id('/transacoes/', $("#id").val()).then(response => {
    $("input[name=descricao]").val(response.descricao);
    $("input[name=data_cadastro]").val(response.data_cadastro);
  })
  $('form').on('submit', function(e){
    e.preventDefault();
    var form = $(this)[0];
    var body = JSON.stringify({
      codigo: $('input[name="codigo"]').val(),
    });
    api_put('/transacoes/', $("#id").val(), body).then(response => {
      toastr["success"]("Transação #"+$("#id").val()+" editada.", "Sucesso");
      window.history.back();
    });
  });
});
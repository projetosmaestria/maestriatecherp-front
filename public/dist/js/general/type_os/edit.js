import { api_get_id } from "../../helpers/api/get_id.js";
import { api_put } from "../../helpers/api/put.js";

$(function () {
  api_get_id('/tipo_os/', $("#id").val()).then(response => {
    $("input[name=codigo]").val(response.codigo);
    $("input[name=descricao]").val(response.descricao);
  })
  $('form').on('submit', function(e){
    e.preventDefault();
    var form = $(this)[0];
    var body = JSON.stringify({
      descricao: $('input[name="descricao"]').val(),
    });
    api_put('/tipo_os/', $("#id").val(), body).then(response => {
      toastr["success"]("Tipo de Ordem de Serviço #"+$("#id").val()+" editado.", "Sucesso");
      window.history.back();
    });
  });
});
import { api_post } from "../../helpers/api/post.js";

$(function () {

  $('form').on('submit', function(e){
    e.preventDefault();
    var form = $(this)[0];
    var body = JSON.stringify({
      descricao: $('input[name="descricao"]').val(),
    });
    api_post('/dispositivo_model/', body).then(response => {
      toastr["success"]("Modelo de Dispositivo #"+response.codigo+" criada.", "Sucesso");
      window.history.back();
    });
  });
});
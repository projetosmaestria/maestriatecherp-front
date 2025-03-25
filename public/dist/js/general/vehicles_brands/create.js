import { api_post } from "../../helpers/api/post.js";

$(function () {

  $('form').on('submit', function(e){
    e.preventDefault();
    var form = $(this)[0];
    var body = JSON.stringify({
      descricao: $('input[name="descricao"]').val(),
    });
    api_post('/marca_veic/', body).then(response => {
      toastr["success"]("Marca de Veículo #"+response.codigo+" criada.", "Sucesso");
      window.history.back();
    });
  });
});
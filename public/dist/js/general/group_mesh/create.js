import { api_post } from "../../helpers/api/post.js";

$(function () {
  $("input[data-bootstrap-switch]").each(function(){
    $(this).bootstrapSwitch('state', $(this).prop('checked'));
  });

  $('form').on('submit', function(e){
    e.preventDefault();
    var form = $(this)[0];
    var body = JSON.stringify({
      nome: $('input[name="nome"]').val()
    });
    api_post('/rede_grupo/', body).then(response => {
      toastr["success"]("Redes e Grupos #"+response.codigo+" criado.", "Sucesso");
      window.history.back();
    });
  });
});
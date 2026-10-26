import { api_post } from "../../helpers/api/post.js";

$(function () {
  $("input[data-bootstrap-switch]").each(function(){
    $(this).bootstrapSwitch('state', $(this).prop('checked'));
  });

  $('form').on('submit', function(e){
    e.preventDefault();
    var body = JSON.stringify({
      nome: $('input[name="nome"]').val(),
      identificador: $('input[name="identificador"]').val(),
      descricao: $('textarea[name="descricao"]').val(),
      ativo: $('[name="ativo"]').is(":checked") ? 'S' : 'N'
    });
    api_post('/dre_variavel/', body).then(response => {
      toastr["success"]("Variável #"+response.codigo+" criada.", "Sucesso");
      window.history.back();
    });
  });
});

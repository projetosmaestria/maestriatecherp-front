import { api_post } from "../../helpers/api/post.js";

$(function () {
  $("input[data-bootstrap-switch]").each(function(){
    $(this).bootstrapSwitch('state', $(this).prop('checked'));
  });

  $('form').on('submit', function(e){
    e.preventDefault();
    var form = $(this)[0];
    var body = JSON.stringify({
      descricao: $('input[name="descricao"]').val(),
    });
    api_post('/tipo_os/', body).then(response => {
      toastr["success"]("Tipo de Ordem de Serviço #"+response.codigo+" criado.", "Sucesso");
      window.history.back();
    });
  });
});
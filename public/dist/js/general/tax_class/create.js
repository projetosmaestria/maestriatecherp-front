import { api_post } from "../../helpers/api/post.js";

$(function () {
  $("input[data-bootstrap-switch]").each(function(){
    $(this).bootstrapSwitch('state', $(this).prop('checked'));
  });

  $('form').on('submit', function(e){
    e.preventDefault();
    var form = $(this)[0];
    var body = JSON.stringify({
      codigo: $('input[name="codigo"]').val(),
      ncm: $('input[name="ncm"]').val(),
      ex: $('input[name="ex"]').val(),
      descricao: $('input[name="descricao"]').val()
    });
    api_post('/class_fiscal/', body).then(response => {
      toastr["success"]("Classificação Fiscal #"+response.codigo+" criada.", "Sucesso");
      window.history.back();
    });
  });
});
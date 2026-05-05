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
      ativo: $('[name="ativo"]').is(":checked") ? 'S' : 'N'
    });
    api_post('/enderecamento_setor/', body).then(response => {
      toastr["success"]("Setor #"+response.codigo+" criado.", "Sucesso");
      form.reset();
      window.location.href = base_url + '/purchase/addressing_sector';
    });
  });
});

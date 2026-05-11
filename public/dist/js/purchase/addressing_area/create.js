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
      ativo: $('[name="ativo"]').is(":checked") ? 'S' : 'N',
      exige_qtd_min_max: $('select[name="exige_qtd_min_max"]').val()
    });
    api_post('/enderecamento_area/', body).then(response => {
      toastr["success"]("Área #"+response.codigo+" criada.", "Sucesso");
      form.reset();
      window.location.href = base_url + '/purchase/addressing_area';
    });
  });
});

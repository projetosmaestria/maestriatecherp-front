import { api_get_id } from "../../helpers/api/get_id.js";
import { api_put } from "../../helpers/api/put.js";

$(function () {
  $("input[data-bootstrap-switch]").each(function(){
    $(this).bootstrapSwitch('state', $(this).prop('checked'));
  });

  api_get_id('/enderecamento_setor/', $("#id").val()).then(response => {
    if (response.ativo !== undefined) {
      $('input[name="ativo"]').bootstrapSwitch('state', response.ativo == true || response.ativo == 'S');
    } else if (response.situacao !== undefined) {
      $('input[name="ativo"]').bootstrapSwitch('state', response.situacao == 'A' || response.situacao == 'S');
    }
    $("input[name=descricao]").val(response.descricao);
  })

  $('form').on('submit', function(e){
    e.preventDefault();
    var body = JSON.stringify({
      descricao: $('input[name="descricao"]').val(),
      ativo: $('[name="ativo"]').is(":checked") ? 'S' : 'N'
    });
    api_put('/enderecamento_setor/', $("#id").val(), body).then(response => {
      toastr["success"]("Setor #"+$("#id").val()+" editado.", "Sucesso");
      window.location.href = base_url + '/purchase/addressing_sector';
    });
  });
});

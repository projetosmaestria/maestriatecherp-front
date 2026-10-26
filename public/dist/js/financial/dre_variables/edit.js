import { api_get_id } from "../../helpers/api/get_id.js";
import { api_put } from "../../helpers/api/put.js";

$(function () {
  api_get_id('/dre_variavel/', $("#id").val()).then(response => {
    if(response.ativo == 'S') {
      $("input[data-bootstrap-switch]").bootstrapSwitch('state', true);
    } else {
      $("input[data-bootstrap-switch]").bootstrapSwitch('state', false);
    }
    $("input[name=nome]").val(response.nome);
    $("input[name=identificador]").val(response.identificador);
    $("textarea[name=descricao]").val(response.descricao);
  });

  $('form').on('submit', function(e){
    e.preventDefault();
    var body = JSON.stringify({
      nome: $('input[name="nome"]').val(),
      identificador: $('input[name="identificador"]').val(),
      descricao: $('textarea[name="descricao"]').val(),
      ativo: $('[name="ativo"]').is(":checked") ? 'S' : 'N'
    });
    api_put('/dre_variavel/', $("#id").val(), body).then(response => {
      toastr["success"]("Variável #"+$("#id").val()+" editada.", "Sucesso");
      window.history.back();
    });
  });
});

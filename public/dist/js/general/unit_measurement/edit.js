import { api_get_id } from "../../helpers/api/get_id.js";
import { api_put } from "../../helpers/api/put.js";

$(function () {
  api_get_id('/unidade_medida/', $("#id").val()).then(response => {
    if(response.ativo == 'S') {
      $("input[data-bootstrap-switch]").bootstrapSwitch('state', true);
    } else {
      $("input[data-bootstrap-switch]").bootstrapSwitch('state', false);
    }
    $("input[name=descricao]").val(response.descricao);
    $('input[name="sigla"]').val(response.sigla);
    $('input[name="sigla_unidade_tributaria"]').val(response.sigla_unidade_tributaria);
    $('input[name="descricao_unidade_tributaria"]').val(response.descricao_unidade_tributaria);
    $('select[name="tipo_medida"]').val(response.tipo_medida);
  })
  $('form').on('submit', function(e){
    e.preventDefault();
    var form = $(this)[0];
    var body = JSON.stringify({
      sigla: $('input[name="sigla"]').val(),
      descricao: $('input[name="descricao"]').val(),
      sigla_unidade_tributaria: $('input[name="sigla_unidade_tributaria"]').val(),
      descricao_unidade_tributaria: $('input[name="descricao_unidade_tributaria"]').val(),
      tipo_medida: $('select[name="tipo_medida"]').val()
    });
    api_put('/unidade_medida/', $("#id").val(), body).then(response => {
      toastr["success"]("Unidade de Medida #"+$("#id").val()+" editada.", "Sucesso");
      window.history.back();
    });
  });
});
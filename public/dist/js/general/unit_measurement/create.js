import { api_post } from "../../helpers/api/post.js";

$(function () {
  $("input[data-bootstrap-switch]").each(function(){
    $(this).bootstrapSwitch('state', $(this).prop('checked'));
  });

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
    api_post('/unidade_medida/', body).then(response => {
      toastr["success"]("Unidade de Medida #"+response.codigo+" criada.", "Sucesso");
      window.history.back();
    });
  });

  $("#disable_unit_tribut").change(function() {
    if(this.checked) {
      $(".disable_unit_tribut").prop('disabled', false);

    } else {
      $(".disable_unit_tribut").prop('disabled', true);
    }
});

});


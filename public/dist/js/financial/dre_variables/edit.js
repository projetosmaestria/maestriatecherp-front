import { api_get_id } from "../../helpers/api/get_id.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";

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
    var body = {
      nome: $('input[name="nome"]').val(),
      identificador: $('input[name="identificador"]').val(),
      descricao: $('textarea[name="descricao"]').val(),
      ativo: $('[name="ativo"]').is(":checked") ? 'S' : 'N'
    };
    // 403 (permissão 1006.03) e 422 (dados) mostram a mensagem da API; os dados ficam na tela
    api_requisicao('PUT', '/dre_variavel/' + $("#id").val(), body).then(resultado => {
      if (!resultado.ok) {
        avisarErroApi(resultado, "Não foi possível salvar a variável");
        return;
      }
      toastr["success"]("Variável #"+$("#id").val()+" editada.", "Sucesso");
      window.history.back();
    });
  });
});

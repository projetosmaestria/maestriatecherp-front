import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";

$(function () {
  $("input[data-bootstrap-switch]").each(function(){
    $(this).bootstrapSwitch('state', $(this).prop('checked'));
  });

  $('form').on('submit', function(e){
    e.preventDefault();
    var body = {
      nome: $('input[name="nome"]').val(),
      identificador: $('input[name="identificador"]').val(),
      descricao: $('textarea[name="descricao"]').val(),
      ativo: $('[name="ativo"]').is(":checked") ? 'S' : 'N'
    };
    // 403 (permissão 1006.02) e 422 (dados) mostram a mensagem da API; os dados ficam na tela
    api_requisicao('POST', '/dre_variavel/', body).then(resultado => {
      if (!resultado.ok) {
        avisarErroApi(resultado, "Não foi possível salvar a variável");
        return;
      }
      toastr["success"]("Variável #"+resultado.dados.codigo+" criada.", "Sucesso");
      window.history.back();
    });
  });
});

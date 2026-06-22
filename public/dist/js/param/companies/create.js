import { api_post } from "../../helpers/api/post.js";

$(function () {
  $("input[data-bootstrap-switch]").each(function(){
    $(this).bootstrapSwitch('state', $(this).prop('checked'));
  });

  $('form').on('submit', function(e){
    e.preventDefault();
    var form = $(this)[0];
    var body = JSON.stringify({
        razao_social: $('input[name="razao_social"]').val(),
        nome_fantasia:$('input[name="nome_fantasia"]').val(),
        cnpj:$('input[name="cnpj"]').val(),
        inscricao:$('input[name="inscricao"]').val(),
        situacao:$('input[name="situacao"]').val(),
        data_cadastro:$('input[name="data_cadastro"]').val(),
        endereco:$('input[name="endereco"]').val(),
        numero:$('input[name="numero"]').val(),
        complemento:$('input[name="complemento"]').val(),
        bairrocep:$('input[name="nome"]').val(),
        cidadeestado:$('input[name="nome"]').val(),
        paistelefone:$('input[name="nome"]').val(),
        email:$('input[name="email"]').val(),
        ver_repetido: $('#ver_repetido').val(),
        ativo: $('[name="ativo"]').is(":checked") ? 'S' : 'N'
    });
    api_post('/empresa/', body).then(response => {
      toastr["success"]("Grupo #"+response.codigo+" criado.", "Sucesso");
      window.history.back();
    });
  });
});
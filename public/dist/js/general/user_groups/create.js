import { api_post } from "../../helpers/api/post.js";
import { get_modules_edit } from "./utils/list.js";

$(function () {
  $("input[data-bootstrap-switch]").each(function(){
    $(this).bootstrapSwitch('state', $(this).prop('checked'));
  });
  
  get_modules_edit()

  $('form').on('submit', function(e){
    e.preventDefault();
    let chk_opcoes = $('.chk_opcoes')
    let permissoes = []
    for(let i = 0; i < chk_opcoes.length; i ++){
      if(chk_opcoes[i].checked){
        permissoes.push(chk_opcoes[i].value)
      }
    }

    var form = $(this)[0];
    var body = JSON.stringify({
      permissoes,
      descricao: $('input[name="descricao"]').val(),
      ativo: $('[name="ativo"]').is(":checked") ? 'S' : 'N'
    });
    api_post('/grupo_usuario/', body).then(response => {
      toastr["success"]("Grupo de Usuário #"+response.codigo+" criado.", "Sucesso");
      window.history.back();
    });
  });
});
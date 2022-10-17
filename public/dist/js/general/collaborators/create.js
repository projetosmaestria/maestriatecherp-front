import { api_post } from "../../helpers/api/post.js";

$(function () {
  $("input[data-bootstrap-switch]").each(function(){
    $(this).bootstrapSwitch('state', $(this).prop('checked'));
  });

  $('form').on('submit', function(e){
    e.preventDefault();
    var form = $(this)[0];
    var body = JSON.stringify({
      nome: $('input[name="nome"]').val(),
      cpf: $('input[name="cpf"]').val(),
      rg: $('input[name="rg"]').val(),
      apelido: $('input[name="apelido"]').val(),
      ativo: $('[name="ativo"]').is(":checked") ? 'S' : 'N',
      telefone: $('input[name="telefone"]').val(),
      celular: $('input[name="celular"]').val(),
      cep: $('input[name="cep"]').val(),
      endereco: $('input[name="endereco"]').val(),
      tipo: $('[name="tipo"]').is(":checked") ? 'V' : 'F',
      data_nasc: $('input[name="data_nasc"]').val(),
      cidade: $('input[name="cidade"]').val(),
      estado: $('input[name="estado"]').val(),
      email: $('input[name="email"]').val(),
      complemento: $('input[name="complemento"]').val(),
      data_ativacao: $('input[name="data_ativacao"]').val(),
      data_nasc: $('input[name="data_nasc"]').val(),
      pais: '1058'
    });
    api_post('/colaborador/', body).then(response => {
      toastr["success"]("Colaborador #"+response.codigo+" criado.", "Sucesso");
      window.history.back();
    });
  });
});
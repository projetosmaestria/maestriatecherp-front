import { api_get_id } from "../../helpers/api/get_id.js";

$(function () {
  $("input[data-bootstrap-switch]").each(function(){
    $(this).bootstrapSwitch('state', $(this).prop('checked'));
  });

  api_get_id('/empresa/', $("#id").val()).then(response => {
    if(response.situacao == 'I') {
      $("input[data-bootstrap-switch]").bootstrapSwitch('disabled', false);
      $("input[data-bootstrap-switch]").bootstrapSwitch('state', false);
      $("input[data-bootstrap-switch]").bootstrapSwitch('disabled', true);
    }
    $("input[name=tipo][value=" + response.tipo + "]").prop('checked', true);
    $("input[name=razao_social]").val(response.razao_social);
    $("input[name=nome_fantasia]").val(response.nome_fantasia);
    $('input[name="cnpj"]').val(response.cnpj);
    $('input[name="inscricao"]').val(response.inscricao);
    $('input[name="situacao"]').val(response.situacao);
    $('input[name="data_cadastro"]').val(response.data_cadastro);
    $('input[name="endereco"]').val(response.endereco);
    $('input[name="numero"]').val(response.numero);
    $('input[name="complemento"]').val(response.complemento);
    $('input[name="bairro"]').val(response.bairro);
    $('input[name="cep"]').val(response.cep);
    $('input[name="cidade"]').val(response.cidade);
    $('input[name="estado"]').val(response.estado);
    $('input[name="pais"]').val(response.pais);
    $('input[name="telefone"]').val(response.telefone);
    $('input[name="email"]').val(response.email);
  })
});

import { api_get_id } from "../../helpers/api/get_id.js";

$(function () {
  $("input[data-bootstrap-switch]").each(function(){
    $(this).bootstrapSwitch('state', $(this).prop('checked'));
  });

  api_get_id('/cliente/', $("#id").val()).then(response => {
    if(response.ativo == 'N') {
      $("input[data-bootstrap-switch]").bootstrapSwitch('disabled', false);
      $("input[data-bootstrap-switch]").bootstrapSwitch('state', false);
      $("input[data-bootstrap-switch]").bootstrapSwitch('disabled', true);
    }
    $("input[name=tipo][value=" + response.tipo + "]").prop('checked', true);
    $("input[name=nome]").val(response.nome);
    $("input[name=doc]").val(response.doc);
    $('input[name="telefone"]').val(response.telefone);
    $('input[name="cep"]').val(response.cep);
    $('input[name="logradouro"]').val(response.endereco);
    $('input[name="numero"]').val(response.numero);
    $('input[name="bairro"]').val(response.bairro);
    $('input[name="complemento"]').val(response.complemento);
    $('input[name="cidade"]').val(response.cidade);
    $('select[name="estado"]').val(response.estado);
  })
});

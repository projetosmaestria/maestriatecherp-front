import { api_get_id } from "../../helpers/api/get_id.js";
import { api_put } from "../../helpers/api/put.js";

$(function () {
  api_get_id('/cliente/', $("#id").val()).then(response => {
    if(response.ativo == 'S') {
      $("input[data-bootstrap-switch]").bootstrapSwitch('state', true);
    } else {
      $("input[data-bootstrap-switch]").bootstrapSwitch('state', false);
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
  $('form').on('submit', function(e){
    e.preventDefault();
    var form = $(this)[0];
    var body = JSON.stringify({
      tipo: $('input[name="tipo"]').val(),
      nome: $('input[name="nome"]').val(),
      doc: $('input[name="doc"]').val(),
      ativo: $('[name="ativo"]').is(":checked") ? 'S' : 'N',
      telefone: $('input[name="telefone"]').val(),
      cep: $('input[name="cep"]').val(),
      endereco: $('input[name="logradouro"]').val(),
      numero: $('input[name="numero"]').val(),
      bairro: $('input[name="bairro"]').val(),
      complemento: $('input[name="complemento"]').val(),
      cidade: $('input[name="cidade"]').val(),
      estado: $('select[name="estado"]').val()
    });
    api_put('/cliente/', $("#id").val(), body).then(response => {
      toastr["success"]("Cliente #"+$("#id").val()+" editado.", "Sucesso");
      window.history.back();
    });
  });
});
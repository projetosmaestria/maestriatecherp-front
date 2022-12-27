import { api_get_id } from "../../helpers/api/get_id.js";
import { api_put } from "../../helpers/api/put.js";

$(function () {
  api_get_id('/fornecedor/', $("#id").val()).then(response => {
    if(response.ativo == 'S') {
      $("input[data-bootstrap-switch]").bootstrapSwitch('state', true);
    } else {
      $("input[data-bootstrap-switch]").bootstrapSwitch('state', false);
    }
    $("input[name=nome]").val(response.nome);
  })
  $('form').on('submit', function(e){
    e.preventDefault();
    var form = $(this)[0];
    var body = JSON.stringify({
      razao_social: $('input[name="razao_social"]').val(),
      nome_fantasia: $('input[name="nome_fantasia"]').val(),
      fis_jur: $('select[name="fis_jur"]').val(),
      regime_tribut: $('select[name="regime_tribut]"').val(),
      cnpj: $('input[name="cnpj"]').val(),
      contrib: $('input[name="contrib"]').val(),
      para_consumo: $('input[name="para_consumo"]').val(),
      inscricao: $('input[name="inscricao"]').val(),
      cod_cidade_ibge: $('input[name="cod_cidade_ibge"]').val(),
      ativo: $('[name="ativo"]').is(":checked") ? 'S' : 'N',
      telefone: $('input[name="telefone"]').val(),
      cep: $('input[name="cep"]').val(),
      endereco: $('input[name="logradouro"]').val(),
      numero: $('input[name="numero"]').val(),
      bairro: $('input[name="bairro"]').val(),
      complemento: $('input[name="complemento"]').val(),
      cidade: $('input[name="cidade"]').val(),
      estado: $('select[name="estado"]').val(),
      pais: '1058'
    });
    api_put('/fornecedor/', $("#id").val(), body).then(response => {
      toastr["success"]("Fornecedor #"+$("#id").val()+" editado.", "Sucesso");
      window.history.back();
    });
  });
});
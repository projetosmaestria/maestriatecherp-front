import { api_get_id } from "../../helpers/api/get_id.js";
import { api_put } from "../../helpers/api/put.js";

$(function () {
  api_get_id('/empresa/', $("#id").val()).then(response => {
    if(response.ativo == 'S') {
      $("input[data-bootstrap-switch]").bootstrapSwitch('state', true);
    } else {
      $("input[data-bootstrap-switch]").bootstrapSwitch('state', false);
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
    // Seleciona o valor de ver_repetido no select
    $('#ver_repetido').val(response.ver_repetido || 'N');
  })
  $('form').on('submit', function(e){
    e.preventDefault();
    var form = $(this)[0];
    var body = JSON.stringify({
        codigo: $("#id").val(),
        razao_social: $('input[name="razao_social"]').val(),
        nome_fantasia:$('input[name="nome_fantasia"]').val(),
        cnpj:$('input[name="cnpj"]').val(),
        inscricao:$('input[name="inscricao"]').val(),
        situacao:$('input[name="situacao"]').val(),
        data_cadastro:$('input[name="data_cadastro"]').val(),
        endereco:$('input[name="endereco"]').val(),
        numero:$('input[name="numero"]').val(),
        complemento:$('input[name="complemento"]').val(),
        bairro:$('input[name="bairro"]').val(),
        cep:$('input[name="cep"]').val(),
        cidade:$('input[name="cidade"]').val(),
        estado:$('input[name="estado"]').val(),
        pais:$('input[name="pais"]').val(),
        telefone:$('input[name="telefone"]').val(),
        email:$('input[name="email"]').val(),
        ver_repetido: $('#ver_repetido').val(),
        ativo: $('[name="ativo"]').is(":checked") ? 'S' : 'N'
    });
    api_put('/empresa/', $("#id").val(), body).then(response => {
      toastr["success"]("Empresa #"+$("#id").val()+" editada.", "Sucesso");
      window.history.back();
    });
  });
});
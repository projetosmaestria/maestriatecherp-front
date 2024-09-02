import { api_get_id } from "../../helpers/api/get_id.js";

$(function () {
  $("input[data-bootstrap-switch]").each(function(){
    $(this).bootstrapSwitch('state', $(this).prop('checked'));
  });

  api_get_id('/fornecedor/', $("#id").val()).then(response => {
    if(response.ativo == 'N') {
      $("input[data-bootstrap-switch]").bootstrapSwitch('disabled', false);
      $("input[data-bootstrap-switch]").bootstrapSwitch('state', false);
      $("input[data-bootstrap-switch]").bootstrapSwitch('disabled', true);
    }
    $("input[name=razao_social]").val(response.razao_social);
    $("input[name=nome_fantasia]").val(response.nome_fantasia);
    $("select[name=regime_tribut]").val(response.regime_tribut);
    $("select[name=ativ_empr]").val(response.ativ_empr);
    $("select[name=fis_jur]").val(response.fis_jur);
    $("input[name=cnpj]").val(response.cnpj);
    $("input[name=contrib]").val(response.contrib);
    $("input[name=para_consumo]").val(response.para_consumo);
    $("input[name=inscricao]").val(response.inscricao);
    $("input[name=cod_cidade_ibge]").val(response.cod_cidade_ibge);
    $("input[name=telefone]").val(response.telefone);
    $("input[name=email]").val(response.email);
    $("input[name=cep]").val(response.cep);
    $("input[name=logradouro]").val(response.endereco);
    $("input[name=numero]").val(response.numero);
    $("input[name=bairro]").val(response.bairro);
    $("input[name=complemento]").val(response.complemento);
    $("input[name=cidade]").val(response.cidade);
    $("select[name=estado]").val(response.estado);
    $("select[name=pais]").val(response.pais);
  })
});
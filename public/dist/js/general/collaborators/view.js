import { api_get_id } from "../../helpers/api/get_id.js";
import { get_collaborators_view } from "./utils/list.js";

$(function () {
  $("input[data-bootstrap-switch]").each(function(){
    $(this).bootstrapSwitch('state', $(this).prop('checked'));
  });

  api_get_id('/colaborador/', $("#id").val()).then(response => {
    if(response.ativo == 'N') {
      $("input[data-bootstrap-switch]").bootstrapSwitch('disabled', false);
      $("input[data-bootstrap-switch]").bootstrapSwitch('state', false);
      $("input[data-bootstrap-switch]").bootstrapSwitch('disabled', true);
    }
    $("select[name=tipo][value=" + response.tipo + "]").prop('checked', true);
    $("select[name=tipo]").val(response.tipo);
    $("input[name=nome]").val(response.nome);
    $("input[name=apelido]").val(response.apelido);
    $("input[name=cpf]").val(response.cpf);
    $("input[name=rg]").val(response.rg);
    $('input[name="telefone"]').val(response.telefone);
    $('input[name="cep"]').val(response.cep);
    $('input[name="endereco"]').val(response.endereco);
    $('input[name="numero"]').val(response.numero);
    $('input[name="bairro"]').val(response.bairro);
    $('input[name="complemento"]').val(response.complemento);
    $('input[name="cidade"]').val(response.cidade);
    $('select[name="estado"]').val(response.estado);
    $('input[name="data_ativacao"]').val(response.data_ativacao);
    $('input[name="data_nasc"]').val(response.data_nasc);
  })

  get_collaborators_view()
});

import { api_get_id } from "../../helpers/api/get_id.js";
import { api_put } from "../../helpers/api/put.js";

$(function () {
  api_get_id('/plano_financeiro/', $("#id").val()).then(response => {
    if(response.ativo == 'S') {
      $("input[data-bootstrap-switch]").bootstrapSwitch('state', true);
    } else {
      $("input[data-bootstrap-switch]").bootstrapSwitch('state', false);
    }
    $("input[name=nome]").val(response.nome);
    $("input[name=tipo][value=" + response.tipo + "]").prop('checked', true);
    $("input[name=superior][value=" + response.superior + "]").prop('checked', true);
    $("input[name=cod_contabil]").val(response.cod_contabil);
    $("input[name=id_codigo_contabil]").val(response.id_codigo_contabil);
    $("input[name=receita_id]").val(response.receita_id);
    $("input[name=superior]").val(response.superior);
    $("select[name=tipo_conta]").val(response.tipo_conta);
    $("select[name=tipo]").val(response.tipo);
    $("select[name=receita_despesa]").val(response.receita_despesa);
    $("select[name=plano_contas]").val(response.plano_contas)
  })
  $('form').on('submit', function(e){
    e.preventDefault();
    var form = $(this)[0];
    var body = JSON.stringify({
      nome: $('input[name="nome"]').val(),
      tipo_conta: $('select[name="tipo_conta"]').val(),
      tipo: $('select[name="tipo"]').val(),
      superior: $('input[name="superior"]').val(),
      plano_contas: $('select[name="plano_contas"]').val(),
      ativo: $('[name="ativo"]').is(":checked") ? 'S' : 'N'
    });
    api_put('/plano_financeiro/', $("#id").val(), body).then(response => {
      toastr["success"]("Plano Financeiro #"+$("#id").val()+" editado.", "Sucesso");
      window.history.back();
    });
  });
});
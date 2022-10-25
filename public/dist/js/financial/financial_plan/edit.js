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
    $("input[name=plano_contas][value=" + response.plano_contas + "]").prop('checked', true);
    $("input[name=tipo][value=" + response.tipo + "]").prop('checked', true);
    $("input[name=superior][value=" + response.superior + "]").prop('checked', true);
    $("input[name=cod_contabil]").val(response.cod_contabil);
    $("input[name=tipo_conta][value=" + response.tipo_conta + "]").prop('checked', true);
    $("input[name=receita_despesa]").val(response.receita_despesa);
    $("input[name=id_codigo_contabil]").val(response.id_codigo_contabil);
    $("input[name=receita_id]").val(response.receita_id);
  })
  $('form').on('submit', function(e){
    e.preventDefault();
    var form = $(this)[0];
    var body = JSON.stringify({
      nome: $('input[name="nome"]').val(),
      ativo: $('[name="ativo"]').is(":checked") ? 'S' : 'N'
    });
    api_put('/plano_financeiro/', $("#id").val(), body).then(response => {
      toastr["success"]("Plano Financeiro #"+$("#id").val()+" editado.", "Sucesso");
      window.history.back();
    });
  });
});
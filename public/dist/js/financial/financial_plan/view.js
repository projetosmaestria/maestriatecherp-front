import { api_get_id } from "../../helpers/api/get_id.js";

$(function () {
  $("input[data-bootstrap-switch]").each(function(){
    $(this).bootstrapSwitch('state', $(this).prop('checked'));
  });

  api_get_id('/plano_financeiro/', $("#id").val()).then(response => {
    if(response.ativo == 'N') {
      $("input[data-bootstrap-switch]").bootstrapSwitch('disabled', false);
      $("input[data-bootstrap-switch]").bootstrapSwitch('state', false);
      $("input[data-bootstrap-switch]").bootstrapSwitch('disabled', true);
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
});

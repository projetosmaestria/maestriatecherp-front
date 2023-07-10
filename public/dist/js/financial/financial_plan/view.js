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
    $("input[name=codigo]").val(response.codigo);
    $("input[name=nome]").val(response.nome);
    $("input[name=plano_contas][value=" + response.plano_contas + "]").prop('checked', true);
    $("input[name=cod_contabil]").val(response.cod_contabil);
    $("input[name=receita_despesa]").val(response.receita_despesa);
    $("input[name=id_codigo_contabil]").val(response.id_codigo_contabil);
    $("input[name=receita_id]").val(response.receita_id);
    $("select[name=tipo_conta]").val(response.tipo_conta);
    $("select[name=tipo]").val(response.tipo);
    $("select[name=receita_despesa]").val(response.receita_despesa);
    $("input[name=superior]").val(response.superior);
    $("select[name=plano_contas]").val(response.plano_contas);
  })
});

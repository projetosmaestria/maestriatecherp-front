import { api_get_id } from "../../helpers/api/get_id.js";

$(function () {
  $("input[data-bootstrap-switch]").each(function(){
    $(this).bootstrapSwitch('state', $(this).prop('checked'));
  });

  api_get_id('/tipo_recebimento/', $("#id").val()).then(response => {
    if(response.ativo == 'N') {
      $("input[data-bootstrap-switch]").bootstrapSwitch('disabled', false);
      $("input[data-bootstrap-switch]").bootstrapSwitch('state', false);
      $("input[data-bootstrap-switch]").bootstrapSwitch('disabled', true);
    }
    $("input[name=descricao]").val(response.descricao);
    $("input[name=filial]").val(response.filial);
    $("input[name=filial]").val(response.filial + " - " + response.empresa.razao_social);
    $("input[name=prazo_medio]").val(response.prazo_medio);
    $("input[name=acrescimo]").val(response.acrescimo);
    $("input[name=desconto]").val(response.desconto);
    $("input[name=num_parcelas]").val(response.num_parcelas);
    $("input[name=intervalo]").val(response.intervalo);
    $("input[name=dias_entrada]").val(response.dias_entrada);
    $("input[name=desc_maximo]").val(response.desc_maximo);
    $("select[name=tipo_juros]").val(response.tipo_juros);
  })
});

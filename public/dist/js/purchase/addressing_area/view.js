import { api_get_id } from "../../helpers/api/get_id.js";

$(function () {
  api_get_id('/enderecamento_area/', $("#id").val()).then(response => {
    $('input[name="ativo"]').bootstrapSwitch('state', response.situacao == 'A');
    $("input[name=descricao]").val(response.descricao);
    $("select[name=exige_qtd_min_max]").val(response.exige_qtd_min_max || 'N');
  })
});

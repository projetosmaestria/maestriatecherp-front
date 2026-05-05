import { api_get_id } from "../../helpers/api/get_id.js";

$(function () {
  api_get_id('/enderecamento_setor/', $("#id").val()).then(response => {
    $('input[name="ativo"]').bootstrapSwitch('state', response.situacao == 'A');
    $("input[name=descricao]").val(response.descricao);
  })
});

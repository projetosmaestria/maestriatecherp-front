import { api_get_id } from "../../helpers/api/get_id.js";

$(function () {
  api_get_id('/modelo_veic/', $("#id").val()).then(response => {
    console.log(response);
    $("input[name=descricao]").val(response.descricao);
  })
});

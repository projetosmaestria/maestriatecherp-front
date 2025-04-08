import { api_get_id } from "../../helpers/api/get_id.js";

$(function () {
  api_get_id('/dispositivo_model/', $("#id").val()).then(response => {
    $("input[name=descricao]").val(response.descricao);
  })
});

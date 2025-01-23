import { api_get_id } from "../../helpers/api/get_id.js";
import { api_put } from "../../helpers/api/put.js";

$(function () {
  api_get_id('/status/', $("#id").val()).then(response => {

    if (response.situacao == 'True') {
      $("input[data-bootstrap-switch]").bootstrapSwitch('state', true);
    } else {
      $("input[data-bootstrap-switch]").bootstrapSwitch('state', false);
    }
    $("input[name=situcao]").val(response.situacao);
    $("input[name=descricao]").val(response.descricao);

    // Converter cor de decimal para hexadecimal
    let hexColor = Number(response.cor).toString(16).padStart(6, '0');
    $("input[name=colorBox]").val(`#${hexColor}`);
  });

  $('form').on('submit', function(e) {
    e.preventDefault();
    var form = $(this)[0];
    const hexColor = $('input[name="colorBox"]').val().replace('#', '');
    const decimaColor = parseInt(hexColor, 16);

    var body = JSON.stringify({
      descricao: $('input[name="descricao"]').val(),
      cor: decimaColor,
      ativo: $('[name="situacao"]').is(":checked") ? 'True' : 'False'
    });
    api_put('/status/', $("#id").val(), body).then(response => {
      toastr["success"]("Status #" + $("#id").val() + " editado.", "Sucesso");
      window.history.back();
    });
  });
});

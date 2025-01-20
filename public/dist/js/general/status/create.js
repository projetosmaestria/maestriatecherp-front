import { api_post } from "../../helpers/api/post.js";

$(function () {
  $("input[data-bootstrap-switch]").each(function(){
    $(this).bootstrapSwitch('state', $(this).prop('checked'));
  });

  $('form').on('submit', function(e){
    e.preventDefault();
    var form = $(this)[0];

    const hexColor = $('input[name="colorBox"]').val().replace('#', '');
    const decimalColor = parseInt(hexColor, 16);

    var body = JSON.stringify({
      descricao: $('input[name="descricao"]').val(),
      cor: decimalColor,
      situacao: $('[name="situacao"]').is(":checked") ? 'True' : 'False'
    });

    api_post('/status/', body).then(response => {
      toastr["success"]("Status #"+response.codigo+" criada.", "Sucesso");
      window.history.back();
    });
  });
});
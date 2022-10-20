import { api_post } from "../../helpers/api/post.js";

$(function () {
  $("input[data-bootstrap-switch]").each(function(){
    $(this).bootstrapSwitch('state', $(this).prop('checked'));
  });

  $('form').on('submit', function(e){
    e.preventDefault();
    var form = $(this)[0];
    var body = JSON.stringify({
      nome: $('input[name="nome"]').val(),
      filial: $('input[name="filial"]').val(),
      tipo_juros: $('input[name="tipo_juros"]').val(),
      juros: $('input[name="juros"]').val(),
      multa: $('input[name="multa"]').val(),
      dinheiro: $('[name="dinheiro"]').is(":checked") ? 'S' : 'N',
      cobranca: $('[name="cobranca"]').is(":checked") ? 'S' : 'N',
      conta: $('input[name="conta"]').val(),
      ativo: $('[name="ativo"]').is(":checked") ? 'S' : 'N'
    });
    api_post('/tipo_recebimento/', body).then(response => {
      toastr["success"]("Tipo de Pagamento/Recebimento #"+response.codigo+" criado.", "Sucesso");
      window.history.back();
    });
  });
});
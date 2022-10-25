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
      plano_contas: $('input[name="plano_contas"]').is(":checked") ? 'P' : 'N',
      tipo: $('input[name="tipo"]').is(":checked") ? 'O' : 'P',
      superior: $('input[name="superior"]').val(),
      cod_contabil: $('input[name="cod_contabil"]').val(),
      tipo_conta: $('[name="tipo_conta"]').is(":checked") ? 'A' : 'P' ? 'R',
      receita_despesa: $('input[name="receita_despesa"]').val(),
      id_codigo_contabil: $('input[name="id_codigo_contabil"]').val(),
      receita_id: $('input[name="receita_id"]').val(),
      ativo: $('[name="ativo"]').is(":checked") ? 'S' : 'N'
    });
    api_post('/plano_financeiro/', body).then(response => {
      toastr["success"]("Plano Financeiro #"+response.codigo+" criado.", "Sucesso");
      window.history.back();
    });
  });
});
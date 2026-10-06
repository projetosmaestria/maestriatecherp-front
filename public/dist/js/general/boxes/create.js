import { api_get } from "../../helpers/api/get.js";
import { api_post } from "../../helpers/api/post.js";

$(function () {
  $("input[data-bootstrap-switch]").each(function(){
    $(this).bootstrapSwitch('state', $(this).prop('checked'));
  });

  // Carrega empresas
  api_get('/empresa', { limit: 100 }).then(response => {
    const empresas = response && response.data ? response.data : (Array.isArray(response) ? response : []);
    const select = $("#empresa_id");
    select.empty();
    select.append('<option value="">Selecione a empresa...</option>');
    empresas.forEach(emp => {
      select.append(`<option value="${emp.codigo}">${emp.codigo} - ${emp.razao_social || emp.nome_fantasia}</option>`);
    });
    if (empresas.length === 1) {
      select.val(empresas[0].codigo);
    }
  });

  $('form').on('submit', function(e){
    e.preventDefault();
    var body = JSON.stringify({
      empresa_id: $('select[name="empresa_id"]').val(),
      codigo: $('input[name="codigo"]').val(),
      nome: $('input[name="nome"]').val(),
      situacao: $('select[name="situacao"]').val() || 'LIVRE',
      ativo: $('[name="ativo"]').is(":checked") ? 'S' : 'N'
    });
    api_post('/caixa_carrinho/', body).then(response => {
      toastr["success"]("Caixa / Carrinho cadastrado com sucesso.", "Sucesso");
      window.history.back();
    }).catch(err => {
      toastr["error"](err.message || "Erro ao salvar caixa.", "Erro");
    });
  });
});

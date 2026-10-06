import { api_get } from "../../helpers/api/get.js";
import { api_get_id } from "../../helpers/api/get_id.js";
import { api_put } from "../../helpers/api/put.js";

$(function () {
  const id = $("#id").val();

  // Carrega empresas primeiro e depois os dados do caixa
  api_get('/empresa', { limit: 100 }).then(response => {
    const empresas = response && response.data ? response.data : (Array.isArray(response) ? response : []);
    const select = $("#empresa_id");
    select.empty();
    select.append('<option value="">Selecione a empresa...</option>');
    empresas.forEach(emp => {
      select.append(`<option value="${emp.codigo}">${emp.codigo} - ${emp.razao_social || emp.nome_fantasia}</option>`);
    });

    return api_get('/caixa_carrinho/' + id);
  }).then(caixa => {
    if (!caixa) return;

    if (caixa.ativo == 'S') {
      $("input[data-bootstrap-switch]").bootstrapSwitch('state', true);
    } else {
      $("input[data-bootstrap-switch]").bootstrapSwitch('state', false);
    }

    $("#empresa_id").val(caixa.empresa_id);
    $("#codigo").val(caixa.codigo);
    $("#nome").val(caixa.nome);
    $("#situacao").val(caixa.situacao);

    if (caixa.situacao === 'EM_USO') {
      const usuario = caixa.usuario_atual ? (caixa.usuario_atual.nome || caixa.usuario_atual.apelido) : `Usuário #${caixa.usuario_atual_id}`;
      const pedido = caixa.pedido_atual_id ? `#${caixa.pedido_atual_id}` : 'Sem pedido';
      const dataVinc = caixa.data_vinculo ? moment(caixa.data_vinculo).format("DD/MM/YYYY HH:mm") : '-';
      $("#textoInfoUso").html(`Este caixa está em uso por <b>${usuario}</b> vinculado ao pedido <b>${pedido}</b> desde <b>${dataVinc}</b>.`);
      $("#blocoInfoUso").removeClass("d-none");
    }
  }).catch(err => {
    console.error("Erro ao carregar dados:", err);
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
    api_put('/caixa_carrinho/', id, body).then(response => {
      toastr["success"]("Caixa / Carrinho #" + id + " editado com sucesso.", "Sucesso");
      window.history.back();
    }).catch(err => {
      toastr["error"](err.message || "Erro ao editar caixa.", "Erro");
    });
  });
});

import { api_get } from "../../helpers/api/get.js";

$(function () {
  const id = $("#id").val();

  $("input[data-bootstrap-switch]").each(function(){
    $(this).bootstrapSwitch('state', $(this).prop('checked'));
  });

  api_get('/empresa', { limit: 100 }).then(response => {
    const empresas = response && response.data ? response.data : (Array.isArray(response) ? response : []);
    const select = $("#empresa_id");
    select.empty();
    empresas.forEach(emp => {
      select.append(`<option value="${emp.codigo}">${emp.codigo} - ${emp.razao_social || emp.nome_fantasia}</option>`);
    });

    return api_get('/caixa_carrinho/' + id);
  }).then(caixa => {
    if (!caixa) return;

    if (caixa.ativo == 'N') {
      $("input[data-bootstrap-switch]").bootstrapSwitch('disabled', false);
      $("input[data-bootstrap-switch]").bootstrapSwitch('state', false);
      $("input[data-bootstrap-switch]").bootstrapSwitch('disabled', true);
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
});

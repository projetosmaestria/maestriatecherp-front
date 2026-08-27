import { api_get_id } from "../../helpers/api/get_id.js";
import { api_put } from "../../helpers/api/put.js";
import { render_permissoes } from "./utils/permissions.js";

let colaborador = {};

$(function () {
  api_get_id('/colaborador/', $('#id').val()).then(response => {
    colaborador = response;
    $('#nome-colaborador').text(response.nome);
    render_permissoes(response.permissoes);
  });

  $('#form-permissoes').on('submit', function (e) {
    e.preventDefault();

    let permissoes = [];
    $('.chk_opcoes:checked').each(function () {
      permissoes.push($(this).val());
    });

    var body = JSON.stringify({
      permissoes,
      cod_centrocusto: colaborador.cod_centrocusto,
      tipo: colaborador.tipo,
      nome: colaborador.nome,
      cpf: colaborador.cpf,
      rg: colaborador.rg,
      ativo: colaborador.ativo,
      telefone: colaborador.telefone,
      cep: colaborador.cep,
      endereco: colaborador.endereco,
      numero: colaborador.numero,
      bairro: colaborador.bairro,
      complemento: colaborador.complemento,
      cidade: colaborador.cidade,
      estado: colaborador.estado,
      data_ativacao: colaborador.data_ativacao,
      data_nasc: colaborador.data_nasc,
      pais: colaborador.pais || '1058'
    });

    api_put('/colaborador/', $('#id').val(), body).then(() => {
      toastr['success']('Permissões do colaborador #' + $('#id').val() + ' atualizadas.', 'Sucesso');
      window.history.back();
    });
  });
});

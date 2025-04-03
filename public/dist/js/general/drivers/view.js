import { api_get_id } from "../../helpers/api/get_id.js";

$(function () {
  $("input[data-bootstrap-switch]").each(function () {
    $(this).bootstrapSwitch("state", $(this).prop("checked"));
  });

  api_get_id("/motorista/", $("#id").val()).then((response) => {
    $("input[name='nome']").val(response.nome);
    $("input[name='cpf']").val(response.cpf);
    $("input[name='cnh']").val(response.cnh);
    $("#categoria").val(response.categoria);
    $("input[name='validade']").val(response.validade);
    $("input[name='data_cadastro']").val(response.data_cadastro);

    if (response.veiculos && response.veiculos.length > 0) {
      response.veiculos.forEach((veiculo) => {
        adicionarVeiculoNaTabela(veiculo);
      });
    }
  });

  // Função para adicionar veículo na tabela
  function adicionarVeiculoNaTabela(veiculos) {
    var rowId =
      "veiculos-" + Date.now() + "-" + Math.floor(Math.random() * 1000);

    var newRow = `
      <tr id="${rowId}">
        <td class="sequencia"></td>
        <td>${veiculos.codigo}</td>
        <td>${veiculos.placa}</td>
        <td>${veiculos.modelo.descricao}</td>
        <td>${veiculos.marca.descricao}</td>
        <td>${veiculos.ano}</td>
        <td class="text-center">
          <button type="button" class="btn btn-xs btn-danger btn-remove-veiculo" data-row-id="${rowId}" disable>
            <i class="fas fa-trash"></i>
          </button>
        </td>
        <td class="d-none">
          <input type="hidden" name="veiculos[${veiculos.codigo}][id]" value="${
      veiculos.codigos
    }">
          <input type="hidden" name="veiculos[${
            veiculos.codigo
          }][placa]" value="${veiculos.placa}">
        </td>
      </tr>
    `;

    $("#datatable-veiculos").append(newRow);
    atualizarSequencias();
  }

  function atualizarSequencias() {
    $("#datatable-veiculos tr").each(function (index) {
      $(this)
        .find(".sequencia")
        .text(index + 1);
    });
  }
});

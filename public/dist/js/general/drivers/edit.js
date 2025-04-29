import { api_get_id } from "../../helpers/api/get_id.js";
import { api_put } from "../../helpers/api/put.js";
import { api_post } from "../../helpers/api/post.js";
import { api_delete } from "../../helpers/api/delete.js";
import { api_get } from "../../helpers/api/get.js";
import { datatable as dtVeiculo } from "../vehicles/utils/datatable.js";

$(function () {
  async function obterVinculosMotorista(motoristaId) {
    try {
      const response = await api_get(
        `/motorista_veiculo?motorista_id=${motoristaId}`
      );
      return response.data || [];
    } catch (error) {
      console.error("Erro ao obter vínculos do motorista:", error);
      throw error;
    }
  }

  function adicionarVeiculoNaTabela(veiculo) {
    const codigoVeiculo = parseInt(veiculo.codigo || veiculo.id);
    if (isNaN(codigoVeiculo)) {
      toastr["error"]("Código do veículo inválido", "Erro");
      return false;
    }

    const veiculoExistente =
      $(`#datatable-veiculos tr td:nth-child(2):contains(${codigoVeiculo})`)
        .length > 0;
    if (veiculoExistente) {
      toastr["warning"]("Veículo já adicionado", "Aviso");
      return false;
    }

    // Padroniza o formato dos dados
    const marcaDesc = veiculo.marca?.descricao || veiculo.marca;
    const modeloDesc = veiculo.modelo?.descricao || veiculo.modelo;
    const placa = veiculo.placa;
    const ano = veiculo.ano;

    var rowId =
      "veiculos-" + Date.now() + "-" + Math.floor(Math.random() * 1000);

    var newRow = `
      <tr id="${rowId}">
        <td class="sequencia"></td>
        <td>${codigoVeiculo}</td>
        <td>${placa}</td>
        <td>${modeloDesc}</td>
        <td>${marcaDesc}</td>
        <td>${ano}</td>
        <td class="text-center">
          <button type="button" class="btn btn-xs btn-danger btn-remove-veiculo" data-row-id="${rowId}">
            <i class="fas fa-trash"></i>
          </button>
        </td>
        <td class="d-none">
          <input type="hidden" name="veiculos[]" value="${codigoVeiculo}">
        </td>
      </tr>
    `;

    $("#datatable-veiculos").append(newRow);
    atualizarSequencias();
    return true;
  }

  function atualizarSequencias() {
    $("#datatable-veiculos tr").each(function (index) {
      $(this)
        .find(".sequencia")
        .text(index + 1);
    });
  }

  function abrirModalVeiculos() {
    $("#datatable-veiculo").DataTable().destroy();
    $("#datatable-veiculo tbody").off("click");

    dtVeiculo(true, "#datatable-veiculo");

    $("#datatable-veiculo tbody").on("click", "tr", function () {
      var rowNodes = this.childNodes;
      var veiculo = {
        codigo: rowNodes[0].textContent,
        placa: rowNodes[1].textContent,
        frota: rowNodes[3].textContent,
        marca: rowNodes[2].textContent.split(" / ")[0],
        modelo: rowNodes[2].textContent.split(" / ")[1],
        ano: rowNodes[4].textContent,
      };

      adicionarVeiculoNaTabela(veiculo);
      $("#modal-veiculo").modal("hide");
    });

    $("#modal-veiculo").modal("show");
  }

  function obterCodigosVeiculosDaTabela() {
    const codigos = [];
    $("#datatable-veiculos tr").each(function () {
      const codigo = $(this).find("td:eq(1)").text().trim();
      if (codigo && !isNaN(parseInt(codigo))) {
        codigos.push(codigo);
      }
    });
    return codigos;
  }

  async function atualizarVeiculosDoMotorista(motoristaId) {
    try {
      motoristaId = parseInt(motoristaId);
      if (isNaN(motoristaId)) {
        throw new Error("ID do motorista inválido");
      }

      // Obter veículos atuais na tabela
      const veiculosAtuais = [];
      $("#datatable-veiculos tr").each(function () {
        const codigo = $(this).find("td:eq(1)").text().trim();
        if (codigo && !isNaN(parseInt(codigo))) {
          veiculosAtuais.push(parseInt(codigo));
        }
      });

      return veiculosAtuais;
    } catch (error) {
      console.error("Erro ao obter veículos do motorista:", error);
      throw error;
    }
  }

  api_get_id("/motorista/", $("#id").val()).then((response) => {
    $("input[name='nome']").val(response.nome);
    $("input[name='cpf']").val(response.cpf);
    $("input[name='cnh']").val(response.cnh);
    $("#categoria").val(response.categoria);
    $("input[name='validade']").val(response.validade);
    $("input[name='data_cadastro']").val(response.data_cadastro);

    if (response.veiculos && response.veiculos.length > 0) {
      response.veiculos.forEach((veiculo) => {
        adicionarVeiculoNaTabela({
          codigo: veiculo.codigo,
          placa: veiculo.placa,
          modelo: veiculo.modelo,
          marca: veiculo.marca,
          ano: veiculo.ano,
        });
      });
    }
  });

  $("#btnModalVeiculo").on("click", () => {
    abrirModalVeiculos();
  });

  $(document).on("click", ".btn-remove-veiculo", function () {
    var rowId = $(this).data("row-id");
    $("#" + rowId).remove();
    atualizarSequencias();
  });

  $("form").on("submit", async function (e) {
    e.preventDefault();

    try {
      // Obter lista de veículos atual
      const veiculos = await atualizarVeiculosDoMotorista($("#id").val());

      // Preparar dados completos para envio
      const body = {
        nome: $('input[name="nome"]').val(),
        cpf: $('input[name="cpf"]').val(),
        cnh: $('input[name="cnh"]').val(),
        categoria: $("#categoria").val(),
        validade: $('input[name="validade"]').val(),
        data_cadastro: $('input[name="data_cadastro"]').val(),
        veiculos: veiculos, // Inclui a lista de veículos
      };

      // Enviar tudo em uma única requisição
      const response = await api_put(
        "/motorista/",
        $("#id").val(),
        JSON.stringify(body)
      );

      toastr["success"](
        "Motorista #" + $("#id").val() + " editado com sucesso.",
        "Sucesso"
      );
      window.history.back();
    } catch (error) {
      toastr["error"](
        "Erro ao atualizar motorista: " +
          (error.message || "Erro desconhecido"),
        "Erro"
      );
      console.error("Erro completo:", error);
    }
  });

  $("#modal-veiculo").on("hidden.bs.modal", function () {
    $("#datatable-veiculo").DataTable().destroy();
    $("#datatable-veiculo tbody").empty();
  });
});

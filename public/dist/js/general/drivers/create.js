import { api_post } from "../../helpers/api/post.js";
import { datatable as dtVeiculo } from "../vehicles/utils/datatable.js";

$(function () {
  $("input[data-bootstrap-switch]").each(function () {
    $(this).bootstrapSwitch("state", $(this).prop("checked"));
  });

  $("form").on("submit", function (e) {
    e.preventDefault();
    var form = $(this)[0];

    var body = JSON.stringify({
      nome: $('input[name="nome"]').val(),
      cpf: $('input[name="cpf"]').val(),
      cnh: $('input[name="cnh"]').val(),
      categoria: $("#categoria").val(),
      validade: $('input[name="validade"]').val(),
      data_cadastro: $('input[name="data_cadastro"]').val(),
    });

    api_post("/motorista/", body)
      .then((motoristaResponse) => {
        if ($("#datatable-veiculos tr").length > 0) {
          const promises = [];

          $("#datatable-veiculos tr").each(function () {
            const codigo = $(this).find("td:eq(1)").text();
            const veiculoBody = JSON.stringify({
              motorista_id: motoristaResponse.id,
              veiculo_id: codigo,
              ativo: "SIM",
            });

            promises.push(api_post("/motorista_veiculo/", veiculoBody));
          });

          return Promise.all(promises).then(() => {
            toastr.success(
              `Motorista #${motoristaResponse.id} criado e ${promises.length} veículo(s) associado(s) com sucesso.`,
              "Sucesso"
            );
            form.reset();
            window.location.href = base_url + '/general/drivers';
          });
        } else {
          toastr.success(
            `Motorista #${motoristaResponse.id} criado com sucesso (sem veículos associados).`,
            "Sucesso"
          );
          form.reset();
          window.location.href = base_url + '/general/drivers';
          return Promise.resolve();
        }
      })
      .catch((error) => {
        console.error("Erro no processo:", error);
        toastr.error(
          "Erro no processo: " + (error.message || "Erro desconhecido"),
          "Erro"
        );
      });
  });

  function getVeiculos() {
    $("#datatable-veiculo").DataTable().destroy();
    $("#datatable-veiculo tbody").off("click");

    dtVeiculo(true, "#datatable-veiculo");

    $("#datatable-veiculo tbody").on("click", "tr", function () {
      var rowNodes = this.childNodes;
      SetVeiculos(rowNodes);
      $("#modal-veiculo").modal("hide");
    });

    $("#modal-veiculo").modal("show");
  }

  function SetVeiculos(rowNodes) {
    var codigo = rowNodes[0].textContent;
    var placa = rowNodes[1].textContent;

    // Verifica se já existe um veículo com o mesmo código na tabela VISÍVEL
    var veiculoExistente = false;
    $("#datatable-veiculos tr").each(function () {
      if ($(this).find("td:eq(1)").text() === codigo) {
        veiculoExistente = true;
        return false; // Sai do loop each
      }
    });

    if (veiculoExistente) {
      Swal.fire({
        title: "Atenção",
        text: "Este veículo já foi adicionado!",
        icon: "warning",
      });
      return;
    }

    var veiculo = rowNodes[2].textContent;
    var frota = rowNodes[3].textContent;
    var ano = rowNodes[4].textContent;

    var marcaModelo = veiculo.split(" / ");
    var marca = marcaModelo[0];
    var modelo = marcaModelo[1];

    var rowId =
      "veiculo-" + Date.now() + "-" + Math.floor(Math.random() * 1000);

    var newRow = `
        <tr id="${rowId}">
            <td class="sequencia"></td>
            <td>${codigo}</td>
            <td>${placa}</td>
            <td>${modelo}</td>
            <td>${marca}</td>
            <td>${ano}</td>
            <td class="text-center">
                <button type="button" class="btn btn-xs btn-danger btn-remove-veiculo" data-row-id="${rowId}">
                    <i class="fas fa-trash"></i>
                </button>
            </td>
            <td class="d-none">
                <input type="hidden" name="veiculos[${codigo}][codigo]" value="${codigo}">
                <input type="hidden" name="veiculos[${codigo}][placa]" value="${placa}">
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

  $(document).on("click", ".btn-remove-veiculo", function () {
    var rowId = $(this).data("row-id");
    $("#" + rowId).remove();
    atualizarSequencias();
  });

  $("#modal-veiculo").on("hidden.bs.modal", function () {
    $("#datatable-veiculo").DataTable().destroy();
    $("#datatable-veiculo tbody").empty();
  });

  $("#btnModalVeiculo").on("click", () => {
    getVeiculos();
  });
});

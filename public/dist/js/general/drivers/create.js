import { api_post } from "../../helpers/api/post.js";
import { datatable as dtVeiculo } from "../vehicles/utils/datatable.js";

$(function () {
  $("input[data-bootstrap-switch]").each(function () {
    $(this).bootstrapSwitch("state", $(this).prop("checked"));
  });

  $("form").on("submit", function (e) {
    e.preventDefault();
    var form = $(this)[0];
    
    // Primeiro cria o motorista
    var body = JSON.stringify({
      nome: $('input[name="nome"]').val(),
      cpf: $('input[name="cpf"]').val(),
      cnh: $('input[name="cnh"]').val(),
      categoria: $('#categoria').val(),
      validade: $('input[name="validade"]').val(),
      data_cadastro: $('input[name="data_cadastro"]').val(),
    });
    
    api_post("/motoristas/", body).then((response) => {
      toastr["success"](
        "Motorista #" + response.id + " criado.",
        "Sucesso"
      );
      
      if ($("#datatable-veiculos tr").length > 0) {
        var veiculos = [];
        
        $("#datatable-veiculos tr").each(function() {
          var codigo = $(this).find("td:eq(1)").text();
          veiculos.push({
            motorista_id: response.id,
            veiculo_id: codigo,
            ativo: 'S',
          });
        });
        
        api_post("/motorista_veiculo/", JSON.stringify(veiculos)).then(() => {
          toastr["success"](
            "Veículos associados ao motorista com sucesso.",
            "Sucesso"
          );
          window.history.back();
        }).catch(error => {
          toastr["error"](
            "Erro ao associar veículos: " + error.message,
            "Erro"
          );
          window.history.back();
        });
      } else {
        window.history.back();
      }
    }).catch(error => {
      toastr["error"](
        "Erro ao criar motorista: " + error.message,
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

    if (
      $("#datatable-veiculos").find('td:contains("' + codigo + '"):first')
        .length > 0
    ) {
      alert("Este veículo já foi adicionado!");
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

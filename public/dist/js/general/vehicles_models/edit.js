import { api_get } from "../../helpers/api/get.js";
import { api_get_id } from "../../helpers/api/get_id.js";
import { api_put } from "../../helpers/api/put.js";
import { datatable as dtMarcaVeic } from "../vehicles_brands/utils/datatable.js";

$(function () {
  api_get_id('/modelo_veic/', $("#id").val()).then(response => {
    $("input[name=descricao]").val(response.descricao);
    $("input[name=marca_id]").val(response.marca);
    $("input[name=marca]").text(response.marca.codigo + " / " + response.marca.descricao );
    $('#marca').text(response.marca.codigo + " / " + response.marca.descricao);
  })
  $('form').on('submit', function(e){
    e.preventDefault();
    var form = $(this)[0];
    var body = JSON.stringify({
      descricao: $('input[name="descricao"]').val(),
      marca: $('input[name="marca_id"]').val(),
    });
    api_put('/modelo_veic/', $("#id").val(), body).then(response => {
      toastr["success"]("Modelo de Veículo #"+$("#id").val()+" editada.", "Sucesso");
      window.history.back();
    });
  });

  function getMarcaVeic() {
    $("#modal-marca_veic").modal("show");
    $("#datatable-marca_veic").DataTable().destroy();
    dtMarcaVeic(true, "#datatable-marca_veic");

    $("#datatable-marca_veic tbody").on("click", "td", function () {
      var columnIndex = $(this).index();

      if (columnIndex === 1 || columnIndex === 2 || columnIndex === 3) {
        var row = $(this).closest("tr");
        var rowNodes = row[0].childNodes;

        SetMarcVeic(rowNodes);

        $("#modal-marca_veic").modal("hide");
      }
    });
  }

  function SetMarcVeic(data) {
    $("#marca_id").val(data[0].innerText);
    $("#marca").text(
      data[0].innerText + " / " + data[1].innerText
    );

    GetMarcaVeicId();
  }

  function GetMarcaVeicId() {
    $("#marca_spin").show();
    api_get("/marca_veic/" + $("#marca_id").val()).then(
      (response) => {
        $("#marca_spin").hide();

        if (response != null) {
          $("#marca").text(response.codigo + " / " + response.descricao);
          $("#marca_p").text("");
        } else {
          $("#marca_id").val("");
          $("#marca").text("");
          $("#marca_p").text("Marca de Veículo não encontrado");
        }
      }
    );
  }

  $("#marca_veic_btn").on("click", () => {
    getMarcaVeic();
  });
  $("#modelo_veic_btn").on("click", () => {
    getModeloVeic();
  });

});
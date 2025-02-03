import { api_delete } from "./api/delete.js";

function filters(dataTable, endpoint) {
  $("body").keydown(function (e) {
    //e.preventDefault();
    var keyCode = e.keyCode || e.which;
    if (keyCode == 119) $("#modalFiltroList").modal("show");
    if (keyCode == 13) $("#btnBuscar").click();
  });

  $("#modalFiltroList").on("shown.bs.modal", function (e) {
    $('input[name="qtxt"]').focus();
  });

  $(".input-group.date").datepicker({
    format: "dd/mm/yyyy",
    todayBtn: "linked",
    language: "pt-BR",
    autoclose: true,
    todayHighlight: true,
  });

  $("#btnBuscar").click(function () {
    dataTable.clear().draw();
  });

  $("#btnLimparBusca").click(function () {
    $("#modalFiltroList")
      .find("input:text, input:password, input:file, select, textarea")
      .each(function () {
        $(this).val("");
      });
    dataTable.clear().draw();
  });

  $(".toggle-vis").on("click", function (e) {
    var column = dataTable.column($(this).attr("data-column"));
    column.visible(!column.visible());
  });

  $("#btnRemover").click(function () {
    var rows_selected = dataTable.column(0).checkboxes.selected();
    var ids = rows_selected.join(",");

    if (ids.length === 0) {
      toastr["warning"]("Selecione ao menos um item para remover.", "Atenção");
      return;
    }

    $("#btnRemover").prop("disabled", true).text("Removendo...");

    api_delete(endpoint, ids).then((response) => {
      toastr["success"](response.message, "Sucesso");
      setTimeout(() => {
        location.reload();
      }, 1000);
      dataTable.clear().draw();
    });
  });
}

export { filters };

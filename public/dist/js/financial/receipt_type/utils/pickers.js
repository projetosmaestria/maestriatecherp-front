import { datatable_html as html_centrocusto, datatable as dt_centrocusto } from "../../costs_center/utils/datatable.js";
import { datatable_html as html_filial, datatable as dt_filial } from "../../../param/companies/utils/datatable.js";
import { datatable_html as html_plano_financeiro, datatable as dt_plano_financeiro } from "../../financial_plan/utils/datatable.js";
import { datatable_html as html_fornecedor, datatable as dt_fornecedor } from "../../../general/providers/utils/datatable.js";

function openPicker(modalId, tableId, initFn, onRowClick) {
  $(modalId).modal("show");

  if (!$.fn.DataTable.isDataTable(tableId)) {
    initFn();
  }

  $(modalId).find(tableId + " tbody").off("click").on("click", "tr", function () {
    var table = $(tableId).DataTable();
    onRowClick(table.row(this).data());
    $(modalId).modal("hide");
  });
}

function setPickerValue(target, id, label) {
  $("#" + target + "_id").val(id);
  $("#" + target).val(id + " - " + label);
}

export function initPickers() {
  $(".content-wrapper").append(html_centrocusto(true));
  $(".content-wrapper").append(html_filial(true));
  $(".content-wrapper").append(html_plano_financeiro(true));
  $(".content-wrapper").append(html_fornecedor(true));

  function openFilial() {
    openPicker("#modal-dt-companies", "#datatable", function () {
      dt_filial(true);
    }, function (row) {
      setPickerValue("filial", row[0], row[1]);
    });
  }

  function openCentroCusto(target) {
    openPicker("#modal-dt-costs_center", "#datatable-centrocusto", function () {
      dt_centrocusto(true);
    }, function (row) {
      setPickerValue(target, row[0], row[1]);
    });
  }

  function openPlanoFinanceiro(target) {
    openPicker("#modal-dt-plano_financeiro", "#datatable-plano_financeiro", function () {
      dt_plano_financeiro(true);
    }, function (row) {
      setPickerValue(target, row[0], row[2]);
    });
  }

  function openFornecedor() {
    openPicker("#modal-dt-providers", "#datatable-fornecedor", function () {
      dt_fornecedor(true);
    }, function (row) {
      setPickerValue("fornecedor", row[0], row[2]);
    });
  }

  $(document).on("click focus", '.btn-picker[data-picker="filial"], #filial', function (e) {
    e.preventDefault();
    openFilial();
  });

  $(document).on("click focus", '.btn-picker[data-picker="centrocusto"]', function (e) {
    e.preventDefault();
    openCentroCusto($(this).data("target"));
  });
  $(document).on("focus", 'input[id^="centrocusto"]', function () {
    openCentroCusto(this.id);
  });

  $(document).on("click focus", '.btn-picker[data-picker="plano_financeiro"]', function (e) {
    e.preventDefault();
    openPlanoFinanceiro($(this).data("target"));
  });
  $(document).on("focus", 'input[id^="plano_financeiro"]', function () {
    openPlanoFinanceiro(this.id);
  });

  $(document).on("click focus", '.btn-picker[data-picker="fornecedor"], #fornecedor', function (e) {
    e.preventDefault();
    openFornecedor();
  });
}

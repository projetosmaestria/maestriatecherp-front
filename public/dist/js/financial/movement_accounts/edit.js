import { api_get_id } from "../../helpers/api/get_id.js";
import { api_put } from "../../helpers/api/put.js";
import { datatable as dtFilial } from "../../param/companies/utils/datatable.js";
import { datatable as dtBanco } from "../banks/utils/datatable.js";

async function GetEmpresaId() {
  let filial_id = $("#filial_id").val();
  $("#filial_spin").show();

  if (!filial_id) {
    await api_get("/empresa/", { situacao: "A" }).then((response) => {
      filial_id = response.data[0].codigo;
    });
  }
  api_get("/empresa/" + filial_id, { situacao: "A" }).then((response) => {
    GetEmpresaIdData(response);
  });
}

function GetEmpresaIdData(response) {
  $("#filial_spin").hide();

  if (response != null) {
    $("#filial_id").val(response.codigo);
    $("#filial").text(response.codigo + " / " + response.razao_social);
    $("#empresa_p").text("");

    $(".parametro_campo").hide();
    response.parametro_campos.map((r) => {
      if (r.ativo == "S") {
        $("#campo_" + r.campo).show();
      }
    });

  } else {
    $("#filial_id").val("");
    $("#filial").text("");
    $("#empresa_p").text("Empresa não encontrada");
  }
}

function getEmpresa() {
  $("#modal-empresa").modal("show");

  $("#datatable-empresa").DataTable().destroy();
  dtFilial(true, "#datatable-empresa");

  $("#datatable-empresa tbody").on("click", "tr", function () {
    $("#filial_id").val(this.childNodes[0].innerText);
    $("#filial").text(
      this.childNodes[0].innerText + " / " + this.childNodes[1].innerText
    );
    $("#modal-empresa").modal("hide");
  });
}

async function GetBancoId() {
  let banco_id = $("#banco_id").val();
  $("#banco_spin").show();

  if (!banco_id) {
    await api_get("/empresa/", { situacao: "A" }).then((response) => {
      banco_id = response.data[0].codigo;
    });
  }
  api_get("/banco/" + banco_id, { situacao: "A" }).then((response) => {
    GetBancoIdData(response);
  });
}

function GetBancoIdData(response) {
  $("#banco_spin").hide();

  if (response != null) {
    $("#banco_id").val(response.codigo);
    $("#banco").text(response.codigo + " / " + response.nome);
    $("#banco_p").text("");

    $(".parametro_campo").hide();
    response.parametro_campos.map((r) => {
      if (r.ativo == "S") {
        $("#campo_" + r.campo).show();
      }
    });

  } else {
    $("#banco_id").val("");
    $("#banco").text("");
    $("#banco_p").text("Banco não encontrado");
  }
}

function getBanco() {
  $("#modal-banco").modal("show");

  $("#datatable-banco").DataTable().destroy();
  dtBanco(true, "#datatable-banco");

  $("#datatable-banco tbody").on("click", "tr", function () {
    $("#banco_id").val(this.childNodes[0].innerText);
    $("#banco").text(
      this.childNodes[0].innerText + " / " + this.childNodes[1].innerText
    );
    $("#modal-banco").modal("hide");
  });
}

$(function () {
  api_get_id("/contas_movimento/", $("#id").val()).then((response) => {
    console.log(response);
    if (response.ativa == "S") {
      $("input[data-bootstrap-switch]").bootstrapSwitch("state", true);
    } else {
      $("input[data-bootstrap-switch]").bootstrapSwitch("state", false);
    }
    $("input[name=codigo]").val(response.codigo);
    $("input[name=saldo_sistema]").val(response.saldo_sistema);
    $("input[name=saldo_conciliado]").val(response.saldo_conciliado);
    $("input[name=nome]").val(response.nome);
    if (response.filial) {
      $("input[name=filial_id]").val(response.filial.codigo);
      $("#filial").text(response.filial.codigo + " / " + response.filial.razao_social);
    }
    $("select[name=tipo_conta").val(response.tipo_conta);
    if (response.banco) {
      $("input[name=banco_id]").val(response.banco.codigo);
      $("#banco").text(response.banco.codigo + " / " + response.banco.nome);
    }
    $("input[name=agencia]").val(response.agencia);
    $("input[name=conta]").val(response.conta);
    $("input[name=titular]").val(response.titular);
  });
  $("form").on("submit", function (e) {
    e.preventDefault();
    var form = $(this)[0];
    var body = JSON.stringify({
      filial: $('input[name="filial_id"]').val(),
      nome: $('input[name="nome"]').val(),
      tipo_conta: $('select[name="tipo_conta"').val(),
      banco: $('input[name="banco_id"]').val(),
      agencia: $('input[name="agencia"]').val(),
      conta: $('input[name="conta"]').val(),
      titual: $('input[name="titular"]').val(),
      ativo: $('[name="ativo"]').is(":checked") ? "S" : "N",
    });
    api_put("/contas_movimento/", $("#id").val(), body).then((response) => {
      toastr["success"](
        "Conta Movimento #" + $("#id").val() + " editada.",
        "Sucesso",
      );
      window.history.back();
    });
  });
});

$(document).ready(function () {
    $("#filial_id").on("blur", () => {
        GetEmpresaId();
    });
    $("#filial_btn").on("click", () => {
        getEmpresa();
    });
    $("#banco_id").on("blur", () => {
        GetBancoId();
    });
    $("#banco_btn").on("click", () => {
        getBanco();
    });
});
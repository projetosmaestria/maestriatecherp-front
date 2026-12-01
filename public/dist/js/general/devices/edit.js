import { api_get } from "../../helpers/api/get.js";
import { api_get_id } from "../../helpers/api/get_id.js";
import { api_put } from "../../helpers/api/put.js";
import { datatable as dtCliente } from "../clients/utils/datatable.js";
import {datatable as dtDispModel } from "../device_model/utils/datatable.js";

$(function () {
  api_get_id("/device/", $("#id").val()).then((response) => {
    console.log(response);
    $("input[data-bootstrap-switch]").each(function() {
      $(this).bootstrapSwitch('state', $(this).prop('checked'));
    });
  
    
    $("input[name=descricao]").val(response.descricao);
    $("input[name=cliente_id]").val(response.cliente_id);
    $('input[name="modelo_disp_id"]').val(response.modelo_id);
    $('#modelo_disp').text(response.modelo_disp.id + " / " + response.modelo_disp.descricao);
    $("#cliente").text(response.cliente.codigo + " / " + response.cliente.nome);
    $("input[name=imei]").val(response.imei);
    $("input[name=icc]").val(response.icc);
    $("input[name=telefone]").val(response.telefone);
    $("input[name=data_cadastro]").val(response.data_cadastro);
    $("input[name=status]").val(response.status);
  });

  $("form").on("submit", function (e) {
    e.preventDefault();
    var form = $(this)[0];

    var body = JSON.stringify({
      cliente_id: $('input[name="cliente_id"]').val(),
      modelo_id: $('input[name="modelo_disp_id"]').val(),
      descricao: $('input[name="descricao"]').val(),
      imei: $('input[name="imei"]').val(),
      icc: $('input[name="icc"]').val(),
      telefone: $('input[name="telefone"]').val(),
      data_cadastro: $('input[name="data_cadastro"]').val(),
      ativo: $('[name="status"]').is(":checked") ? "True" : "False",
    });
    api_put("/device/", $("#id").val(), body).then((response) => {
      toastr["success"]("Dipositivo #" + $("#id").val() + " editado.", "Sucesso");
      window.history.back();
    });
  });

  function getCliente() {
    $("#modal-cliente").modal("show");
    $("#datatable-cliente").DataTable().destroy();
    dtCliente(true, "#datatable-cliente");
  
    $("#datatable-cliente tbody").on("click", "td", function () {
      var columnIndex = $(this).index();
  
      if (columnIndex === 1 || columnIndex === 2 || columnIndex === 3) {
        var row = $(this).closest("tr");
        var rowNodes = row[0].childNodes;
  
        SetCliente(rowNodes);
  
        $("#modal-cliente").modal("hide");
      }
    });
  }

  function SetCliente(data) {
    $("#cliente_id").val(data[0].innerText);
    $("#cliente").text(
      data[0].innerText + " / " + data[2].innerText
    );
  
    GetClienteId();
  }

  function GetClienteId() {
    $("#cliente_spin").show();
    api_get("/cliente/" + $("#cliente_id").val(), { ativo: "S" }).then(
      (response) => {
        $("#cliente_spin").hide();
  
        if (response != null) {
          let nome = response.nome;
          if (response.apelido && response.apelido !== response.nome) {
            nome = response.apelido + " / " + response.nome;
          }
          $("#cliente").text(response.codigo + " / " + nome);
          $("#cliente_p").text("");

        } else {
          $("#cliente_id").val("");
          $("#cliente").text("");
          $("#cliente_p").text("Cliente não encontrado");
        }
      }
    );
  }

  function EdicaoCliente(clienteId) {
    if (!clienteId) {
      alert("ID do cliente não encontrado.");
      return;
    }
    $("#modal-edit_cliente").modal("show");
  
    api_get(`/cliente/${clienteId}`)
      .then((response) => {
        if (response && response.codigo) {
          $('[name="cliente_codigo"]').val(response.codigo);
          $('input[name="cliente_tipo"][value="' + response.tipo + '"]').prop(
            "checked",
            true
          );
          $('input[name="cliente_ativo"][value="' + response.ativo + '"]').prop(
            "checked",
            true
          );
          $('[name="cliente_doc"]').val(response.doc);
          $('[name="cliente_nome"]').val(response.nome);
          $('[name="cliente_apelido"]').val(response.apelido);
          $('[name="cliente_telefone"]').val(response.telefone);
          $('[name="cliente_email"]').val(response.email);
          $('[name="cliente_rg"]').val(response.rg);
          $('[name="cliente_cep"]').val(response.cep);
          $('[name="cliente_endereco"]').val(response.endereco);
          $('[name="cliente_numero"]').val(response.numero);
          $('[name="cliente_complemento"]').val(response.complemento);
          $('[name="cliente_bairro"]').val(response.bairro);
          $('[name="cliente_cidade"]').val(response.cidade);
          $('[name="cliente_estado"]').val(response.estado);
          $('[name="cliente_codibge"]').val(response.codigo_ibge);
          $('[name="cliente_data_cadastro"]').val(
            moment(response.data_cadastro).isValid()
              ? moment(response.data_cadastro).format("DD/MM/YYYY")
              : ""
          );
        } else {
          console.error("Erro: API retornou sucesso como falso.", response);
          alert("Erro ao carregar os dados do cliente.");
        }
      })
      .catch((error) => {
        console.error("Erro ao buscar detalhes do cliente:", error);
      });
  }

  function getDispModel() {
    $("#modal-model_device").modal("show");
    $("#ddatatable-model_device").DataTable().destroy();
    dtDispModel(true, "#datatable-model_device");
  
    $("#datatable-model_device tbody").on("click", "td", function () {
      var columnIndex = $(this).index();
  
      if (columnIndex === 1 || columnIndex === 2 || columnIndex === 3) {
        var row = $(this).closest("tr");
        var rowNodes = row[0].childNodes;
  
        SetDispModel(rowNodes);
  
        $("#modal-model_device").modal("hide");
      }
    });
  }

  function SetDispModel(data) {
    $("#modelo_disp_id").val(data[0].innerText);
    $("#modelo_disp").text(
      data[0].innerText + " / " + data[1].innerText
    );
  
    GetDispModelId();
  }

  function GetDispModelId() {
    $("#modelo_disp_spin").show();
    api_get("/dispositivo_model/" + $("#modelo_disp_id").val(), { ativo: "SIM" }).then(
      (response) => {
        $("#modelo_disp_spin").hide();
  
        if (response != null) {

          $("#modelo_disp").text(response.id + " / " + response.descricao);
          $("#modelo_disp_p").text("");

        } else {
          $("#modelo_disp_id").val("");
          $("#modelo_disp").text("");
          $("#modelo_disp_p").text("Modelo de Dispositivo não encontrado");
        }
      }
    );
  }

  $("#cliente_btn").on("click", () => {
    getCliente();
  });

  $("#modelo_disp_btn").on("click", () => {
    getDispModel();
  });

  $(document).on("click", ".btn-edit-cliente", function () {
    var clienteId = $(this).data("id");
    EdicaoCliente(clienteId);
  });
  $("#editClie_btn").on("click", () => {
    SalvarEditClie();
  });
});

import { api_post } from "../../helpers/api/post.js";
import { api_get } from "../../helpers/api/get.js";
import { api_put } from "../../helpers/api/put.js";
import { datatable as dtCliente } from "../clients/utils/datatable.js";
import {datatable as dtDispModel } from "../device_model/utils/datatable.js";

$(function () {
  $("input[data-bootstrap-switch]").each(function(){
    $(this).bootstrapSwitch('state', $(this).prop('checked'));
  });

  $('form').on('submit', function(e){
    e.preventDefault();
    var form = $(this)[0];

    var body = JSON.stringify({
        cliente_d: $('input[name="cliente_id"]').val(),
        modelo_id: $('input[name="modelo_disp_id"]').val(),
        descricao: $('input[name="descricao"]').val(),
        imei: $('input[name="imei"]').val(),
        icc: $('input[name="icc"]').val(),
        telefone: $('input[name="telefone"]').val(),
        data_cadastro: $('input[name="data_cadastro"]').val(),
        ativo: $('[name="status"]').is(":checked") ? "Ativo" : "Inativo",
    });

    api_post('/device/', body).then(response => {
      toastr["success"]("Dispositivo #"+response.codigo+" criada.", "Sucesso");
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

          $("#cliente").text(response.codigo + " / " + response.nome);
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
  
  function SalvarEditClie() {
    let codigo = $('input[name="cliente_codigo"]').val();
  
    if (!codigo) {
      alert("Código do cliente não encontrado.");
      return;
    }
  
    var body = {
      codigo: codigo,
      tipo: $('input[name="cliente_tipo"]:checked').val(),
      ativo: $('input[name="cliente_ativo"]:checked').val(),
      doc: $('input[name="cliente_doc"]').val(),
      nome: $('input[name="cliente_nome"]').val(),
      apelido: $('input[name="cliente_apelido"]').val(),
      telefone: $('input[name="cliente_telefone"]').val(),
      email: $('input[name="cliente_email"]').val() || "",
      rg: $('input[name="cliente_rg"]').val() || "",
      cep: $('input[name="cliente_cep"]').val() || "",
      endereco: $('input[name="cliente_endereco"]').val() || "",
      numero: $('input[name="cliente_numero"]').val() || "",
      complemento: $('input[name="cliente_complemento"]').val() || "",
      bairro: $('input[name="cliente_bairro"]').val(),
      cidade: $('input[name="cliente_cidade"]').val(),
      estado: $('input[name="cliente_estado"]').val(),
      codigo_ibge: $('input[name="cliente_codibge"]').val(),
    };
  
    api_put(`/cliente/`, codigo, JSON.stringify(body))
      .then((response) => {
        toastr["success"]("Cliente #" + codigo + " salvo.", "Sucesso");
        $("#modal-edit_cliente").modal("hide");
      })
      .catch((error) => {
        console.error("Erro na requisição:", error);
        toastr["danger"]("Erro na comunicação com a API.");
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
import { api_get_id } from "../../helpers/api/get_id.js";
import { api_get } from "../../helpers/api/get.js";
import { api_put } from "../../helpers/api/put.js";
import { datatable as dtCliente } from "../clients/utils/datatable.js";
import { datatable as dtFornecedor } from "../providers/utils/datatable.js";
import { datatable as dtMarcaVeic } from "../vehicles_brands/utils/datatable.js";
import { datatable as dtModeloVeic } from "../vehicles_models/utils/datatable.js";
import { datatable as dtDispositivos } from "../devices/utils/datatable.js"

$(function () {
  api_get_id("/veiculos/", $("#id").val()).then((response) => {
    $("input[name=cliente_id]").val(response.cliente.codigo);
    $("#cliente").text(response.cliente.codigo + " / " + response.cliente.nome);
    $("input[name=transportadora_id]").val(
      response.transportadora ? response.transportadora.codigo : ""
    );
    $("#transportadora").text(
      response.transportadora
        ? response.transportadora.codigo +
            " / " +
            response.transportadora.razao_social
        : ""
    );
    $("input[name=marca_id]").val(response.marca.codigo);
    $("#marca").text(response.marca.codigo + " / " + response.marca.descricao);
    $("input[name=modelo_id]").val(response.modelo.codigo);
    $("#modelo").text(
      response.modelo.codigo + " / " + response.modelo.descricao
    );
    $("input[name=ano]").val(response.ano);
    $("input[name=placa]").val(response.placa);
    $("select[name=uf_placa]").val(response.uf_placa);
    $("select[name=combustivel]").val(response.combustivel);
    $("input[name=renavam]").val(response.renavam);
    $("select[name=tipo_proprietario]").val(response.tipo_proprietario);
    $("input[name=frota]").val(response.frota);
    $("input[name=tara]").val(response.tara);
    $("input[name=peso]").val(response.peso);
    $("#tipo_veiculo").val(response.tipo_veiculo);
    $("select[name=controle_revisao]").val(response.controle_revisao);
    $("#observacoes").text(response.observacoes);
    $("input[name=dispositivos_id]").val(response.device_id);
    $("#dispositivos").text(response.dispositivo.id + " / " + response.dispositivo.descricao);

    let delphiColor = parseInt(response.cor, 10);
    let blue = (delphiColor >> 16) & 0xff;
    let green = (delphiColor >> 8) & 0xff;
    let red = delphiColor & 0xff;
    let hexColor = `#${red.toString(16).padStart(2, "0")}${green
      .toString(16)
      .padStart(2, "0")}${blue.toString(16).padStart(2, "0")}`.toUpperCase();

    $("input[name=colorBox]").val(hexColor);
  });

  $("form").on("submit", function (e) {
    e.preventDefault();
    var form = $(this)[0];

    // Converte a cor hexadecimal para decimal no formato Delphi
    let hexColor = $("input[name=colorBox]").val().toUpperCase();
    let decimalColor = 0;

    if (
      hexColor &&
      hexColor.startsWith("#") &&
      (hexColor.length === 7 || hexColor.length === 4)
    ) {
      let hex = hexColor.substring(1);
      if (hex.length === 3) {
        hex = hex
          .split("")
          .map((c) => c + c)
          .join("");
      }

      let red = parseInt(hex.substring(0, 2), 16);
      let green = parseInt(hex.substring(2, 4), 16);
      let blue = parseInt(hex.substring(4, 6), 16);

      decimalColor = (blue << 16) + (green << 8) + red;
    }

    var body = JSON.stringify({
      cliente: $('input[name="cliente_id"]').val(),
      transportadora: $('input[name="transportadora_id"]').val() || 0,
      marca: $('input[name="marca_id"]').val(),
      modelo: $('input[name="modelo_id"]').val(),
      ano: $('input[name="ano"]').val(),
      placa: $('input[name="placa"]').val(),
      uf_placa: $("#uf_placa").val(),
      combustivel: $("#combustivel").val(),
      renavam: $('input[name="renavam"]').val(),
      tipo_proprietario: $("#tipo_proprietario").val(),
      frota: $('input[name="frota"]').val() || NULL,
      tara: $('input[name="tara"]').val() || 0,
      peso: $('input[name="peso"]').val() || 0,
      controla_manutencao: $("#controla_manutencao").val(),
      tipo_veiculo: $("#tipo_veiculo").val() || 0,
      cor: decimalColor,
      observacoes: $('textarea[name="observacoes"]').val() || '',
      device_id: $('input[name="dispositivos_id"]').val() || 0
    });

    api_put("/veiculos/", $("#id").val(), body).then((response) => {
      toastr["success"]("Veículo #" + $("#id").val() + " editado.", "Sucesso");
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
    $("#cliente").text(data[0].innerText + " / " + data[2].innerText);
    $("#pc_cliente_id").val(data[0].innerText);
    $("#pc_cliente").text(data[0].innerText + " / " + data[2].innerText);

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
            nome = response.nome;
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
      Swal.fire({
        title: "Atenção",
        text: "ID do cliente não encontrado. ",
        icon: "warning",
      });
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
          Swal.fire({
            title: "Atenção",
            text: "Erro ao carregar os dados do cliente.",
            icon: "warning",
          });
        }
      })
      .catch((error) => {
        console.error("Erro ao buscar detalhes do cliente:", error);
      });
  }

  function getFornecedor() {
    $("#modal-transportadora").modal("show");
    $("#datatable-transportadora").DataTable().destroy();
    dtFornecedor(true, "#datatable-transportadora");

    $("#datatable-transportadora tbody").on("click", "td", function () {
      var columnIndex = $(this).index();

      if (columnIndex === 1 || columnIndex === 2 || columnIndex === 3) {
        var row = $(this).closest("tr");
        var rowNodes = row[0].childNodes;

        SetFornecedor(rowNodes);

        $("#modal-transportadora").modal("hide");
      }
    });
  }

  function SetFornecedor(data) {
    $("#transportadora_id").val(data[0].innerText);
    $("#transportadora").text(data[0].innerText + " / " + data[2].innerText);
    $("#pc_fornecedor_id").val(data[0].innerText);
    $("#pc_fornecedor").text(data[0].innerText + " / " + data[2].innerText);

    GetFornecedorId();
  }

  function GetFornecedorId() {
    $("#transportadora_spin").show();
    api_get("/fornecedor/" + $("#transportadora_id").val()).then((response) => {
      $("#transportadora_spin").hide();

      if (response != null) {
        $("#transportadora").text(
          response.codigo + " / " + response.razao_social
        );
        $("#transportadora_p").text("");
      } else {
        $("#transportadora_id").val("");
        $("#transportadora").text("");
        $("#ctransportadora_p").text("Transportadora não encontrado");
      }
    });
  }

  function EdicaoForn(fornId) {
    if (!fornId) {
      Swal.fire({
        title: "Atenção",
        text: "ID do fornecedor não encontrado. ",
        icon: "warning",
      });      
      return;
    }
    $("#modal-edit_forn").modal("show");

    api_get(`/fornecedor/${fornId}`)
      .then((response) => {
        if (response && response.codigo) {
          $('[name="forn_codigo"]').val(response.codigo);
          $(
            'input[name="fornecedor_tipo"][value="' + response.fis_jur + '"]'
          ).prop("checked", true);
          $(
            'input[name="fornecedor_ativo"][value="' + response.ativo + '"]'
          ).prop("checked", true);
          $('[name="fornecedor_cnpj"]').val(response.cnpj);
          $('[name="fornecedor_razao_social"]').val(response.razao_social);
          $('[name="fornecedor_nome_fantasia"]').val(response.nome_fantasia);
          $('[name="fornecedor_telefone"]').val(response.telefone);
          $('[name="fornecedor_email"]').val(response.email);
          $('[name="fornecedor_inscricao"]').val(response.inscricao);
          $('[name="fornecedor_cep"]').val(response.cep);
          $('[name="fornecedor_endereco"]').val(response.endereco);
          $('[name="fornecedor_numero"]').val(response.numero);
          $('[name="fornecedor_complemento"]').val(response.complemento);
          $('[name="fornecedor_bairro"]').val(response.bairro);
          $('[name="fornecedor_cidade"]').val(response.cidade);
          $('[name="fornecedor_estado"]').val(response.estado);
          $('[name="fornecedor_codibge"]').val(response.codigo_ibge);
          $('[name="fornecedor_data_cadastro"]').val(
            moment(response.data_cadastro).isValid()
              ? moment(response.data_cadastro).format("DD/MM/YYYY")
              : ""
          );
        } else {
          console.error("Erro: API retornou sucesso como falso.", response);
          Swal.fire({
            title: "Atenção",
            text: "Erro ao carregar os dados do fornecedor.",
            icon: "warning",
          });
        }
      })
      .catch((error) => {
        console.error("Erro ao buscar detalhes do fornecedor:", error);
      });
  }

  function SalvarEditForn() {
    let codigo = $('input[name="fornecedor_codigo"]').val();

    if (!codigo) {
      Swal.fire({
        title: "Atenção",
        text: "Código do fornecedor não encontrado. Verifique na listagem de fornecedor se o mesmo existe!",
        icon: "warning",
      });
      return;
    }

    var body = {
      codigo: codigo,
      fis_jur: $('input[name="fornecedor_tipo"]:checked').val(),
      ativo: $('input[name="fornecedor_ativo"]:checked').val(),
      cnpj: $('input[name="fornecedor_doc"]').val(),
      razao_social: $('input[name="fornecedor_razao_social"]').val(),
      nome_fantasia: $('input[name="fornecedor_nome_fantasia"]').val(),
      telefone: $('input[name="fornecedor_telefone"]').val(),
      email: $('input[name="fornecedor_email"]').val() || "",
      inscricao: $('input[name="fornecedor_inscricao"]').val() || "",
      cep: $('input[name="fornecedor_cep"]').val() || "",
      endereco: $('input[name="fornecedor_endereco"]').val() || "",
      numero: $('input[name="fornecedor_numero"]').val() || "",
      complemento: $('input[name="fornecedor_complemento"]').val() || "",
      bairro: $('input[name="fornecedor_bairro"]').val(),
      cidade: $('input[name="fornecedor_cidade"]').val(),
      estado: $('input[name="fornecedor_estado"]').val(),
      codigo_ibge: $('input[name="fornecedor_codibge"]').val(),
    };

    api_put(`/fornecedor/`, codigo, JSON.stringify(body))
      .then((response) => {
        toastr["success"]("Fornecedor #" + codigo + " salvo.", "Sucesso");
        $("#modal-edit_fornecedor").modal("hide");
      })
      .catch((error) => {
        console.error("Erro na requisição:", error);
        toastr["danger"]("Erro na comunicação com a API.");
      });
  }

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
    $("#marca").text(data[0].innerText + " / " + data[1].innerText);

    GetMarcaVeicId();
  }

  function getModeloVeic() {
    $("#modal-modelo_veic").modal("show");
    $("#datatable-modelo_veic").DataTable().destroy();
    dtModeloVeic(true, "#datatable-modelo_veic");

    $("#datatable-modelo_veic tbody").on("click", "td", function () {
      var columnIndex = $(this).index();

      if (columnIndex === 1 || columnIndex === 2 || columnIndex === 3) {
        var row = $(this).closest("tr");
        var rowNodes = row[0].childNodes;

        SetModeloVeic(rowNodes);

        $("#modal-modelo_veic").modal("hide");
      }
    });
  }

  function SetModeloVeic(data) {
    $("#modelo_id").val(data[0].innerText);
    $("#modelo").text(data[0].innerText + " / " + data[1].innerText);

    GetModeloVeicId();
  }

  function GetModeloVeicId() {
    $("#modelo_spin").show();
    api_get("/modelo_veic/" + $("#modelo_id").val()).then((response) => {
      $("#modelo_spin").hide();

      if (response != null) {
        $("#modelo").text(response.codigo + " / " + response.descricao);
        $("#modelo_p").text("");
      } else {
        $("#modelo_id").val("");
        $("#modelo").text("");
        $("#modelo_p").text("Modelo de Veículo não encontrado");
      }
    });
  }

  function GetMarcaVeicId() {
    $("#marca_spin").show();
    api_get("/marca_veic/" + $("#marca_id").val()).then((response) => {
      $("#marca_spin").hide();

      if (response != null) {
        $("#marca").text(response.codigo + " / " + response.descricao);
        $("#marca_p").text("");
      } else {
        $("#marca_id").val("");
        $("#marca").text("");
        $("#marca_p").text("Marca de Veículo não encontrado");
      }
    });
  }

  function carregarTiposVeiculo() {
    api_get("/tipo_veiculos/")
      .then((response) => {
        const $select = $("#tipo_veiculo");
        $select.empty();

        $select.append(
          $("<option>", {
            value: "0",
            text: "Selecione um tipo de veículo",
          })
        );

        $.each(response.data, function (index, tipo) {
          $select.append(
            $("<option>", {
              value: tipo.id,
              text: tipo.descricao,
            })
          );
        });
      })
      .catch((error) => {
        console.error("Erro:", error);
      });
  }

  function getDispositivos() {
    $("#modal-dispositivos").modal("show");
    $("#datatable-dispositivos").DataTable().destroy();
    dtDispositivos(true, "#datatable-dispositivos");

    $("#datatable-dispositivos tbody").on("click", "td", function () {
      var columnIndex = $(this).index();

      if (columnIndex === 1 || columnIndex === 2 || columnIndex === 3) {
        var row = $(this).closest("tr");
        var rowNodes = row[0].childNodes;

        SetDispositivos(rowNodes);

        $("#modal-dispositivos").modal("hide");
      }
    });
  }

  function SetDispositivos(data) {
    $("#dispositivos_id").val(data[0].innerText);
    $("#dispositivos").text(
      data[0].innerText + " / " + data[1].innerText
    );

    GetDispositivosId();
  }

  function GetDispositivosId() {
    $("#modelo_spin").show();
    api_get("/device/" + $("#dispositivos_id").val()).then(
      (response) => {
        $("#dispositivos_spin").hide();

        if (response != null) {
          $("#dispositivos").text(response.id + " / " + response.descricao);
          $("#dispositivos_p").text("");
        } else {
          $("#dispositivos_id").val("");
          $("#dispositivos").text("");
          $("#dispositivos_p").text("Dispositivo não encontrado");
        }
      }
    );
  }

  $("#cliente_btn").on("click", () => {
    getCliente();
  });

  $(document).on("click", ".btn-edit-cliente", function () {
    var clienteId = $(this).data("id");
    EdicaoCliente(clienteId);
  });

  $("#editClie_btn").on("click", () => {
    SalvarEditClie();
  });

  $("#transportadora_btn").on("click", () => {
    getFornecedor();
  });

  $(document).on("click", ".btn-edit-forn", function () {
    var fornId = $(this).data("id");
    EdicaoForn(fornId);
  });

  $("#editForn_btn").on("click", () => {
    SalvarEditForn();
  });

  $("#marca_veic_btn").on("click", () => {
    getMarcaVeic();
  });

  $("#modelo_veic_btn").on("click", () => {
    getModeloVeic();
  });

  $("#dispositivo_btn").on("click", () => {
    getDispositivos();
  });

  $(document).ready(carregarTiposVeiculo);
});

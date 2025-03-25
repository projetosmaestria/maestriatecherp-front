import { api_get_id } from "../../helpers/api/get_id.js";
import { api_get } from "../../helpers/api/get.js";

$(function () {
  $("input[data-bootstrap-switch]").each(function(){
    $(this).bootstrapSwitch('state', $(this).prop('checked'));
  });

  api_get_id('/veiculos/', $("#id").val()).then(response => {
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
    $("#dispositivos").text(response.dispositivo.id + " / " + response.dispositivo.descricao)

    let delphiColor = parseInt(response.cor, 10);
    let blue = (delphiColor >> 16) & 0xff;
    let green = (delphiColor >> 8) & 0xff;
    let red = delphiColor & 0xff;
    let hexColor = `#${red.toString(16).padStart(2, "0")}${green
      .toString(16)
      .padStart(2, "0")}${blue.toString(16).padStart(2, "0")}`.toUpperCase();

    $("input[name=colorBox]").val(hexColor);
  })

  function carregarTiposVeiculo() {
    api_get("/tipo_veiculos/")
      .then((response) => {
        const $select = $("#tipo_veiculo");
        $select.empty();

        $select.append(
          $("<option>", {
            value: "0",
            text: "Tipo de Veículo não selecionado",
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

  $(document).ready(carregarTiposVeiculo);

});

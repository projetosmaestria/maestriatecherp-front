import { datatable_html_sales, datatable_sales } from "./utils/datatable.js";
import { filters } from "../../helpers/filters.js";
import { api_get } from "../../helpers/api/get.js";
import { api_put } from "../../helpers/api/put.js";
import { BoxShow, BoxStart } from "../../helpers/box.js";
import {datatable_html_status, datatable_status } from "../status/utils/datatable.js";

var dataTable;

function Box(id) {
  BoxShow();

  api_get("/pedido/" + id, {})
    .then((response) => {
      console.log(response);

      // Dados do pedido
      $("#box_codigo_pedido").text(response.codigo);

      let dataPreEntrega = moment(response.previsao_entrega).format(
        "DD/MM/YYYY"
      );
      $("#box_previsao_entrega").text(dataPreEntrega);

      let dataCadFormatada = moment(response.data_cadastro).format(
        "DD/MM/YYYY"
      );
      $("#box_data_cadastro").text(dataCadFormatada);

      $("#box_cliente").text(
        response.cliente
          ? response.cliente.codigo + " - " + response.cliente.nome
          : ""
      );
      $("#box_cliente_telefone").text(
        response.cliente ? response.cliente.telefone : ""
      );
      $("#box_tipo").text(
        response.cliente
          ? response.cliente.tipo === "J"
            ? "CNPJ: "
            : "CPF: "
          : ""
      );
      $("#box_doc").text(response.cliente ? response.cliente.doc : "");
      $("#box_vendedor").text(
        response.vendedor
          ? response.vendedor.codigo + " - " + response.vendedor.nome
          : ""
      );
      $("#box_tipo_receb").text(
        response.parcelas && response.parcelas.length > 0
          ? response.parcelas[0].tipo_receb.nome
          : ""
      );

      // Produtos
      if (response.produtos.length > 0) {
        let html = "";
        response.produtos.map((p) => {
          html += "<tr>";
          html += "   <td>" + p.codigo + "</td>";
          html += "   <td>" + p.produto.descricao + "</td>";
          html += "   <td>" + p.quantidade + "</td>";
          html += "   <td>" + p.unitario + "</td>";
          html += "   <td>" + p.total_liq + "</td>";
          html += "</tr>";
        });
        $("#box_itens_pedido").html(html);
      }

      // Parcelas
      if (response.parcelas.length > 0) {
        let html = "";
        response.parcelas.map((par) => {
          let vencimentoFormatado = par.vencimento
            .split("-")
            .reverse()
            .join("/");
          let faturadoFormatado = par.faturado === "S" ? "SIM" : "NÃO";
          let valorFormatado = new Intl.NumberFormat("pt-BR", {
            style: "currency",
            currency: "BRL",
          }).format(par.valor);

          html += "<tr>";
          html += "   <td>" + par.parcela + "</td>";
          html += "   <td>" + par.codigo + "</td>";
          html += "   <td>" + vencimentoFormatado + "</td>";
          html += "   <td>" + valorFormatado + "</td>";
          html += "   <td>" + faturadoFormatado + "</td>";
          html += "</tr>";
        });
        $("#box_parcelas").html(html);
      }

      $(".overlay").hide();
    })
    .catch((error) => {
      console.error(error);
      $(".overlay").hide();
    });
}


$(document).on("click", "[data-target='#modalStatus']", function () {
  let pedidoId = $(this).data("id");
  $("#modalStatus").data("pedido-id", pedidoId);

  console.log("Pedido ID ao abrir o modal:", pedidoId); // Log do ID do pedido

  // Busca o status atual do pedido
  api_get("/pedido/" + pedidoId, {})
    .then((response) => {
      console.log("Resposta do GET /pedido:", response); // Log da resposta do GET
      // Exibe o código e a descrição do status no campo
      $("#status_pedido").val(
        response.status
          ? response.status.codigo + " - " + response.status.descricao
          : ""
      );
    })
    .catch(() => {
      alert("Erro ao buscar status do pedido.");
    });
});

$("#AlterarStatus").click(function () {
  let pedidoId = obterPedidoId();
  let novoStatusCodigo = obterCodigoStatus();

  if (!pedidoId || !novoStatusCodigo) {
    return; // Interrompe a execução se houver erro
  }

  enviarRequisicaoAlteracaoStatus(pedidoId, novoStatusCodigo);
});

function obterPedidoId() {
  let pedidoId = $("#modalStatus").data("pedido-id");

  if (!pedidoId) {
    alert("Erro: ID do pedido não encontrado!");
    return null;
  }

  return pedidoId;
}

function obterCodigoStatus() {
  let novoStatusCompleto = $("input[name='status']").val();

  if (!novoStatusCompleto) {
    alert("Erro: Status não selecionado!");
    return null;
  }

  let novoStatusCodigo = novoStatusCompleto.split(" - ")[0];

  if (isNaN(novoStatusCodigo)) {
    alert("Erro: Código do status inválido!");
    return null;
  }

  return parseInt(novoStatusCodigo);
}

function enviarRequisicaoAlteracaoStatus(pedidoId, novoStatusCodigo) {
  console.log("Enviando status:", novoStatusCodigo);

  // Ajuste: Corpo da requisição precisa ser um objeto e não ser confundido com a URL.
  const corpoRequisicao = { status: novoStatusCodigo };

  // Agora a requisição PUT é feita corretamente com o corpo passado como um objeto JSON.
  api_put(`/pedido/${pedidoId}`, corpoRequisicao) // Envia o corpo correto para o servidor
    .then(() => {
      alert("Status alterado com sucesso!");
      $("#modalStatus").modal("hide");
      location.reload();
    })
    .catch((error) => {
      console.error("Erro ao alterar o status:", error);
      alert("Erro ao alterar o status. Verifique o console para mais detalhes.");
    });
}


$("#buscarStatus").click(function () {
  getStatus();
});

function getStatus() {
  $("#modal-dt-status").modal("show");

  if (!$.fn.DataTable.isDataTable("#datatable-status")) {
    var dt_status = datatable_status(true);
  } else {
    $("#datatable-status").DataTable().clear().destroy();
    var dt_status = datatable_status(true);
  }

  $("#modal-dt-status")
    .find("#datatable-status tbody")
    .on("click", "tr", function () {
      $("input[name='status_id']").val(dt_status.row(this).data()[0]);
      $("input[name='status']").val(
        dt_status.row(this).data()[0] + " - " + dt_status.row(this).data()[1]
      );
      $("#modal-dt-status").modal("hide");
    });
}

$(document).ready(function () {
  console.log("teste");
  $("#datatable-list-sales").html(datatable_html_sales());
  dataTable = datatable_sales();
  filters(dataTable, "/pedido/");

  $("#datatable-sales tbody").on("click", "tr", (e) => {
    Box(e.currentTarget.children[1].innerText);
  });

  BoxStart();
  $("#box_tabela").on("change", () => {
    BoxTabelas();
  });

  $(".content-wrapper").append(datatable_html_status(true));
});

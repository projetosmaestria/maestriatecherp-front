import { datatable_html_sales, datatable_sales } from "./utils/datatable.js";
import { filters } from "../../helpers/filters.js";
import { api_get } from "../../helpers/api/get.js";
import { api_put } from "../../helpers/api/put.js";
import { BoxShow, BoxStart } from "../../helpers/box.js";
import {
  datatable_html_status,
  datatable_status,
} from "../status/utils/datatable.js";

var dataTable;

function Box(id) {
  BoxShow();

  api_get("/pedido/" + id, {})
    .then((response) => {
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

  api_get("/pedido/" + pedidoId, {})
    .then((response) => {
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
    return;
  }

  AlteracaoStatus(pedidoId, novoStatusCodigo);
});

function obterPedidoId() {
  let pedidoId = $("#modalStatus").data("pedido-id");

  if (!pedidoId) {
    alert("Erro: Pedido não encontrado!");
    return null;
  }

  return pedidoId;
}

function obterCodigoStatus() {
  let novoStatusCompleto = $("input[name='status']").val();

  if (!novoStatusCompleto) {
    toastr["warning"]("Erro: Status não selecionado!", "Aviso");
    return null;
  }

  let novoStatusCodigo = novoStatusCompleto.split(" - ")[0];

  if (isNaN(novoStatusCodigo)) {
    toastr["danger"]("Código do status inválido!", "Erro");
    return null;
  }

  return parseInt(novoStatusCodigo);
}

function AlteracaoStatus(pedidoId, novoStatusCodigo) {
  const corpoRequisicao = JSON.stringify({
    codigo: pedidoId,
    status: novoStatusCodigo,
  });

  api_put(`/pedido/`, pedidoId, corpoRequisicao)
    .then(() => {
      toastr["success"](
        "Status do pedido #" + pedidoId + " atualizado.",
        "Sucesso"
      );
      $("#modalStatus").modal("hide");
      location.reload();
    })
    .catch((error) => {
      console.error("Erro ao alterar o status:", error);
      alert(
        "Erro ao alterar o status. Verifique o console para mais detalhes."
      );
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
  $("#datatable-list-sales").html(datatable_html_sales());
  dataTable = datatable_sales();
  filters(dataTable, "/pedido/");

  $("#datatable-sales tbody").on("click", "tr td:nth-child(5)", function () {
    let codigo = $(this).closest("tr").find("td:nth-child(2)").text();
    Box(codigo);
  });

  BoxStart();
  $("#box_tabela").on("change", () => {
    BoxTabelas();
  });

  $(".content-wrapper").append(datatable_html_status(true));

  $(document).ready(function () {
    $("#datatable-list-sales").html(datatable_html_sales());
    let dataTable = datatable_sales(); // Agora usando essa instância corretamente
    filters(dataTable, "/pedido/");

    $("#datatable-list-sales tbody").on("click", "tr td:nth-child(5)", function () {
      let codigo = $(this).closest("tr").find("td:nth-child(2)").text().trim();
      Box(codigo);
    });

    BoxStart();
    $("#box_tabela").on("change", () => {
      BoxTabelas();
    });

    $(".content-wrapper").append(datatable_html_status(true));

    // Inicio - Salvar colunas na sessão
    // Aguarda a inicialização da tabela antes de continuar
    dataTable.on("init", function () {
      // Aplica preferências salvas ao carregar a página
      loadColumnPreferences();

      // Atualiza colunas ao clicar no checkbox
      $(".toggle-vis").on("change", function () {
        let column = dataTable.column($(this).data("column"));
        column.visible($(this).prop("checked"));
        saveColumnPreferences();
      });
    });

    // Função para salvar as colunas no localStorage
    function saveColumnPreferences() {
      let selectedColumns = [];
      $(".toggle-vis").each(function () {
        let columnIndex = $(this).data("column");
        let isChecked = $(this).prop("checked");
        selectedColumns.push({ column: columnIndex, visible: isChecked });
      });

      localStorage.setItem("selectedColumns", JSON.stringify(selectedColumns));
    }

    // Função para restaurar as colunas salvas
    function loadColumnPreferences() {
      let storedColumns = localStorage.getItem("selectedColumns");

      if (storedColumns) {
        let selectedColumns = JSON.parse(storedColumns);
        selectedColumns.forEach((item) => {
          let checkbox = $(".toggle-vis[data-column='" + item.column + "']");
          checkbox.prop("checked", item.visible);
          dataTable.column(item.column).visible(item.visible);
        });
      }
    }
  });
});

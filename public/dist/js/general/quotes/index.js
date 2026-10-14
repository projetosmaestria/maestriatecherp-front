import { datatable_html_quotes, datatable_quotes } from "./utils/datatable.js";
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
      $("#box_codigo_pedido").text(response.codigo);

      let dataPreEntrega = (response.previsao_entrega && moment(response.previsao_entrega).isValid())
        ? moment(response.previsao_entrega).format("DD/MM/YYYY")
        : "";
      $("#box_previsao_entrega").text(dataPreEntrega);

      let dataCadFormatada = (response.data_cadastro && moment(response.data_cadastro).isValid())
        ? moment(response.data_cadastro).format("DD/MM/YYYY")
        : "";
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
        response.parcelas && response.parcelas.length > 0 && response.parcelas[0].tipo_receb
          ? response.parcelas[0].tipo_receb.nome
          : ""
      );

      // Produtos
      if (response.produtos && response.produtos.length > 0) {
        let html = "";
        response.produtos.map((p) => {
          html += "<tr>";
          html += "   <td>" + p.codigo + "</td>";
          html += "   <td>" + (p.produto ? p.produto.descricao : "") + "</td>";
          html += "   <td>" + p.quantidade + "</td>";
          html += "   <td>" + p.unitario + "</td>";
          html += "   <td>" + p.total_liq + "</td>";
          html += "</tr>";
        });
        $("#box_itens_pedido").html(html);
      } else {
        $("#box_itens_pedido").html('<tr><td colspan="5" class="text-center">Nenhum item</td></tr>');
      }

      // Parcelas
      if (response.parcelas && response.parcelas.length > 0) {
        let html = "";
        response.parcelas.map((par) => {
          let vencimentoFormatado = par.vencimento
            ? par.vencimento.split("-").reverse().join("/")
            : "";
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
      } else {
        $("#box_parcelas").html('<tr><td colspan="5" class="text-center">Nenhum item</td></tr>');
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
      $("#status_pedido").val(response.status ? response.status.codigo + " - " + response.status.descricao : "" );
    })
    .catch(() => {
      Swal.fire({
        title: "Atenção",
        text: "Erro ao buscar status do orçamento.",
        icon: "warning",
      });
    });
});

$("#AlterarStatus").click(function () {
  let pedidoId = $("#modalStatus").data("pedido-id");
  let novoStatusCompleto = $("input[name='status']").val();

  if (!pedidoId || !novoStatusCompleto) {
    toastr["warning"]("Status não selecionado!", "Aviso");
    return;
  }

  let novoStatusCodigo = novoStatusCompleto.split(" - ")[0];
  if (isNaN(novoStatusCodigo)) {
    toastr["error"]("Código do status inválido!", "Erro");
    return;
  }

  const corpoRequisicao = JSON.stringify({
    codigo: pedidoId,
    status: parseInt(novoStatusCodigo),
  });

  api_put(`/pedido/`, pedidoId, corpoRequisicao)
    .then(() => {
      toastr["success"]("Status do orçamento #" + pedidoId + " atualizado.", "Sucesso");
      $("#modalStatus").modal("hide");
      if (dataTable) dataTable.clear().draw();
    })
    .catch((error) => {
      console.error("Erro ao alterar status:", error);
      Swal.fire({
        title: "Erro ao alterar o status",
        text: "Entre em contato com o suporte!",
        icon: "warning",
      });
    });
});

$("#buscarStatus").click(function () {
  $("#modal-dt-status").modal("show");
  var dt_status = datatable_status(true);

  $("#modal-dt-status")
    .find("#datatable-status tbody")
    .off("click", "tr")
    .on("click", "tr", function () {
      var rowData = dt_status.row(this).data();
      if (rowData && rowData.length > 0) {
        $("input[name='status_id']").val(rowData[0]);
        $("input[name='status']").val(rowData[0] + " - " + rowData[1]);
        $("#modal-dt-status").modal("hide");
      }
    });
});

function isMobileDevice() {
  return window.innerWidth <= 768;
}

$(document).ready(function () {
  $("#datatable-list-quotes").html(datatable_html_quotes());
  dataTable = datatable_quotes();

  filters(dataTable, "/pedido/");

  function bgrToHexStatus(decimalColor) {
    if (decimalColor === null || decimalColor === undefined || decimalColor === '' || isNaN(decimalColor)) {
      return '#6c757d';
    }
    let num = parseInt(decimalColor);
    let b = (num >> 16) & 0xFF;
    let g = (num >> 8) & 0xFF;
    let r = num & 0xFF;
    return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
  }

  function formatStatusOption(state) {
    if (!state.id) {
      return state.text;
    }
    let color = $(state.element).attr('data-color') || $(state.element).data('color') || '#6c757d';
    return $(
      '<span style="display:inline-flex;align-items:center;">' +
      '<span style="display:inline-block;width:12px;height:12px;border-radius:2px;margin-right:7px;background-color:' + color + ';border:1px solid rgba(0,0,0,0.3);flex-shrink:0;"></span>' +
      '<span>' + state.text + '</span>' +
      '</span>'
    );
  }

  $('.select2:not(#status_filtro)').select2({
    language: {
      noResults: function () {
        return "Sem resultado(s)";
      }
    },
    width: '100%',
  });

  $('#status_filtro').select2({
    language: {
      noResults: function () {
        return "Sem resultado(s)";
      }
    },
    width: '100%',
    templateResult: formatStatusOption,
    templateSelection: formatStatusOption,
    escapeMarkup: function (m) { return m; }
  });

  if ($.fn.inputmask) {
    $('#data_inicial').inputmask('dd/mm/yyyy', { 'placeholder': 'dd/mm/yyyy' });
    $('#data_final').inputmask('dd/mm/yyyy', { 'placeholder': 'dd/mm/yyyy' });
  }

  // Carregar status para o filtro
  api_get('/status/', { limit: -1, offset: 0 }).then(response => {
    let statusSelect = $('#status_filtro');
    statusSelect.empty();
    if (response && response.data) {
      response.data.forEach(st => {
        let hexColor = (st.cor !== undefined && st.cor !== null && st.cor !== '' && !isNaN(st.cor)) ? bgrToHexStatus(parseInt(st.cor)) : '#6c757d';
        let option = new Option(`${st.codigo} - ${st.descricao}`, st.codigo, false, false);
        $(option).attr('data-color', hexColor);
        $(option).data('color', hexColor);
        statusSelect.append(option);
      });
    }
    statusSelect.trigger('change');
  }).catch(err => {
    console.error("Erro ao carregar lista de status para o filtro de orçamentos:", err);
  });

  $('#btnLimparBusca').on('click', function() {
    $('#codigo_pedido').val('');
    $('#cliente_busca').val('');
    $('#vendedor_busca').val('');
    $('#valor_de').val('');
    $('#valor_ate').val('');
    $('#status_filtro').val(null).trigger('change');
    $('input[name="qtxt"]').val('');
    $('#data_inicial').val('');
    $('#data_final').val('');
    if (dataTable) {
      dataTable.clear().draw();
    }
  });

  $('#printModal').on('shown.bs.modal', function (e) {
    var sale_id = $(e.relatedTarget).data('id');
    api_get('/pedido/imprimir/configuracao').then(response => {
      $('.overlay').hide();
      if(response.configuracoes) {
        var html = '<select class="form-control" name="imprimir_config" id="imprimir_config_select">';
        $.each(response.configuracoes, function (index, value) {
          if(value.tipo_documento == "PV") {
            html += '<option value="'+value.id+'"';
            if(value.padrao == 'X') html += ' selected';    
            html += '>'+value.descricao+'</option>';
          }
        });
        html += '</select>';
        
        html += '<div class="whatsapp-field mt-3">';
        html += '   <label class="d-block">Deseja enviar por WhatsApp? <i class="fab fa-whatsapp text-success"></i></label>';
        html += '   <div class="form-check">';
        html += '       <input class="form-check-input" type="radio" name="whatsapp_option" id="whatsapp_sim" value="true">';
        html += '       <label class="form-check-label" for="whatsapp_sim">Sim</label>';
        html += '   </div>';
        html += '   <div class="form-check">';
        html += '       <input class="form-check-input" type="radio" name="whatsapp_option" id="whatsapp_nao" value="false" checked>';
        html += '       <label class="form-check-label" for="whatsapp_nao">Não</label>';
        html += '   </div>';
        html += '</div>';
        
        $('#sale_id').val(sale_id);
        $('#printModal .modal-body').html(html);
        
        $('input[name="whatsapp_option"]').change(function() {
          var textoEfeito = $(this).val() === 'true' ? 'Imprimir/Enviar' : 'Imprimir';
          var $span = $('#printButton .button-text');
          $span.css('opacity', 0);
          setTimeout(function() {
            $span.text(textoEfeito);
            $span.css('opacity', 1);
          }, 200);
        });
      }
    }).catch(err => {
      console.error("Erro ao carregar configurações de impressão:", err);
      $('.overlay').hide();
    });
  });

  $("#datatable-quotes tbody").on("click", "tr td:nth-child(5)", function () {
    let codigo = $(this).closest("tr").find("td:nth-child(2)").text();
    Box(codigo);
  });

  BoxStart();
  $(".content-wrapper").append(datatable_html_status(true));
});

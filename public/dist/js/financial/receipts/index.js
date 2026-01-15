import { datatable_html, datatable } from "./utils/datatable.js";
import { filters } from "../../helpers/filters.js";
import { api_get } from "../../helpers/api/get.js";
import { BoxShow, BoxStart, ConverteData } from "../../helpers/box.js";

var dataTable;

function Box(id) {
  api_get("/contas_receber/" + id, {}).then((response) => {
    console.log(response);
    
    $("#box_codigo").text(response.codigo);
    $("#box_filial").text(response.filial.codigo + " / " + response.filial.nome_fantasia);
    $("#box_documento").text(response.documento);
    $("#box_num_bloqueto").text(response.num_bloqueto);
    $("#box_cliente").text(response.cliente.codigo + " / " + response.cliente.nome);
    $("#box_vendedor").text(response.vendedor.codigo + " / " + response.vendedor.nome);
    $("#box_vencimento").text(response.vencimento);
    $("#box_lancamento").text(response.data_lancamento);
    $("#box_pagamento").text(response.data_pagamento);
    $("#box_competencia").text(response.competencia);
    $("#box_valor").text(response.valor);
    $("#box_serie").text(response.serie.codigo + " / " + response.serie.nome);
    $("#box_tipo_recebimento").text(response.tipo_recebimento.codigo + " / " + response.tipo_recebimento.nome);
    $("#box_acrescimo").text(response.acrescimo);
    $("#box_juros").text(response.juros);
    $("#box_desconto").text(response.desconto);
    $("#box_plano_financeiro").text(response.plano_financeiro.codigo + " / " + response.plano_financeiro.nome + " / " + response.plano_financeiro.cod_contabil);
    $("#box_centro_custo").text(response.centro_custo.codigo + " / " + response.centro_custo.nome);
    $("#box_projeto").text(response.id_projeto.id_projeto + " / " + response.id_projeto.descricao);
    $("#box_historico").text(response.historico);
    BoxShow();
  });
}

$(document).ready(function () {
  $("#datatable-list-receipt").html(datatable_html());
  dataTable = datatable();
  filters(dataTable, "/conta_receber/");

  // Adicionar evento de clique para os cards (quando em mobile)
  $(document).on('click', '.receipt-card', function(e) {
    // Evitar que clique nos botões de ação também ative o box
    if (!$(e.target).closest('.receipt-card-actions').length && 
        !$(e.target).is('a') && 
        !$(e.target).is('button')) {
      const codigo = $(this).find('.receipt-card-header strong').text().replace('Código: ', '');
      if (codigo) {
        Box(codigo);
      }
    }
  });

  // Manter o evento original para a tabela
  $("#datatable tbody").on("click", "tr td:nth-child(4)", function () {
    let codigo = $(this).closest("tr").find("td:nth-child(2)").text();
    Box(codigo);
  });

  BoxStart();
});
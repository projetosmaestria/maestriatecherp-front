import { datatable_html_prices, datatable_prices } from "../../../sales/seller_price_tables/utils/datatable.js";
import { api_get } from "../../../helpers/api/get.js";

$(function () {
  
  $(".content-wrapper").append(datatable_html_prices(true));

  $( ".list-group").on('click', '.list-group-item', function() {
    var id = $(this).data('id');
    var desc = $(this).data('desc');
    $('.addPrecoVenda').attr('data-id', id);
    $( "#modal-dt-config-prices .modal-title" ).html( "Configuração <b>"+desc+"</b>" );
    $('input[name=preco_venda]').val($('#tab-precos input[id="preco_venda_tabela-'+id+'"]').val())
    $( "#modal-dt-config-prices" ).modal( "show" );
  });

  $(".addPrecoVenda").on('click', function() {
    var btnId = $(this).attr('data-id');
    $.each($('#tab-precos input[id$="_tabela-'+btnId+'"]'), function (index, value) {
      var el = $(value);
      el.remove()
    });
    $('<input>').attr({
      type: 'hidden',
      id: 'preco_venda_tabela-'+btnId,
      name: 'preco_venda_tabela',
      value: $('input[name=preco_venda]').val()
    }).appendTo('#tab-precos');

    $( "#modal-dt-config-prices" )
      .find("input,textarea,select")
         .val('')
         .end()
      .find("input[type=checkbox], input[type=radio]")
         .prop("checked", "")
         .end()
      .modal( "hide" );
  });

});
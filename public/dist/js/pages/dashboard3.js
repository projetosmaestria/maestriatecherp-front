/* global Chart:false */

var $salesChart;

$(function () {
  'use strict'

  moment.locale('pt-br');

  var today = new Date();
  var dd = String(today.getDate()).padStart(2, '0');
  var DD = String(today.getMonth() + 1).padStart(2, '0'); //January is 0!
  var yyyy = today.getFullYear();

  var today_date = dd + '/' + DD + '/' + yyyy;

  var last = new Date(today.getTime() - (7 * 24 * 60 * 60 * 1000));
  var dd = String(last.getDate()).padStart(2, '0');
  var mm = String(last.getMonth() + 1).padStart(2, '0'); //January is 0!
  var yyyy = last.getFullYear();
  
  var last_date = dd + '/' + mm + '/' + yyyy;

  $('#periodo').daterangepicker({
    locale: {
      format: 'DD/MM/YYYY',
      language: 'pt-br',
    },
    startDate: last_date,
    endDate: today_date
  });
  $('#periodo').on('apply.daterangepicker', function(ev, picker) {
    getVendas(picker.startDate.format('DD/MM/YYYY'), picker.endDate.format('DD/MM/YYYY'));
    getProdutos(picker.startDate.format('DD/MM/YYYY'), picker.endDate.format('DD/MM/YYYY'));
  });

  getDashboardInfo(last_date, today_date);
  getDashboardInfo2(last_date, today_date);
  getVendas(last_date, today_date);
  getProdutos(last_date, today_date);
});

function getDashboardInfo(data_inicial, data_final) {
  $.ajax({
        url: base_url + "/dashboard/api_get",
        type: 'post',
        data: { data_inicial: data_inicial, data_final: data_final },
        beforeSend: function( xhr ) {
        }
  })
  .done(function( data ) {
        var obj = JSON.parse(data);
        if(obj.erro == false) {
          $(".box-vendas-aberto").find('.info-box-text').find('small').html('(' + obj.quantidade_pedidos_venda_aberto + ')');
          $(".box-vendas-aberto").find('.info-box-number').html('R$ ' + obj.valor_pedidos_venda_aberto);
          
          $(".box-compras-aberto").find('.info-box-text').find('small').html('(' + obj.quantidade_pedidos_compra_aberto + ')');
          $(".box-compras-aberto").find('.info-box-number').html('R$ ' + obj.valor_pedidos_compra_aberto);
          
          $(".box-vendas-mes-atual").find('.info-box-text').find('small').html('(' + obj.quantidade_pedidos_venda_mes_vigente + ')');
          $(".box-vendas-mes-atual").find('.info-box-number').html('R$ ' + obj.valor_pedidos_venda_mes_vigente);
          
          $(".box-vendas-mes-anterior").find('.info-box-text').find('small').html('(' + obj.quantidade_pedidos_venda_mes_anterior + ')');
          $(".box-vendas-mes-anterior").find('.info-box-number').html('R$ ' + obj.valor_pedidos_venda_mes_anterior);
        }
        $(".overlay-dados").addClass('d-none');
        return false;
  });
}

function getDashboardInfo2(data_inicial, data_final) {
  $.ajax({
        url: base_url + "/dashboard/api_get_prodDSD",
        type: 'post',
        data: { data_inicial: data_inicial, data_final: data_final },
        beforeSend: function( xhr ) {
        }
  })
  .done(function( data ) {
        var obj = JSON.parse(data);
        if(obj.erro == false) {
          $(".box-rascunho").find('.info-box-number').html(' ' + obj.quantidade_rascunho);

          $(".box-reprovados").find('.info-box-number').html(' ' + obj.quantidade_reprovados);

          $(".box-sem-preco").find('.info-box-number').html(' ' + obj.quantidade_sem_preco);

          $(".box-sem-estoque").find('.info-box-number').html(' ' + obj.valor_pedidos_venda_mes_anterior);
        }
        $(".overlay-dados2").addClass('d-none');
        return false;
  });
}

function getVendas(data_inicial, data_final) {
  $.ajax({
      url: base_url + "/dashboard/api_get_vendas",
      type: 'post',
      data: { data_inicial: data_inicial, data_final: data_final },
      beforeSend: function( xhr ) {
        $(".overlay-vendas").removeClass('d-none');
      }
  })
  .done(function( data ) {
        var obj = JSON.parse(data);
        if(obj.erro == false) {

          if($salesChart!=null){
              $salesChart.destroy();
          }

          $(".total_qtd").html(obj.data[4]);
          $(".total_valor").html("R$ "+obj.data[3]);
          init_chart(obj.data);
        }
        $(".overlay-vendas").addClass('d-none');
        return false;
  });
}

function getProdutos(data_inicial, data_final) {
  if ( $.fn.DataTable.isDataTable( '#datatable' ) ) {
    $("#datatable").DataTable().clear().destroy();
  }
  return $("#datatable").DataTable({
        "responsive": true, 
        "columnDefs": [
              { "responsivePriority": 1, "targets": 0 },
              { "responsivePriority": 2, "targets": 1 },
              { "responsivePriority": 3, "targets": 2 },
              { "responsivePriority": 4, "targets": 3 }
        ],
        "lengthChange": true, 
        "pageLength" : 10,
        "lengthMenu": [ 10, 25, 50, 75, 100 ],
        "autoWidth": false,
        "ordering": true,
        "language": {
              "url": "//cdn.datatables.net/plug-ins/1.11.5/i18n/pt-BR.json"
        },
        "searching": true,
        "sDom": "rtipl",
        "processing": true,
        "serverSide": true,
        "aaSorting": [ [2,'desc'] ],
        "ajax": {
              "url": base_url + "/dashboard/api_get_produtos", 
              "dataType": "json", 
              "type":"post", 
              "data":{data_inicial: data_inicial, data_final: data_final}
        },
  });
}

function init_chart(data) {
  var ticksStyle = {
    fontColor: '#495057',
    fontStyle: 'bold'
  }

  var mode = 'index'
  var intersect = true

  $salesChart = $('#sales-chart')
  $salesChart = new Chart($salesChart, {
    data: {
      labels: data[0],
      datasets: [{
        type: 'line',
        data: data[1],
        data_extra: data[2],
        backgroundColor: 'transparent',
        borderWidth: '3',
        borderColor: '#007bff',
        borderColor: '#007bff',
        pointBorderColor: '#007bff',
        pointBackgroundColor: '#007bff',
        fill: false
      }]
    },
    options: {
      maintainAspectRatio: false,
      tooltips: {
        mode: mode,
        intersect: intersect,
        callbacks: {
          label: function(t, d) {
            return [
              t.yLabel.toLocaleString("pt-BR",{style:"currency", currency:"BRL"}), 
              d.datasets[0].data_extra[t.index] + ' vendas'
            ];
          }
        }
      },
      hover: {
        mode: mode,
        intersect: intersect
      },
      legend: {
        display: false
      },
      scales: {
        yAxes: [{
          // display: false,
          gridLines: {
            display: true,
            lineWidth: '4px',
            color: 'rgba(0, 0, 0, .2)',
            zeroLineColor: 'transparent'
          },
          ticks: $.extend({
            beginAtZero: true,
            suggestedMax: 200,
            callback: function(value, index, values) {
              return value.toLocaleString("pt-BR",{style:"currency", currency:"BRL"});
            }
          }, ticksStyle)
        }],
        xAxes: [{
          display: true,
          gridLines: {
            display: false
          },
          ticks: ticksStyle
        }]
      }
    }
  });
}

// lgtm [js/unused-local-variable]

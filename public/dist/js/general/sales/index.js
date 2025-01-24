import { datatable_html_sales, datatable_sales } from "./utils/datatable.js";
import { filters } from "../../helpers/filters.js";
import { api_get } from "../../helpers/api/get.js";
import { BoxShow, BoxStart } from "../../helpers/box.js";
import { datatable_html_status, datatable_status } from "../status/utils/datatable.js";

var dataTable;

function Box(id){
    BoxShow()

    api_get('/pedido/'+id, {}).then(response => {
        console.log(response)

        // Dados
        $('#box_codigo_pedido').text(response.codigo)

        let dataPreEntrega = moment(response.previsao_entrega).format('DD/MM/YYYY');
        $('#box_previsao_entrega').text(dataPreEntrega)
        
        let dataCadFormatada = moment(response.data_cadastro).format('DD/MM/YYYY');
        $('#box_data_cadastro').text(dataCadFormatada);

        $('#box_cliente').text(response.cliente?response.cliente.codigo + ' - ' + response.cliente.nome:'')
        $('#box_cliente_telefone').text(response.cliente?response.cliente.telefone:'')
        $('#box_tipo').text(response.cliente ? (response.cliente.tipo === 'J' ? 'CNPJ: ' : 'CPF: ') : '');
        $('#box_doc').text(response.cliente?response.cliente.doc:'')
        $('#box_vendedor').text(response.vendedor?response.vendedor.codigo + ' - ' + response.vendedor.nome:'')

        $('.overlay').hide()
    })
}

$( "#buscarStatus" ).click(function() {
    getStatus();
  });
  
  function getStatus() {
    $( "#modal-dt-status" ).modal( "show" );
  
    if ( ! $.fn.DataTable.isDataTable( '#datatable-status' ) ) {
      var dt_status = datatable_status(true);
    } else {
      $("#datatable-status").DataTable().clear().destroy();
      var dt_status = datatable_status(true);
    }
  
    $('#modal-dt-status').find('#datatable-status tbody').on('click', 'tr', function () {
      $("input[name='status_id']").val(dt_status.row( this ).data()[0]);
      $("input[name='status']").val(dt_status.row( this ).data()[0] + " - " + dt_status.row( this ).data()[1]);
      $( "#modal-dt-status" ).modal( "hide" );
    });
  }

$(document).ready(function() {
    console.log("teste")
    $("#datatable-list-sales").html(datatable_html_sales());
      dataTable = datatable_sales();
      filters(dataTable, '/pedido/');
      
    $("#datatable-sales tbody").on('click', 'tr', e=>{
        Box(e.currentTarget.children[1].innerText)
    })

    BoxStart()

    $(".content-wrapper").append(datatable_html_status(true));
});

import { datatable_html_vehicles_history, datatable } from "./utils/datatable.js";
import { filters } from "../../helpers/filters.js";
import { BoxShow, BoxStart, ConverteData } from "../../helpers/box.js"

var dataTable;

function Box(id){
      api_get('/historico_vei/'+id, {}).then(response => {
          console.log(response)
          $('#box_codigo').text(response.veiculo);
          $('#box_data_cadastro').text(ConverteData(response.data_cadastro))
          $('#box_data_gps').text(ConverteData(response.data_gps))
  
          BoxShow()
      })
  }
  

$(document).ready(function() {
      $("#datatable-list-vehicles_history").html(datatable_html_vehicles_history());
      dataTable = datatable(false, "#datatable-vehicles_history");

      filters(dataTable, '/historico_veic/');

      $("#datatable tbody").on("click", "tr td:nth-child(4)", function () {
            let codigo = $(this).closest("tr").find("td:nth-child(2)").text();
            Box(codigo);
      });
      
      BoxStart()
});
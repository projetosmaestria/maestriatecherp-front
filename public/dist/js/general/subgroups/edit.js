import { datatable_html, datatable } from "../groups/utils/datatable.js";
import { api_get_id } from "../../helpers/api/get_id.js";
import { api_put } from "../../helpers/api/put.js";

$(function () {
  api_get_id('/subgrupo/', $("#id").val()).then(response => {
    if(response.ativo == 'S') {
      $("input[data-bootstrap-switch]").bootstrapSwitch('state', true);
    } else {
      $("input[data-bootstrap-switch]").bootstrapSwitch('state', false);
    }
    $("input[name=grupo_id]").val(response.cod_grupo);
    $("input[name=grupo]").val(response.cod_grupo + " - " + response.grupo.nome);
    $("input[name=descricao]").val(response.descricao);
  });

  $(".content-wrapper").append(datatable_html(true));

  $('form').on('submit', function(e){
    e.preventDefault();
    var form = $(this)[0];
    var body = JSON.stringify({
      cod_grupo: $('input[name="grupo_id"]').val(),
      descricao: $('input[name="descricao"]').val(),
      ativo: $('[name="ativo"]').is(":checked") ? 'S' : 'N'
    });
    api_put('/subgrupo/', $("#id").val(), body).then(response => {
      toastr["success"]("Subgrupo #"+$("#id").val()+" editado.", "Sucesso");
      window.history.back();
    });
  });
});

$( "#grupo" ).focus(function() {
      getGrupo();
});

function getGrupo() {
      $( "#modal-dt-groups" ).modal( "show" );

      if ( ! $.fn.DataTable.isDataTable( '#datatable' ) ) {
            var dt_grupo = datatable(true);
      }

      $('#modal-dt-groups').find('#datatable tbody').on('click', 'tr', function () {
            $("input[name='grupo_id']").val(dt_grupo.row( this ).data()[0]);
            $("input[name='grupo']").val(dt_grupo.row( this ).data()[0] + " - " + dt_grupo.row( this ).data()[1]);
            $( "#modal-dt-groups" ).modal( "hide" );
      });
}
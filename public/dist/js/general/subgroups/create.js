import { datatable_html_groups, datatable_groups } from "../groups/utils/datatable.js";
import { api_post } from "../../helpers/api/post.js";

$(function () {
  $("input[data-bootstrap-switch]").each(function(){
    $(this).bootstrapSwitch('state', $(this).prop('checked'));
  });

  $(".content-wrapper").append(datatable_html_groups(true));

  $('form').on('submit', function(e){
    e.preventDefault();
    var form = $(this)[0];
    var body = JSON.stringify({
      cod_grupo: $('input[name="grupo_id"]').val(),
      descricao: $('input[name="descricao"]').val(),
      ativo: $('[name="ativo"]').is(":checked") ? 'S' : 'N'
    });
    api_post('/subgrupo/', body).then(response => {
      toastr["success"]("Subgrupo #"+response.id+" criado.", "Sucesso");
      window.history.back();
    });
  });
});

$( "#grupo" ).focus(function() {
  getGrupo();
});

function getGrupo() {
  $( "#modal-dt-groups" ).modal( "show" );

  if ( ! $.fn.DataTable.isDataTable( '#datatable-groups' ) ) {
    var dt_grupo = datatable_groups(true);
  } else {
    $("#datatable-groups").DataTable().clear().destroy();
    var dt_grupo = datatable_groups(true);
  }

  $('#modal-dt-groups').find('#datatable-groups tbody').on('click', 'tr', function () {
    $("input[name='grupo_id']").val(dt_grupo.row( this ).data()[0]);
    $("input[name='grupo']").val(dt_grupo.row( this ).data()[0] + " - " + dt_grupo.row( this ).data()[1]);
    $( "#modal-dt-groups" ).modal( "hide" );
  });
}
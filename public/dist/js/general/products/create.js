import { datatable_html, datatable } from "../groups/utils/datatable.js";
import { datatable_html_sub, datatable_sub } from "../subgroups/utils/datatable.js";
import { api_post } from "../../helpers/api/post.js";

$(function () {
  $("input[data-bootstrap-switch]").each(function(){
    $(this).bootstrapSwitch('state', $(this).prop('checked'));
  });

  $(".content-wrapper").append(datatable_html(true));
  $(".content-wrapper").append(datatable_html_sub(true));

  $('form').on('submit', function(e){
    e.preventDefault();
    var form = $(this)[0];
    var body = JSON.stringify({
      descricao: $('input[name="descricao"]').val(),
      ativo: $('[name="ativo"]').is(":checked") ? 'S' : 'N'
    });
    api_post('/produto/', body).then(response => {
      toastr["success"]("Produto #"+response.codigo+" criado.", "Sucesso");
      window.history.back();
    });
  });
});

$( "#grupo" ).focus(function() {
      getGrupo();
});

function getGrupo() {
  $( "#modal-dt-groups" ).modal( "show" );

  if ( ! $.fn.DataTable.isDataTable( '#datatable-group' ) ) {
        var dt_grupo = datatable(true);
  }

  $('#modal-dt-groups').find('#datatable-group tbody').on('click', 'tr', function () {
        $("input[name='grupo_id']").val(dt_grupo.row( this ).data()[0]);
        $("input[name='grupo']").val(dt_grupo.row( this ).data()[0] + " - " + dt_grupo.row( this ).data()[1]);
        $( "#modal-dt-groups" ).modal( "hide" );
  });
}

$( "#subgrupo" ).focus(function() {
      getSubgrupo();
});

function getSubgrupo() {
  $( "#modal-dt-subgroups" ).modal( "show" );

  if ( ! $.fn.DataTable.isDataTable( '#datatable-subgroup' ) ) {
    var dt_subgrupo = datatable_sub(true);
  } else {
    $("#datatable-subgroup").DataTable().clear().destroy();
    var dt_subgrupo = datatable_sub(true);
  }

  $('#modal-dt-subgroups').find('#datatable-subgroup tbody').on('click', 'tr', function () {
    $("input[name='subgrupo']").val(dt_subgrupo.row( this ).data()[0] + " - " + dt_subgrupo.row( this ).data()[2]);
    $( "#modal-dt-subgroups" ).modal( "hide" );
  });
}
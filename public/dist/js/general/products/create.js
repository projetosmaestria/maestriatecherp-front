import { datatable_html_caracs, datatable_caracs } from "../grid_features/utils/datatable.js";
import { datatable_html_groups, datatable_groups } from "../groups/utils/datatable.js";
import { datatable_html_subs, datatable_subs } from "../subgroups/utils/datatable.js";
import { datatable_html_brands, datatable_brands } from "../brands/utils/datatable.js";
import { datatable_html_cats, datatable_cats } from "../categories/utils/datatable.js";
import { datatable_html_unids, datatable_unids } from "../unit_measurement/utils/datatable.js";
import { api_post } from "../../helpers/api/post.js";

$(function () {
  $("input[data-bootstrap-switch]").each(function(){
    $(this).bootstrapSwitch('state', $(this).prop('checked'));
  });

  $(".content-wrapper").append(datatable_html_caracs(true));
  $(".content-wrapper").append(datatable_html_groups(true));
  $(".content-wrapper").append(datatable_html_subs(true));
  $(".content-wrapper").append(datatable_html_brands(true));
  $(".content-wrapper").append(datatable_html_cats(true));
  $(".content-wrapper").append(datatable_html_unids(true));

  getCaraGrade();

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

  var isDone = false;
  $("#modal-dt-caracs").on('hide.bs.modal', function(e){
    if (isDone === true)
    {
        isDone = false;
        return;
    }
    e.preventDefault();

    var dt_caracs = $("#datatable-caracs").DataTable();
    var r = dt_caracs.rows( { selected: true } );
    var count = r.data().length;
    for(var i=0; i<count; i++)
    {
      $('<input>').attr({
        type: 'hidden',
        name: 'carac_grade[]',
        value: r.data()[i][0]
      }).appendTo('#form-prod-configurable');
    }
    if(count > 0) {
      isDone = true;
      $( "#modal-dt-caracs" ).modal( "hide" );
    }
  });

});

function getCaraGrade() {
  $( "#modal-dt-caracs" ).modal( "show" );

  if ( ! $.fn.DataTable.isDataTable( '#datatable-caracs' ) ) {
    var dt_caracs = datatable_caracs(true, {"select": {'style': 'multi'}, 'sDom': 'rtpl'});
  } else {
    var dt_caracs = $("#datatable-caracs").DataTable();
  }

}

$( "#grupo" ).focus(function() {
  getGrupo();
});
$( "#btn-get-grupo" ).click(function() {
  getGrupo();
});

function getGrupo() {
  $( "#modal-dt-groups" ).modal( "show" );

  if ( ! $.fn.DataTable.isDataTable( '#datatable-groups' ) ) {
    var dt_grupo = datatable_groups(true);
  } else {
    var dt_grupo = $("#datatable-groups").DataTable();
  }

  $('#modal-dt-groups').find('#datatable-groups tbody').on('click', 'tr', function () {
        $("input[name='grupo_id']").val(dt_grupo.row( this ).data()[0]);
        $("input[name='grupo']").val(dt_grupo.row( this ).data()[0] + " - " + dt_grupo.row( this ).data()[1]);
        $( "#modal-dt-groups" ).modal( "hide" );
        $( "#subgrupo" ).attr('disabled', false);
        $( "#btn-get-subgrupo" ).attr('disabled', false);
        $( "#subgrupo" ).val('');
        $( "#subgrupo_id" ).val('');
  });
}

$( "#subgrupo" ).focus(function() {
  getSubgrupo();
});
$( "#btn-get-subgrupo" ).click(function() {
  getSubgrupo();
});

function getSubgrupo() {
  $( "#modal-dt-subs" ).modal( "show" );

  if ( $.fn.DataTable.isDataTable( '#datatable-subs' ) ) {
    $("#datatable-subs").DataTable().clear().destroy();
    $("#datatable-subs").empty();
  }
  var dt_subgrupo = datatable_subs(true);

  $('#modal-dt-subs').find('#datatable-subs tbody').on('click', 'tr', function () {
    $("input[name='subgrupo']").val(dt_subgrupo.row( this ).data()[0] + " - " + dt_subgrupo.row( this ).data()[2]);
    $( "#modal-dt-subs" ).modal( "hide" );
  });
}

$( "#marca" ).focus(function() {
  getMarca();
});
$( "#btn-get-marca" ).click(function() {
  getMarca();
});

function getMarca() {
  $( "#modal-dt-brands" ).modal( "show" );

  if ( ! $.fn.DataTable.isDataTable( '#datatable-brands' ) ) {
    var dt_marca = datatable_brands(true);
  } else {
    var dt_marca = $("#datatable-brands").DataTable();
  }

  $('#modal-dt-brands').find('#datatable-brands tbody').on('click', 'tr', function () {
    $("input[name='marca_id']").val(dt_marca.row( this ).data()[0]);
    $("input[name='marca']").val(dt_marca.row( this ).data()[0] + " - " + dt_marca.row( this ).data()[1]);
    $( "#modal-dt-brands" ).modal( "hide" );
  });
}

$( "#categoria" ).focus(function() {
  getCategoria();
});
$( "#btn-get-categoria" ).click(function() {
  getCategoria();
});

function getCategoria() {
  $( "#modal-dt-cats" ).modal( "show" );

  if ( ! $.fn.DataTable.isDataTable( '#datatable-cats' ) ) {
    var dt_categoria = datatable_cats(true);
  } else {
    var dt_categoria = $("#datatable-cats").DataTable();
  }

  $('#modal-dt-cats').find('#datatable-cats tbody').on('click', 'tr', function () {
        $("input[name='categoria_id']").val(dt_categoria.row( this ).data()[0]);
        $("input[name='categoria']").val(dt_categoria.row( this ).data()[0] + " - " + dt_categoria.row( this ).data()[1]);
        $( "#modal-dt-cats" ).modal( "hide" );
  });
}

$( "#unidade_medida" ).focus(function() {
  getUnidadeMedida();
});
$( "#btn-get-unidade_medida" ).click(function() {
  getUnidadeMedida();
});

function getUnidadeMedida() {
  $( "#modal-dt-unids" ).modal( "show" );

  if ( ! $.fn.DataTable.isDataTable( '#datatable-unids' ) ) {
    var dt_unidade_medida = datatable_unids(true);
  } else {
    var dt_unidade_medida = $("#datatable-unids").DataTable();
  }

  $('#modal-dt-unids').find('#datatable-unids tbody').on('click', 'tr', function () {
    //$("input[name='marca_id']").val(dt_unidade_medida.row( this ).data()[0]);
    //$("input[name='marca']").val(dt_unidade_medida.row( this ).data()[0] + " - " + dt_unidade_medida.row( this ).data()[1]);
    $( "#modal-dt-unids" ).modal( "hide" );
  });
}
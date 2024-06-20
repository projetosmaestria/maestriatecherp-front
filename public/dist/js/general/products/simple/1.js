import { datatable_html_groups, datatable_groups } from "../../groups/utils/datatable.js";
import { datatable_html_subs, datatable_subs } from "../../subgroups/utils/datatable.js";
import { datatable_html_brands, datatable_brands } from "../../brands/utils/datatable.js";
import { datatable_html_cats, datatable_cats } from "../../categories/utils/datatable.js";
import { datatable_html_projects, datatable_projects } from "../../projects/utils/datatable.js";
import { datatable_html_activities, datatable_activities } from "../../projects_ativities/utils/datatable.js";

$(function () {

  $('.decimal').inputmask({
    'alias':          'decimal',
    'groupSeparator': ',',
    'autoGroup':      true, 
    'digits':         2,
    'digitsOptional': false,
    'placeholder':    '0,00',
    'radixPoint': ','
  });

  $('.decimal4').inputmask({
    'alias':          'decimal',
    'groupSeparator': ',',
    'autoGroup':      true, 
    'digits':         4,
    'digitsOptional': false,
    'placeholder':    '0,0000',
    'radixPoint': ','
  });

  $(".content-wrapper").append(datatable_html_groups(true));
  $(".content-wrapper").append(datatable_html_subs(true));
  $(".content-wrapper").append(datatable_html_brands(true));
  $(".content-wrapper").append(datatable_html_cats(true));
  $(".content-wrapper").append(datatable_html_projects(true));
  $(".content-wrapper").append(datatable_html_activities(true));

});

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
    $("input[name='subgrupo_id']").val(dt_subgrupo.row( this ).data()[0]);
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

$( "#projeto" ).focus(function() {
  getProjeto();
});
$( "#btn-get-projeto" ).click(function() {
  getProjeto();
});

function getProjeto() {
  $( "#modal-dt-projects" ).modal( "show" );

  if ( ! $.fn.DataTable.isDataTable( '#datatable-projects' ) ) {
    var dt_projeto = datatable_projects(true);
  } else {
    var dt_projeto = $("#datatable-projects").DataTable();
  }

  $('#modal-dt-projects').find('#datatable-projects tbody').on('click', 'tr', function () {
    $("input[name='id_projeto']").val(dt_projeto.row( this ).data()[0]);
    $("input[name='projeto']").val(dt_projeto.row( this ).data()[0] + " - " + dt_projeto.row( this ).data()[1]);

    $("input[name='id_atividade']").val('');
    $("input[name='atividade']").val('');

    $( "#modal-dt-projects" ).modal( "hide" );
  });
}

$( "#atividade" ).focus(function() {
  getAtividade();
});
$( "#btn-get-atividade" ).click(function() {
  getAtividade();
});

function getAtividade() {
  $("#modal-dt-activities" ).modal( "show" );
  $("#datatable-activities").DataTable().destroy();
  datatable_activities(true);

  // if ( ! $.fn.DataTable.isDataTable( '#datatable-activities' ) ) {
  //   var dt_atividade = datatable_activities(true);
  // } else {
  //   var dt_atividade = $("#datatable-activities").DataTable();
  // }

  $('#modal-dt-activities').find('#datatable-activities tbody').on('click', 'tr', function () {
    $("input[name='id_atividade']").val(this.childNodes[0].innerText);
    $("input[name='atividade']").val(this.childNodes[0].innerText + " - " + this.childNodes[1].innerText);
    $( "#modal-dt-activities" ).modal( "hide" );
  });
}

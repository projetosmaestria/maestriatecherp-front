import { datatable_html_caracs, datatable_caracs } from "../../grid_features/utils/datatable.js";
import { datatable_html_groups, datatable_groups } from "../../groups/utils/datatable.js";
import { datatable_html_subs, datatable_subs } from "../../subgroups/utils/datatable.js";
import { datatable_html_brands, datatable_brands } from "../../brands/utils/datatable.js";
import { datatable_html_cats, datatable_cats } from "../../categories/utils/datatable.js";
import { api_post } from "../../../helpers/api/post.js";

$(function () {
  $("input[data-bootstrap-switch]").each(function(){
    $(this).bootstrapSwitch('state', $(this).prop('checked'));
  });

  $('.decimal').inputmask({
    'alias':          'decimal',
    'groupSeparator': ',',
    'autoGroup':      true, 
    'digits':         2,
    'digitsOptional': false,
    'placeholder':    '0,00',
    'radixPoint': ','
  });

  $(".content-wrapper").append(datatable_html_caracs(true));
  $(".content-wrapper").append(datatable_html_groups(true));
  $(".content-wrapper").append(datatable_html_subs(true));
  $(".content-wrapper").append(datatable_html_brands(true));
  $(".content-wrapper").append(datatable_html_cats(true));

  getCaraGrade();

  $('.btnSave').on('click', function(e){
    var form = $("#form-prod-configurable")[0];
    var reportValidity = form.reportValidity();
    
    if(reportValidity){
      var formdata = new FormData(form);
      //var entries = Object.fromEntries(formdata);
      var entries = serializeForm(formdata);

      var produtos = [];
      var itens_grade = [];
      var caracteristicas_grade = [];
      var unid_grade = [];

      var table_prods = $('.dt-produto-add').DataTable();
      var data_prods = table_prods
          .rows()
          .data();
      data_prods.each(function (value, index) {
        itens_grade = [];
        $(value).each(function (i, v) {
          var isLastElement = i == $(value).length -1;
          if(!isLastElement && i > 2) {
            itens_grade.push({
              carac: $($('.dt-produto-add th').get(i)).data('id'),
              valor: v
            });
          }
        });

        var aux_cod_barras = $(value[1]).get(0);
        var aux_peso = $(value[2]).get(0);

        var aux_cod_barras = $(aux_cod_barras).attr('id');
        var aux_peso = $(aux_peso).attr('id');

        produtos.push({
          cod_barras: $("#"+aux_cod_barras).val(),
          peso: $("#"+aux_peso).val(),
          itens_grade: itens_grade
        });
        
      });

      $('input[name^="valor_padrao"]').each(function (index, value) {
        var explode_name = $(value).attr('name').replace('valor_padrao-', '');
        caracteristicas_grade.push({
          carac: explode_name,
          valor: $(value).val()
        });
      });

      var count_unid_grade = 1;
      $('input[name="unidade_medida_id"]').each(function (index, value) {
        var obj_unid = {
          codunid: $($('input[name="unidade_medida_id"]').get(index)).val(),
          item: count_unid_grade,
          sigla: $($('input[name="sigla_unidade_medida"]').get(index)).val(),
          descricao: $($('input[name="descricao_unidade_medida"]').get(index)).val(),
          fracionavel: $($('input[name="fracionavel_unidade_medida"]').get(index)).val(),
          fator_val: $($('input[name="fator_valor_unidade_medida"]').get(index)).val(),
          fator_qtde: $($('input[name="fator_qtde_unidade_medida"]').get(index)).val(),
          codigo_barras: $($('input[name="cod_barras_unidade_medida"]').get(index)).val()
        };

        if($('input[name="padrao"]').val() == $($('input[name="unidade_medida_id"]').get(index)).val()) {
          obj_unid.padr_ent = 'S';
        } else {
          obj_unid.padr_ent = 'N';
        }
        if($('input[name="padrao_s"]').val() == $($('input[name="unidade_medida_id"]').get(index)).val()) {
          obj_unid.padr_sai = 'S';
        } else {
          obj_unid.padr_sai = 'N';
        }

        unid_grade.push(obj_unid);

        count_unid_grade++;
      });

      entries.unid_grade = unid_grade;
      entries.caracteristicas_grade = caracteristicas_grade;
      entries.produtos = produtos;
      entries.ativo = $('[name="ativo"]').is(":checked") ? 'S' : 'N';
      console.log(entries)
      
      var body = JSON.stringify(entries);
      api_post('/grade/', body).then(response => {
        /*toastr["success"]("Produto #"+response.codigo+" criado.", "Sucesso");
        window.history.back();*/

        console.log(response)
      });
    } else {
      var html_warning = '';
      $.each($("form :invalid"), function (index, value) {
        var label = $("label[for='" + $(value).attr('id') + "']");
        if(html_warning != '')
          html_warning += '<br>';
        html_warning += label.text();
      });
      toastr["warning"](html_warning, "Preencha todos campos obrigatórios:");
    }
    return false;
    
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
        name: 'carac_grade',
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
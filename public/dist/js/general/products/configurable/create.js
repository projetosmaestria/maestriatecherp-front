import { datatable_html_caracs, datatable_caracs } from "../../grid_features/utils/datatable.js";
import { api_post } from "../../../helpers/api/post.js";
import { api_get } from "../../../helpers/api/get.js";

$(function () {
  $("input[data-bootstrap-switch]").each(function(){
    $(this).bootstrapSwitch('state', $(this).prop('checked'));
  });

  $(".content-wrapper").append(datatable_html_caracs(true));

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
      var tabprecos = [];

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
          cod_barras: $('#num_fabricante').val() + '-' + $("#"+aux_cod_barras).val(),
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

        if($('input[name="padrao"]:checked').val() == $($('input[name="unidade_medida_id"]').get(index)).val()) {
          obj_unid.padr_ent = 'S';
        } else {
          obj_unid.padr_ent = 'N';
        }
        if($('input[name="padrao_s"]:checked').val() == $($('input[name="unidade_medida_id"]').get(index)).val()) {
          obj_unid.padr_sai = 'S';
        } else {
          obj_unid.padr_sai = 'N';
        }

        unid_grade.push(obj_unid);

        count_unid_grade++;
      });

      $('input[name="preco_venda_tabela"]').each(function (index, value) {
        var explode_id = $(value).attr('id').replace('preco_venda_tabela-', '');
        tabprecos.push({
          tabela: explode_id,
          preco: $(value).val()
        });
      });

      entries.tabprecos = tabprecos;
      entries.unid_grade = unid_grade;
      entries.caracteristicas_grade = caracteristicas_grade;
      entries.produtos = produtos;
      entries.ativo = $('[name="ativo"]').is(":checked") ? 'S' : 'N';
      
      var body = JSON.stringify(entries);
      api_post('/grade/', body).then(response => {
        toastr["success"]("Produto #"+response.codigo+" criado.", "Sucesso");
        window.onbeforeunload = null
        if(confirm('Deseja continuar cadastrando?')){
          location.href = '/general/products/create_configurable'
        }else{
          //window.history.go(-2);
          location.href = '/general/products/index_configurable'
        }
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

  $( "#tab-precos-tab" ).click(function() {
    $(".overlay").removeClass('d-none');
    api_get('/tab_preco_vendedor/', {vendedor: $("input[name=vendedor_id]").val()}).then(response => {
      var html = '';
      $.each(response.data.tabelas, function (index, value) {
        html += '<li class="list-group-item d-flex justify-content-between align-items-center" role="button" data-id="'+value.id+'" data-desc="'+value.descricao+'">'+value.id+' / '+value.descricao+'<i class="fas fa-cog"></i></li>';
      });
      $(".list-group").html(html);
      $(".overlay").addClass('d-none');
    });
  });

  var loadEng = false;
  $( "#tab-engenharia-tab" ).click(function() {
    if(!loadEng) {

      $(".overlay").removeClass('d-none');

      api_get('/caracteristica/').then(response => {

        var dt_engenharia_add = $(".dt-engenharia-add").DataTable();
        $.each(response.data, function (index, value) {
          console.log(value)
          var obj = [];
          obj.push(value.codigo);
          obj.push(value.descricao);
          obj.push(value.unidade);
          obj.push('<input type="text" name="valor_padrao-'+value.codigo+'" class="form-control decimal" value="">');
          var row = dt_engenharia_add.row.add(obj).draw();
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
        $(".overlay").addClass('d-none');
        loadEng = true;
      });

    }
  });

  var loadCaracs = false;
  $( "#tab-produtos-tab" ).click(function() {
    if(!loadCaracs) {

      $(".overlay").removeClass('d-none');

      var carac_grade_ids = [];
      $.each($('input[name="carac_grade"]'), function (index, value) {
        carac_grade_ids.push($(value).val());
      });
      api_get('/carac_grade/', {id: carac_grade_ids.join(",")}).then(response => {
        $.each(response.data, function (index, value) {
          var cod = value.codigo;
          var desc = value.descricao;
          $("#tab-produtos #pills-tab").append('<li class="nav-item">'+
            '<a class="nav-link" id="pills-'+cod+'-tab" data-toggle="pill" href="#pills-'+cod+'" role="tab" aria-controls="pills-'+cod+'" aria-selected="false">'+desc+'</a>'+
          '</li>');

          var htmlContent = '<div class="tab-pane fade" id="pills-'+cod+'" role="tabpanel" aria-labelledby="pills-'+cod+'-tab">';
    
          $.each(value.itens_caracs, function (index, value) {
            htmlContent += '<div class="form-check"><input type="checkbox" class="form-check-input" id="prod_carac_item-'+value.codigo+'" data-parent="'+cod+'" data-item="'+value.codigo+'" data-item-desc="'+value.valor+'" name="prod_carac_item" value="'+value.codigo+'"><label class="form-check-label" for="prod_carac_item-'+value.codigo+'">'+value.valor+'</label></div>';
          });
          htmlContent += '</div>';
          $("#tab-produtos #pills-tabContent").append(htmlContent);

          $(".dt-produto-add thead tr").append('<th data-id="'+value.codigo+'">'+value.descricao+'</th>');
        });
        $(".dt-produto-add thead tr").append('<th></th>');

        $("#tab-produtos #pills-tabContent").append('<br><button type="button" class="btn btn-light btnGerarProdutos"><i class="fas fa-cogs"></i> Gerar produtos</button>');
        $(".dt-produto-add").DataTable();
        $(".overlay").addClass('d-none');
        loadCaracs = true;
      });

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

window.onbeforeunload = function() {
    return "Se você atualizar a página, seus dados serão perdidos! Deseja atualizar?";
};
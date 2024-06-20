import { datatable_html_caracs, datatable_caracs } from "../../grid_features/utils/datatable.js";
import { api_post } from "../../../helpers/api/post.js";
import { api_get } from "../../../helpers/api/get.js";

$(function () {
  $("input[data-bootstrap-switch]").each(function(){
    $(this).bootstrapSwitch('state', $(this).prop('checked'));
  });

  $('.btnSave').on('click', function(e){
    var form = $("#form-prod-simple")[0];
    var reportValidity = form.reportValidity();
    
    if(reportValidity){
      var formdata = new FormData(form);
      //var entries = Object.fromEntries(formdata);
      var entries = serializeForm(formdata);

      var produtos = [];
      var unid_grade = [];
      var tabprecos = [];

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
      entries.ativo = $('[name="ativo"]').is(":checked") ? 'S' : 'N';
      
      var body = JSON.stringify(entries);
      api_post('/produto/', body).then(response => {
        toastr["success"]("Produto #"+response.codigo+" criado.", "Sucesso");
        window.onbeforeunload = null
        if(confirm('Deseja continuar cadastrando?')){
          location.href = '/general/products/create_simple'
        }else{
          //window.history.go(-2);
          location.href = '/general/products/index_simple'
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

  
});

window.onbeforeunload = function() {
    return "Se você atualizar a página, seus dados serão perdidos! Deseja atualizar?";
};
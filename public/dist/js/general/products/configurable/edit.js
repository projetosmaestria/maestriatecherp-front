import { api_get } from "../../../helpers/api/get.js";
import { api_get_id } from "../../../helpers/api/get_id.js";
import { api_put } from "../../../helpers/api/put.js";

$(function () {
  api_get_id('/grade/', $("#id").val()).then(response => {

    if(response.carac_grade) {
      response.carac_grade.forEach(function(item) {
        $('<input>').attr({
          type: 'hidden',
          name: 'carac_grade',
          value: item.codigo
        }).appendTo('#form-prod-configurable');
      });
    }
    
    if(response.ativo == 'S') {
      $("input[data-bootstrap-switch]").bootstrapSwitch('state', true);
    } else {
      $("input[data-bootstrap-switch]").bootstrapSwitch('state', false);
    }
    $("input[name=descricao]").val(response.descricao);
    $("select[name=tipo]").val(response.tipo);
    $("input[name=num_fabricante]").val(response.num_fabricante);
    $("input[name=num_original]").val(response.num_original);
    $("input[name=outro_cod]").val(response.outro_cod);
    $("input[name=grupo_id]").val(response.grupo.codigo);
    $("input[name=grupo]").val(response.grupo.codigo + " - " + response.grupo.nome);
    if(response.subgrupo) {
      $("input[name=subgrupo_id]").val(response.subgrupo.id);
      $("input[name=subgrupo]").val(response.subgrupo.id + " - " + response.subgrupo.descricao);
      $( "#subgrupo" ).attr('disabled', false);
      $( "#btn-get-subgrupo" ).attr('disabled', false);
    }
    if(response.marca) {
      $("input[name=marca_id]").val(response.marca.codigo);
      $("input[name=marca]").val(response.marca.codigo + " - " + response.marca.descricao);
    }
    if(response.categoria) {
      $("input[name=categoria_id]").val(response.categoria.codigo);
      $("input[name=categoria]").val(response.categoria.codigo + " - " + response.categoria.descricao);
    }
    if(response.projeto) {
      $("input[name=id_projeto]").val(response.projeto.id_projeto);
      $("input[name=projeto]").val(response.projeto.id_projeto + " - " + response.projeto.descricao);
    }
    if(response.projeto_atividade) {
      $("input[name=id_atividade]").val(response.projeto_atividade.id_atividade);
      $("input[name=atividade]").val(response.projeto_atividade.id_atividade + " - " + response.projeto_atividade.descricao);
    }
    $("input[name=peso]").val(response.peso);
    $("input[name=descricao_ecommerce]").val(response.descricao_ecommerce);
    //$("input[name=informacao_html]").val(response.informacao_html);
    if(response.unidades) {
      var dt_unidade_medida_add = $(".dt-unidades-medida-add").DataTable();

      response.unidades.forEach(function(item) {
        var fracionavel_unidade_medida;
        if(item.unid_grade.fracionavel == "S")
          fracionavel_unidade_medida = "Sim";
        else
          item.unid_grade.fracionavel = "Não";


        var padrao = "";
        var padrao_s = "";
        if(item.unid_grade.padr_ent == "S")
          padrao = "checked";
        if(item.unid_grade.padr_sai == "S")
          padrao_s = "checked";

        var row = dt_unidade_medida_add.row.add([item.unid_grade.descricao, item.unid_grade.sigla, fracionavel_unidade_medida, '<input type="radio" name="padrao" value="'+item.unid_grade.codunid+'" '+padrao+'>', '<input type="radio" name="padrao_s" value="'+item.unid_grade.codunid+'" '+padrao_s+'>', parseFloat(item.unid_grade.fator_val).toLocaleString('pt-br', {minimumFractionDigits: 2}), parseFloat(item.unid_grade.fator_qtde).toLocaleString('pt-br', {minimumFractionDigits: 2}), item.unid_grade.codigo_barras, '<i class="fas fa-times" data-id="'+item.unid_grade.codunid+'"></i>']).draw();
      
        $('<input>').attr({
              type: 'hidden',
              id: 'unidade_medida_id-'+item.unid_grade.codunid,
              name: 'unidade_medida_id',
              value: item.unid_grade.codunid
            }).appendTo('.row-unidade-medida');
        $('<input>').attr({
              type: 'hidden',
              id: 'descricao_unidade_medida-'+item.unid_grade.codunid,
              name: 'descricao_unidade_medida',
              value: item.unid_grade.descricao
            }).appendTo('.row-unidade-medida');
        $('<input>').attr({
              type: 'hidden',
              id: 'sigla_unidade_medida-'+item.unid_grade.codunid,
              name: 'sigla_unidade_medida',
              value: item.unid_grade.sigla
            }).appendTo('.row-unidade-medida');
        $('<input>').attr({
              type: 'hidden',
              id: 'fracionavel_unidade_medida-'+item.unid_grade.codunid,
              name: 'fracionavel_unidade_medida',
              value: item.unid_grade.fracionavel
            }).appendTo('.row-unidade-medida');
        $('<input>').attr({
              type: 'hidden',
              id: 'fator_valor_unidade_medida-'+item.unid_grade.codunid,
              name: 'fator_valor_unidade_medida',
              value: parseFloat(item.unid_grade.fator_val).toLocaleString('pt-br', {minimumFractionDigits: 2})
            }).appendTo('.row-unidade-medida');
        $('<input>').attr({
              type: 'hidden',
              id: 'fator_qtde_unidade_medida-'+item.unid_grade.codunid,
              name: 'fator_qtde_unidade_medida',
              value: parseFloat(item.unid_grade.fator_qtde).toLocaleString('pt-br', {minimumFractionDigits: 2})
            }).appendTo('.row-unidade-medida');
        $('<input>').attr({
              type: 'hidden',
              id: 'cod_barras_unidade_medida-'+item.unid_grade.codunid,
              name: 'cod_barras_unidade_medida',
              value: item.unid_grade.codigo_barras
            }).appendTo('.row-unidade-medida');
      });
    }
    if(response.tabelas) {
      response.tabelas.forEach(function(item) {
        $('<input>').attr({
          type: 'hidden',
          id: 'preco_venda_tabela-'+item.grade_tabprecos.tabela,
          name: 'preco_venda_tabela',
          value: parseFloat(item.grade_tabprecos.preco).toLocaleString('pt-br', {minimumFractionDigits: 2})
        }).appendTo('#tab-precos');

        $('.list-group').append('<li class="list-group-item d-flex justify-content-between align-items-center" role="button" data-id="'+item.id+'" data-desc="'+item.descricao+'">'+item.id+' / '+item.descricao+'<i class="fas fa-cog"></i></li>');
      });
    }
    $("input[name=ult_custo]").val(parseFloat(response.ult_custo).toLocaleString('pt-br', {minimumFractionDigits: 2}));
    $("input[name=custo_medio]").val(parseFloat(response.custo_medio).toLocaleString('pt-br', {minimumFractionDigits: 2}));
    $("input[name=class_fiscal_id]").val(response.class_fiscal_id);
    $("input[name=class_fiscal]").val(response.class_fiscal.codigo + " - " + response.class_fiscal.ncm + " - " + response.class_fiscal.descricao);
  
    if(response.caracteristicas) {
      var dt_engenharia_add = $(".dt-engenharia-add").DataTable();
      
      response.caracteristicas.forEach(function(item) {
        var obj = [];
        obj.push(item.codigo);
        obj.push(item.descricao);
        obj.push(item.unidade);
        obj.push('<input type="text" name="valor_padrao-'+item.codigo+'" class="form-control decimal" value="'+item.caracteristicas_grade.valor+'">');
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
    }

    var loadCaracs = false;
    $( "#tab-produtos-tab" ).click(function() {
      if(!loadCaracs) {

        $(".overlay").removeClass('d-none');

        var carac_grade_ids = [];
        $.each($('input[name="carac_grade"]'), function (index, value) {
          carac_grade_ids.push($(value).val());
        });

        api_get('/carac_grade/', {id: carac_grade_ids.join(",")}).then(response_carac => {
          
          $.each(response_carac.data, function (index, value) {
            var cod = value.codigo;
            var desc = value.descricao;
            $("#tab-produtos #pills-tab").append('<li class="nav-item">'+
              '<a class="nav-link" id="pills-'+cod+'-tab" data-toggle="pill" href="#pills-'+cod+'" role="tab" aria-controls="pills-'+cod+'" aria-selected="false">'+desc+'</a>'+
            '</li>');

            var htmlContent = '<div class="tab-pane fade" id="pills-'+cod+'" role="tabpanel" aria-labelledby="pills-'+cod+'-tab">';
      
            $.each(value.itens_caracs, function (index, value) {
              var disabled_item_grade = "";
              var checked_item_grade = "";
              if(response.itens_grade) {

                response.itens_grade.forEach(function(item) {
                  if(item.carac == cod && item.valor == value.valor) {
                    disabled_item_grade = "disabled";
                    checked_item_grade = "checked";
                  }
                });
                
              }
              htmlContent += '<div class="form-check"><input type="checkbox" class="form-check-input" id="prod_carac_item-'+value.codigo+'" data-parent="'+cod+'" data-item="'+value.codigo+'" data-item-desc="'+value.valor+'" name="prod_carac_item" value="'+value.codigo+'" '+disabled_item_grade+' '+checked_item_grade+'><label class="form-check-label" for="prod_carac_item-'+value.codigo+'">'+value.valor+'</label></div>';
            });
            htmlContent += '</div>';
            $("#tab-produtos #pills-tabContent").append(htmlContent);

            $(".dt-produto-add thead tr").append('<th data-id="'+value.codigo+'">'+value.descricao+'</th>');
          });
          
          $(".dt-produto-add thead tr").append('<th></th>');

          var dt_produto_add = $(".dt-produto-add").DataTable();
          if(response.itens_grade) {

            var produtos_existentes = [];
            var objs = [];
            var obj = [];
            var count_itens_grade = 1;

            response.itens_grade.forEach(function(item) {
              if(!produtos_existentes.includes(item.produto)) {
                produtos_existentes.push(item.produto);
                
                if(obj.length > 0) {

                  obj.push('');
                  objs.push(obj)
                  obj = [];
                }

                obj.push(item.cad_prod.codigo);
                obj.push('<input type="text" id="cod_barras-'+produtos_existentes.length+'" name="cod_barras-'+produtos_existentes.length+'" class="form-control" value="'+item.cad_prod.num_fabricante+'">');
                obj.push('<input type="text" id="peso_prod-'+produtos_existentes.length+'" name="peso_prod-'+produtos_existentes.length+'" class="form-control decimal" value="'+parseFloat(item.cad_prod.peso).toLocaleString('pt-br', {minimumFractionDigits: 2})+'">');
                obj.push(item.valor);
              
              } else {
                obj.push(item.valor);
              }

              if(response.itens_grade.length == count_itens_grade) {
                obj.push('');
                objs.push(obj)
              }
              count_itens_grade++;
            });
            dt_produto_add.rows.add(objs).draw();
          }

          $("#tab-produtos #pills-tabContent").append('<br><button type="button" class="btn btn-light btnGerarProdutos"><i class="fas fa-cogs"></i> Gerar produtos</button>');
          $(".overlay").addClass('d-none');
          loadCaracs = true;

          $('.decimal').inputmask({
            'alias':          'decimal',
            'groupSeparator': ',',
            'autoGroup':      true, 
            'digits':         2,
            'digitsOptional': false,
            'placeholder':    '0,00',
            'radixPoint': ','
          });
        });

      }
    });

  });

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

      if ( $.fn.DataTable.isDataTable( '.dt-produto-add' ) ) {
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
            codigo: value[0],
            cod_barras: $("#"+aux_cod_barras).val(),
            peso: $("#"+aux_peso).val(),
            itens_grade: itens_grade
          });
          
        });
      }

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
      console.log(entries)

      var body = JSON.stringify(entries);
      api_put('/grade/', $("#id").val(), body).then(response => {
        toastr["success"]("Produto #"+response.codigo+" criado.", "Sucesso");
        window.history.go(-2);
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

});
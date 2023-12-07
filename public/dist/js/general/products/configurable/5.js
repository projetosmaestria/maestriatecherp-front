import { api_get } from "../../../helpers/api/get.js";

$(function () {

  var loadCaracs = false;
  $( "#tab-produtos-tab" ).click(function() {
    if(!loadCaracs) {

      $(".overlay").removeClass('d-none');

      var carac_grade_ids = [];
      $.each($('input[name="carac_grade[]"]'), function (index, value) {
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
            htmlContent += '<div class="form-check"><input type="checkbox" class="form-check-input" id="prod_carac_item-'+value.codigo+'" data-parent="'+cod+'" data-item="'+value.codigo+'" data-item-desc="'+value.valor+'" name="prod_carac_item[]" value="'+value.codigo+'"><label class="form-check-label" for="prod_carac_item-'+value.codigo+'">'+value.valor+'</label></div>';
          });
          htmlContent += '</div>';
          $("#tab-produtos #pills-tabContent").append(htmlContent);

          $(".dt-produto-add thead tr").append('<th>'+value.descricao+'</th>');
        });
        $(".dt-produto-add thead tr").append('<th></th>');

        $("#tab-produtos #pills-tabContent").append('<br><button type="button" class="btn btn-light btnGerarProdutos"><i class="fas fa-cogs"></i> Gerar produtos</button>');
        $(".dt-produto-add").DataTable();
        $(".overlay").addClass('d-none');
        loadCaracs = true;
      });

    }
  });

  $( "#tab-produtos #pills-tabContent" ).on('click', '.btnGerarProdutos', function() {
    $(".overlay").removeClass('d-none');
    var carac_items = [];
    var count_carac_items = 0;
    var count_carac_items_array = [];


    var validacao_count_carac_items_array = [];
    var validacao_count_carac_items = 0;

    //validar se ha pelo menos uma carac de cada selecionada
    $.each($('input[type="checkbox"][name="prod_carac_item[]"]:checked'), function (index, value) {
      if(!validacao_count_carac_items_array.includes($(value).data('parent'))) {
        validacao_count_carac_items++;
        validacao_count_carac_items_array.push($(value).data('parent'));
      }
    });
    if(validacao_count_carac_items < ($("#tab-produtos #pills-tab .nav-link").length - 1)) {
      $(".overlay").addClass('d-none');
      alert('Selecione pelo menos um item de cada variação!');
      return false;
    }
    //fim da validacao

    $.each($('input[type="checkbox"][name="prod_carac_item[]"]:checked:not(:disabled)'), function (index, value) {
      $(this).attr('disabled',true);

      $('<input>').attr({
        type: 'hidden',
        id: 'carac-'+$(value).data('parent')+'-item-'+$(value).data('item'),
        name: 'carac-item[]',
        value: $(value).data('parent')+'-'+$(value).data('item')
      }).appendTo('#tab-produtos');

      if(!count_carac_items_array.includes($(value).data('parent'))) {
        count_carac_items++;
        count_carac_items_array.push($(value).data('parent'));
      }
      carac_items.push($(value).data('item-desc'));
    });

    if(count_carac_items > 0) {
      var dt_produto_add = $(".dt-produto-add").DataTable();
      $.each(combinations(carac_items, count_carac_items), function (index, value) {
        var obj = [];
        obj.push('0');
        obj.push('<input type="text" name="cod_barras[]" class="form-control" value="">');
        obj.push('<input type="text" name="peso[]" class="form-control decimal" value="">');
        $.each(value, function (i, v) {
          obj.push(v);
        });
        obj.push('<i class="fas fa-times"></i>');
        var row = dt_produto_add.row.add(obj).draw();
      });
    }
    $(".overlay").addClass('d-none');
  });

});
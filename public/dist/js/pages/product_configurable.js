document.addEventListener('DOMContentLoaded', function () {
    window.stepper = new Stepper(document.querySelector('.bs-stepper'))
});

var stepperFormEl = document.querySelector('#stepperForm');
window.stepperForm = new Stepper(stepperFormEl, {
      animation: true
});
var btnNextList = [].slice.call(document.querySelectorAll('.btn-next-form'));
var stepperPanList = [].slice.call(stepperFormEl.querySelectorAll('.bs-stepper-pane'));
var form = stepperFormEl.querySelector('.bs-stepper-content form');
var ErrorMsgs = "";

/*btnNextList.forEach(function (btn) {
      btn.addEventListener('click', function () {
            window.stepperForm.next();
      })
});*/

var sequencia_var = 0;
stepperFormEl.addEventListener('show.bs-stepper', function (event) {

      form.classList.remove('was-validated')
      var nextStep = event.detail.indexStep

      var currentStep = nextStep

      if (currentStep > 0) {
            currentStep--
      }

      var stepperPan = stepperPanList[currentStep];

      if (stepperPan.getAttribute('id') === 'cat-desc-part') {
            //event.preventDefault()

            $.ajax({
                  url: base_url + "/products/api_get_caracgrade",
                  type: 'post',
                  data: $("input[name='atributo[]']").serializeArray(),
                  beforeSend: function( xhr ) {
                        $(".overlay").removeClass('d-none');
                  }
            })
            .done(function( data ) {
                  obj = JSON.parse(data);

                  if(obj.erro == false) {
                        $("#atributos_campos").html('');
                        $("#tabelaVariacoes thead tr th.new").remove('');
                        $.each( obj.data, function( key, value ) {
                              $("#tabelaVariacoes thead tr").append('<th scope="col" class="new">' + value.descricao + '</th>');

                              var html = "";

                              html += '<div class="form-group">'+
                                  '<label for="' + value.descricao.toLowerCase() + '">' + value.descricao + ' <span class="text-danger font-weight-bold">*</span></label>'+
                                  '<select data-id="' + value.id + '" id="' + value.descricao.toLowerCase() + '" name="' + value.descricao.toLowerCase() + '" class="form-control" required>'+
                                    '<option value="">Selecione</option>';

                              $.each( value.itens, function( key_item, value_item ) {
                                    html += '<option value="' + value_item.item + '">' + value_item.valor + '</option>';
                              });

                              html += '</select>'+
                                  '<div class="invalid-feedback">Por favor preencha o campo!</div>'+
                                '</div>';

                              $("#atributos_campos").append(html);
                        });
                        $("#tabelaVariacoes thead tr").append('<th scope="col" class="new"></th>');

                        var res =
                          Array.from(document.querySelectorAll('input[name^="var["]'))
                              .reduce(function(obj, ele) {
                                  var val = ele.value,
                                    name = ele.name;

                              name.slice(name.indexOf('[') + 1, name.lastIndexOf(']')).split('][').reduce(function(o, k, i, arr) {
                                    if (arr.length - 1 == i)
                                        return o[k] = val;
                                    return o[k] = o[k] || {};
                              }, obj)
                              return obj;
                        }, {});

                        var $tr_html = "";
                        $.each( res, function( key, value ) {
                              var sequencia_carac = 0;
                              /*$('<input>').attr({
                                  type: 'hidden',
                                  id: 'variacoes-'+sequencia_var+'-numero_fabricante',
                                  name: 'variacoes['+sequencia_var+'][numero_fabricante]',
                                  value: '123'
                              }).appendTo('#variacoes-inputs');
                              $('<input>').attr({
                                  type: 'hidden',
                                        id: 'variacoes-'+sequencia_var+'-peso',
                                  name: 'variacoes['+sequencia_var+'][peso]',
                                  value: '10'
                              }).appendTo('#variacoes-inputs');*/
                              $tr_html += "<tr>";
                              $tr_html += "<td>PRODUTO CÓD. "+key+"</td>";
                              $tr_html += "<td>" + value.numero_fabricante+"</td>";
                            $.each(value, function (key, value) {
                                if (key != "numero_fabricante") {
                                    /*$('<input>').attr({
                                        type: 'hidden',
                                        id: 'variacoes-'+sequencia_var+'-carac-'+sequencia_carac+'-id',
                                        name: 'variacoes['+sequencia_var+'][variacoes]['+sequencia_carac+'][caracteristica_id]',
                                        value: value.caracteristica_id
                                    }).appendTo('#variacoes-inputs');

                                    $('<input>').attr({
                                        type: 'hidden',
                                        id: 'variacoes-'+sequencia_var+'-carac-'+sequencia_carac+'-value',
                                        name: 'variacoes['+sequencia_var+'][variacoes]['+sequencia_carac+'][valor_variacao]',
                                        value: value.valor_variacao
                                    }).appendTo('#variacoes-inputs');*/

                                    $tr_html += "<td>" + value.valor_variacao + "</td>";
                                    sequencia_carac++;
                                }
                              });
                              $tr_html += "<td></td>";
                              $tr_html += "</tr>"
                              sequencia_var++;
                        });
                        sequencia_var--;
                      $("#tabelaVariacoes tbody").html($tr_html);
                  }

                  $(".overlay").addClass('d-none');
                  $(".overlay").addClass('has-loaded');

                  return false;

            });
      }

      if (stepperPan.getAttribute('id') === 'variac-part') {
            //event.preventDefault()
      }

      if (stepperPan.getAttribute('id') === 'imagens-part') {
            //event.preventDefault()

      }

      if(stepperPan.getAttribute('id') === 'volumes-part') {

            ErrorMsgs = "";
            var inputRefForm = document.getElementById('referencia');
            var inputNomeForm = document.getElementById('nome');
            var inputDescForm = document.getElementById('descricao');
            var inputMarcaForm = document.getElementById('marca');
            var inputFornForm = document.getElementById('fornecedor');
            if(!inputRefForm.value.length)
                  ErrorMsgs += '<i class="fas fa-dot-circle fa-sm"></i> Preencha o campo referência.<br>'
            if(!inputNomeForm.value.length)
                  ErrorMsgs += '<i class="fas fa-dot-circle fa-sm"></i> Preencha o campo nome.<br>'
            if(inputDescForm.value.length < 200)
                  ErrorMsgs += '<i class="fas fa-dot-circle fa-sm"></i> Preencha o campo descrição com no mínimo 200 caracteres.<br>'
            if(!inputMarcaForm.value.length)
                  ErrorMsgs += '<i class="fas fa-dot-circle fa-sm"></i> Preencha o campo marca.<br>'
            if(!inputFornForm.value.length)
                  ErrorMsgs += '<i class="fas fa-dot-circle fa-sm"></i> Preencha o campo fornecedor.<br>'
            var inputGarantForm = document.getElementById('garantia');
            var inputManualForm = document.getElementById('manual_file');
            if(!inputGarantForm.value.length)
                  ErrorMsgs += '<i class="fas fa-dot-circle fa-sm"></i> Preencha o campo garantia.<br>'
            if(!inputManualForm.files.length)
                  ErrorMsgs += '<i class="fas fa-dot-circle fa-sm"></i> Selecione o manual do produto.<br>'

            $('#divErrorMsgs').hide();
            $('#divErrorMsgs').find('.alert-heading-txt').html("");
            $('#divSuccessMsgs').hide();
            $('.alert-heading-span').html($("#product_id").val());
            if(ErrorMsgs != "") {
                  $('#divErrorMsgs').find('.alert-heading-txt').html(ErrorMsgs);
                  $('#divErrorMsgs').show();
            } else {
                  $('#divSuccessMsgs').show();
            }
      }

});


//var sequencia_var = 0;
$( ".btnAddVariacao" ).click(function() {
      sequencia_var++;
      var formData = $("#variac-form").serializeArray();
      var rowCount = $("#tabelaVariacoes > tbody tr").length + 1;

      var html_variacoes = "";
      var variacoes_html_nome = "";
      var variacoes_html_tabela = "";
      html_variacoes += '<tr>';
      var sequencia_carac = 0;
      $.each( formData, function( key, value ) {
            if(value.name != "peso_var") {
                  if(value.name == "cod_barra") {
                        variacoes_html_tabela += '<td>'+value.value+'</td>';
                        $('<input>').attr({
                            type: 'hidden',
                            id: 'variacoes-'+sequencia_var+'-numero_fabricante',
                            name: 'variacoes['+sequencia_var+'][numero_fabricante]',
                            value: value.value
                        }).appendTo('#variacoes-inputs');
                  } else {
                        var opt_txt = $("#"+value.name+" option[value='"+value.value+"']").text();
                        if(variacoes_html_nome != "")
                              variacoes_html_nome += "/";
                        variacoes_html_nome += opt_txt;
                        variacoes_html_tabela += '<td>'+opt_txt+'</td>';
                        $('<input>').attr({
                            type: 'hidden',
                            id: 'variacoes-'+sequencia_var+'-carac-'+sequencia_carac+'-id',
                            name: 'variacoes['+sequencia_var+'][variacoes]['+sequencia_carac+'][caracteristica_id]',
                            value: $("#"+value.name).data("id")
                        }).appendTo('#variacoes-inputs');
                        $('<input>').attr({
                            type: 'hidden',
                            id: 'variacoes-'+sequencia_var+'-carac-'+sequencia_carac+'-value',
                            name: 'variacoes['+sequencia_var+'][variacoes]['+sequencia_carac+'][valor_variacao]',
                            value: opt_txt
                        }).appendTo('#variacoes-inputs');
                        sequencia_carac++;
                  }
            }else {
                  $('<input>').attr({
                      type: 'hidden',
                            id: 'variacoes-'+sequencia_var+'-peso',
                      name: 'variacoes['+sequencia_var+'][peso]',
                      value: value.value
                  }).appendTo('#variacoes-inputs');
            }
      });
      html_variacoes += '<td>'+$("input[name='nome']").val()+' - '+variacoes_html_nome+'</td>';
      html_variacoes += variacoes_html_tabela;
      html_variacoes += '<td><button type="button" class="btn btn-danger" onclick="delVariacao(this, '+sequencia_var+')"><i class="fas fa-times-circle"></i></button></td>';
      html_variacoes += '</tr>';
      $('#tabelaVariacoes > tbody').append(html_variacoes);

      $.each( formData, function( key, value ) {
            $("#"+value.name).val('');
      });
});

function delVariacao(btn, id) {
      $('input[name^="variacoes['+id+']"]').remove();
      $(btn).closest("tr").remove();
};

$( ".btnAddVolume" ).click(function() {
      var rowCount = $("#tabelaVolumes > tbody tr").length + 1;
      addVolume(
            rowCount, 
            'VOL.'+rowCount, 
            $("input[name='altura']").val(), 
            $("input[name='largura']").val(), 
            $("input[name='profundidade']").val(), 
            $("input[name='peso']").val(), 
            $("input[name='empilhamento_maximo']").val()
      );
      $("input[name='altura']").val('');
      $("input[name='largura']").val('');
      $("input[name='profundidade']").val('');
      $("input[name='peso']").val('');
      $("input[name='empilhamento_maximo']").val('');
});

function addVolume(sequencia, descricao, altura, largura, profundidade, peso, empilhamento_maximo) {
      $('#tabelaVolumes > tbody').append('<tr>'+
            '<td>'+descricao+'</td>'+
            '<td>'+altura+'</td>'+
            '<td>'+largura+'</td>'+
            '<td>'+profundidade+'</td>'+
            '<td>'+peso+'</td>'+
            '<td>'+empilhamento_maximo+'</td>'+
            '<td><button type="button" class="btn btn-danger" id="'+sequencia+'" onclick="delVolume(this)"><i class="fas fa-times-circle"></i></button></td>'+
      '</tr>');

      if($('#descricao-'+sequencia).length == false){
            $('<input>').attr({
                type: 'hidden',
                id: 'descricao-'+sequencia,
                name: 'descricao['+sequencia+']',
                value: descricao
            }).appendTo('#volumes-form');

            $('<input>').attr({
                type: 'hidden',
                id: 'altura-'+sequencia,
                name: 'altura['+sequencia+']',
                value: altura
            }).appendTo('#volumes-form');

            $('<input>').attr({
                type: 'hidden',
                id: 'largura-'+sequencia,
                name: 'largura['+sequencia+']',
                value: largura
            }).appendTo('#volumes-form');

            $('<input>').attr({
                type: 'hidden',
                id: 'profundidade-'+sequencia,
                name: 'profundidade['+sequencia+']',
                value: profundidade
            }).appendTo('#volumes-form');

            $('<input>').attr({
                type: 'hidden',
                id: 'peso-'+sequencia,
                name: 'peso['+sequencia+']',
                value: peso
            }).appendTo('#volumes-form');

            $('<input>').attr({
                type: 'hidden',
                id: 'empilhamento_maximo-'+sequencia,
                name: 'empilhamento_maximo['+sequencia+']',
                value: empilhamento_maximo
            }).appendTo('#volumes-form');
      }
}

function delVolume(btn) {
      var btnIdDelVolume = $(btn).attr('id');
      $(btn).closest("tr").remove();
      $("#descricao-"+btnIdDelVolume).remove();
      $("#altura-"+btnIdDelVolume).remove();
      $("#largura-"+btnIdDelVolume).remove();
      $("#profundidade-"+btnIdDelVolume).remove();
      $("#peso-"+btnIdDelVolume).remove();
      $("#empilhamento_maximo-"+btnIdDelVolume).remove();
};

function saveProduct(etapa) {
      var formData = [];
      var action = "create";

      var contentType = "application/x-www-form-urlencoded";
      var processData = true;

      if(etapa == 1) {
            if($("#product_id").val() == "") {
                  if($("#class_fiscal_id").val() == "" || $("#categoria_sax_id").val() == "" || $("#categoria_id").val() == "" || $("#nome").val() == "" || $("#marca").val() == "") {
                        $("#modal-msg-error").find('.modal-title').html("Atenção");
                        $("#modal-msg-error").find('.modal-body').html("<p>Preencha o campo <b>classificação fiscal</b>, <b>categoria</b>, <b>grupo</b>, <b>nome</b> e <b>marca</b> para continuar.</p>");
                        $("#modal-msg-error").modal('show');
                        return false;
                  }
            } else {
                  if($("#nome").val() == "" || $("#marca").val() == "") {
                        $("#modal-msg-error").find('.modal-title').html("Atenção");
                        $("#modal-msg-error").find('.modal-body').html("<p>Preencha o campo <b>nome</b> e <b>marca</b> para continuar.</p>");
                        $("#modal-msg-error").modal('show');
                        return false;
                  }
            }

            formData = $("#desc-form").serializeArray();

            if($("#product_id").val() != "") {
                  action = "edit";
                  formData.push({"name": "product_id", "value": $("#product_id").val()});
            }

            formData.push({"name": "action", "value": action});
            formData.push({"name": "type", "value": $("#type").val()});
      }

      if(etapa == 2) {
            formData.push({"name": "product_id", "value": $("#product_id").val()});
            formData.push({"name": "type", "value": $("#type").val()});
            var variacaoInputs = $("input[name^='variacoes[']").serializeArray();
            $(variacaoInputs).each(function(){
                  formData.push({"name": this.name, "value": this.value});
            })
      }

      if(etapa == 3) {

            $('<input>').attr({
                type: 'hidden',
                id: 'type',
                name: 'product_id',
                value: $("#product_id").val()
            }).appendTo('#imagens-form');
            $('<input>').attr({
                type: 'hidden',
                id: 'type',
                name: 'type',
                value: $("#type").val()
            }).appendTo('#imagens-form');
            $('<input>').attr({
                type: 'hidden',
                id: 'type',
                name: 'etapa',
                value: etapa
            }).appendTo('#imagens-form');

            var formData = new FormData();

            var form_data = $("#imagens-form").serializeArray();
            $.each(form_data, function (key, input) {
                formData.append(input.name, input.value);
            });

            var file_data = $('input[name^="imagens_"]');
            for (var i = 0; i < file_data.length; i++) {
                  for (var k = 0; k < file_data[i].files.length; k++) {
                        formData.append(file_data[i].name, file_data[i].files[k]);
                  }
            }

            contentType = false;
            processData = false;
      }

      if(etapa == 4) {
            $('<input>').attr({
                type: 'hidden',
                id: 'type',
                name: 'product_id',
                value: $("#product_id").val()
            }).appendTo('#volumes-form');
            $('<input>').attr({
                type: 'hidden',
                id: 'type',
                name: 'type',
                value: $("#type").val()
            }).appendTo('#volumes-form');
            $('<input>').attr({
                type: 'hidden',
                id: 'type',
                name: 'etapa',
                value: etapa
            }).appendTo('#volumes-form');

            var formData = new FormData();

            var form_data = $("#volumes-form").serializeArray();
            $.each(form_data, function (key, input) {
                formData.append(input.name, input.value);
            });

            var file_data = $('input[name="manual_file"]')[0].files;
            for (var i = 0; i < file_data.length; i++) {
                formData.append("manual", file_data[i]);
            }

            contentType = false;
            processData = false;
      }

      if(etapa == 5) {
            formData.push({"name": "product_id", "value": $("#product_id").val()});
            formData.push({"name": "type", "value": $("#type").val()});
            if($('#divErrorMsgs').is(":visible")) {
                  formData.push({"name": "ativo", "value": false});
                  formData.push({"name": "situacao_dropship", "value": "RASCUNHO"});
            } else {
                  formData.push({"name": "ativo", "value": true});
                  formData.push({"name": "situacao_dropship", "value": "EM_APROVACAO"});
            }
      }

      if(etapa != 3 && etapa != 4)
            formData.push({"name": "etapa", "value": etapa});

      $.ajax({
            url: base_url + "/products/api_post",
            type: 'post',
            contentType: contentType,
            processData: processData,
            data: formData,
            beforeSend: function( xhr ) {
                  $(".overlay").removeClass('d-none');
            }
      })
      .done(function( data ) {
            obj = JSON.parse(data);

            if(obj.erro == false) {
                  if(etapa == 1) {
                        $("#product_id").val(obj.data.id);
                        $("#action").val('edit');
                  }
                  if(etapa == 2) {
                        var html = $(".imagens-html").html();
                        $.each( obj.data.variacoes, function( key, value ) {
                              $('<input>').attr({
                                  type: 'hidden',
                                  name: 'prodvar[]',
                                  value: value.produto_id
                              }).appendTo('#volumes-form');

                              html += '<div class="form-group">'+
                                    '<strong>Produto ID:</strong> '+value.produto_id+
                                    '<p class="text-muted">';
                              $.each( value.variacoes, function( key1, value1 ) {
                                    html += '<strong>Atributo '+value1.caracteristica_id+':</strong> '+value1.valor_variacao+'<br>';
                              });
                              html += '<div class="custom-file">'+
                                    '<input type="file" class="custom-file-input" id="imagens-'+value.produto_id+'" name="imagens_'+value.produto_id+'[]" accept="image/png, image/jpeg" multiple>'+
                                    '<label class="custom-file-label" for="customFile">Escolha as imagens</label>'+
                                    '</div>'+
                              '</div>';
                        });
                        $(".imagens-html").html(html);
                        bsCustomFileInput.init();
                  }
                  if(etapa == 5) {
                        window.location.href = base_url + "/products";
                        return false;
                  }

                  $(".overlay").addClass('d-none');
                  stepper.next();
            } else {
                  $(".overlay").addClass('d-none');
                  $("#modal-msg-error").find('.modal-title').html("Houve um erro no cadastro");
                  $("#modal-msg-error").find('.modal-body').html("<p>"+obj.msg+"</p>");
                  $("#modal-msg-error").modal('show');
                  return false;
            }
      });

}

$(document).ready(function() {
      bsCustomFileInput.init();
});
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

var $count_imgs = 0;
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

            $count_imgs = 0;

            form.classList.add('was-validated');
            var $el_imgs = $("#imagens");

            var initialPreviewArray = [];
            var initialPreviewConfigArray = [];
            if($("#action").val() == "edit") {
                  $.ajax({
                        url: base_url + "/products/api_get_foto",
                        type: 'post',
                        data: { type: "simple", product_id: $("#product_id").val() },
                        beforeSend: function( xhr ) {
                              $(".overlay").removeClass('d-none');
                        }
                  })
                  .done(function( data ) {
                        obj = JSON.parse(data);
                        if(obj.erro == false) {
                              $.each( obj.data, function( key, value ) {
                                    initialPreviewArray.push(value.caminho_foto);
                                    initialPreviewConfigArray.push({
                                          'key': value.descricao,
                                          'caption': value.file_name,
                                          'size': value.file_size,
                                          'zoomData': value.caminho_foto,
                                          'extra': {type: 'simple', id: value.file_name, product_id: $("#product_id").val()},
                                    });
                                    $count_imgs++;
                              });
                        }
                        initFileInput(initialPreviewArray, initialPreviewConfigArray);
                        $(".overlay").addClass('d-none');
                        return false;
                  });
            } else {
                  initFileInput(initialPreviewArray, initialPreviewConfigArray);
            }
      }

      function initFileInput(initialPreviewArray, initialPreviewConfigArray) {
            $el_imgs.fileinput('destroy').fileinput({
                  uploadUrl: base_url + "/products/upload_img",
                  deleteUrl: base_url + "/products/delete_img",
                  maxFileSize: 2000,
                  maxImageHeight: 1240,
                  maxImageWidth: 1240,
                  resizeImage: true,
                  minFileCount: 4,
                  maxFileCount: 10,
                  showUpload: false,
                  uploadAsync: true,
                  browseOnZoneClick: true,
                  language: "pt-BR",
                  overwriteInitial: false,
                  preferIconicPreview: false,
                  initialPreviewAsData: true,
                  initialPreview: initialPreviewArray,
                  initialPreviewConfig: initialPreviewConfigArray,
                  showDelete: false,
                  uploadExtraData: { type: "simple", product_id: $("#product_id").val() },
                  previewFileExtSettings: { // configure the logic for determining icon file extensions
                        'doc': function(ext) {
                            return ext.match(/(doc|docx)$/i);
                        },
                        'xls': function(ext) {
                            return ext.match(/(xls|xlsx)$/i);
                        },
                        'ppt': function(ext) {
                            return ext.match(/(ppt|pptx)$/i);
                        },
                        'zip': function(ext) {
                            return ext.match(/(zip|rar|tar|gzip|gz|7z)$/i);
                        },
                        'htm': function(ext) {
                            return ext.match(/(htm|html)$/i);
                        },
                        'txt': function(ext) {
                            return ext.match(/(txt|ini|csv|java|php|js|css)$/i);
                        },
                        'mov': function(ext) {
                            return ext.match(/(avi|mpg|mkv|mov|mp4|3gp|webm|wmv)$/i);
                        },
                        'mp3': function(ext) {
                            return ext.match(/(mp3|wav)$/i);
                        }
                  }
            }).on('fileuploaded', function(event, previewId, index, fileId) {
                  console.log('File Uploaded', 'ID: ' + fileId + ', Thumb ID: ' + previewId);
                  $count_imgs++;
            }).on('fileuploaderror', function(event, previewId, index, fileId) {
                  console.log('File Upload Error', 'ID: ' + fileId + ', Thumb ID: ' + previewId);
            }).on('filebatchuploadcomplete', function(event, preview, config, tags, extraData) {
                  console.log('File Batch Uploaded', preview, config, tags, extraData);
            }).on("filebatchselected", function(event, files) {
                $el_imgs.fileinput("upload");
            }).on('filesorted', function(event, params) {
                console.log('File sorted ', params.previewId, params.oldIndex, params.newIndex, params.stack);
            }).on('filedeleted', function(event, params) {
                $count_imgs--;
            });
      }

      if (stepperPan.getAttribute('id') === 'imagens-part') {
            //event.preventDefault()
            $count_imgs = $("#imagens").fileinput('getFilesCount', true);
      }

      var inputCorForm = document.getElementById('cor');
      var inputBrilhoForm = document.getElementById('escala_brilho');
      var inputAmbienteForm = document.getElementById('ambiente');
      var inputEstiloForm = document.getElementById('estilo');
      if (stepperPan.getAttribute('id') === 'carac-part') {
            //event.preventDefault()

            /*form.classList.add('was-validated');
            if(!inputCorForm.value.length)
                  ErrorMsgs += '<i class="fas fa-dot-circle fa-sm"></i> Preencha o campo cor.<br>'
            if(!inputBrilhoForm.value.length)
                  ErrorMsgs += '<i class="fas fa-dot-circle fa-sm"></i> Preencha o campo escala de brilho.<br>'
            if(!inputAmbienteForm.value.length)
                  ErrorMsgs += '<i class="fas fa-dot-circle fa-sm"></i> Preencha o campo ambiente.<br>'
            if(!inputEstiloForm.value.length)
                  ErrorMsgs += '<i class="fas fa-dot-circle fa-sm"></i> Preencha o campo estilo.<br>'*/

            if($("#action").val() == "edit") {
                  $.ajax({
                        url: base_url + "/products/api_get_volumes",
                        type: 'post',
                        data: { product_id: $("#product_id").val() },
                        beforeSend: function( xhr ) {
                              $(".overlay").removeClass('d-none');
                        }
                  })
                  .done(function( data ) {
                        obj = JSON.parse(data);
                        if(obj.erro == false) {
                              $('#tabelaVolumes > tbody').html('');
                              $.each( obj.data.volumes, function( key, value ) {
                                    addVolume(
                                          value.sequencia,
                                          value.descricao,
                                          value.altura.toString().replace(".", ","),
                                          value.largura.toString().replace(".", ","),
                                          value.profundidade.toString().replace(".", ","),
                                          value.peso.toString().replace(".", ","),
                                          value.empilhamento_maximo.toString().replace(".", ","),

                                    );
                              });
                        }
                        $(".overlay").addClass('d-none');
                        return false;
                  });
            }
      }

      if(stepperPan.getAttribute('id') === 'volumes-part') {

            ErrorMsgs = "";
            var inputRefForm = document.getElementById('referencia');
            var inputCodEANForm = document.getElementById('codigo_ean');
            var inputNomeForm = document.getElementById('nome');
            var inputDescForm = document.getElementById('descricao');
            var inputMarcaForm = document.getElementById('marca');
            var inputFornForm = document.getElementById('fornecedor');
            if(!inputRefForm.value.length)
                  ErrorMsgs += '<i class="fas fa-dot-circle fa-sm"></i> Preencha o campo referência.<br>'
            if(!inputCodEANForm.value.length)
                  ErrorMsgs += '<i class="fas fa-dot-circle fa-sm"></i> Preencha o campo código EAN.<br>'
            if(!inputNomeForm.value.length)
                  ErrorMsgs += '<i class="fas fa-dot-circle fa-sm"></i> Preencha o campo nome.<br>'
            if(inputDescForm.value.length < 200)
                  ErrorMsgs += '<i class="fas fa-dot-circle fa-sm"></i> Preencha o campo descrição com no mínimo 200 caracteres.<br>'
            if(!inputMarcaForm.value.length)
                  ErrorMsgs += '<i class="fas fa-dot-circle fa-sm"></i> Preencha o campo marca.<br>'
            if(!inputFornForm.value.length)
                  ErrorMsgs += '<i class="fas fa-dot-circle fa-sm"></i> Preencha o campo fornecedor.<br>'
            if($count_imgs < 4)
                  ErrorMsgs += '<i class="fas fa-dot-circle fa-sm"></i> Selecione no mínimo 4 fotos.<br>'


            var inputGarantForm = document.getElementById('garantia');
            var inputManualForm = document.getElementById('manual_file');
            if(!inputGarantForm.value.length)
                  ErrorMsgs += '<i class="fas fa-dot-circle fa-sm"></i> Preencha o campo garantia.<br>'
            if(!inputManualForm.files.length)
                  ErrorMsgs += '<i class="fas fa-dot-circle fa-sm"></i> Selecione o manual do produto.<br>'

            var inputEmbAlturaForm = document.getElementById('emb_altura');
            var inputEmbLarguraForm = document.getElementById('emb_largura');
            var inputEmbProfundidadeForm = document.getElementById('emb_profundidade');
            var inputEmbPesoForm = document.getElementById('emb_peso');
            var inputEmbCubagemForm = document.getElementById('emb_cubagem');
            if(!inputEmbAlturaForm.value.length)
                  ErrorMsgs += '<i class="fas fa-dot-circle fa-sm"></i> Preencha o campo altura do volume total.<br>'
            if(!inputEmbLarguraForm.value.length)
                  ErrorMsgs += '<i class="fas fa-dot-circle fa-sm"></i> Preencha o campo largura do volume total.<br>'
            if(!inputEmbProfundidadeForm.value.length)
                  ErrorMsgs += '<i class="fas fa-dot-circle fa-sm"></i> Preencha o campo profundidade do volume total.<br>'
            if(!inputEmbPesoForm.value.length)
                  ErrorMsgs += '<i class="fas fa-dot-circle fa-sm"></i> Preencha o campo peso do volume total.<br>'
            if(!inputEmbCubagemForm.value.length)
                  ErrorMsgs += '<i class="fas fa-dot-circle fa-sm"></i> Preencha o campo cubagem do volume total.<br>'

            $('#divErrorMsgs').hide();
            $('#divErrorMsgs').find('.alert-heading-txt').html("");
            $('#divSuccessMsgs').hide();
            $('.alert-heading-span').html($("#product_id").val());
            if(ErrorMsgs != "") {
                  $('#divErrorMsgs').find('.alert-heading-txt').html(ErrorMsgs);
                  $('#divErrorMsgs').show();
                  console.log(ErrorMsgs)
            } else {
                  $('#divSuccessMsgs').show();
            }
      }

});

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
                  if($("#class_fiscal_id").val() == "" || $("#categoria_sax_id").val() == "" || $("#categoria_id").val() == "" || $("#nome").val() == "" || $("#marca").val() == "" || $("#fornecedor").val() == "") {
                        $("#modal-msg-error").find('.modal-title').html("Atenção");
                        $("#modal-msg-error").find('.modal-body').html("<p>Preencha o campo <b>classificação fiscal</b>, <b>categoria</b>, <b>grupo</b>, <b>nome</b>, <b>marca</b> e <b>fornecedor</b> para continuar.</p>");
                        $("#modal-msg-error").modal('show');
                        return false;
                  }
            } else {
                  if($("#nome").val() == "" || $("#marca").val() == "" || $("#fornecedor").val() == "") {
                        $("#modal-msg-error").find('.modal-title').html("Atenção");
                        $("#modal-msg-error").find('.modal-body').html("<p>Preencha o campo <b>nome</b>, <b>marca</b> e <b>fornecedor</b> para continuar.</p>");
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

            $('<input>').attr({
                type: 'hidden',
                id: 'action',
                name: 'action',
                value: action
            }).appendTo('#desc-form');

            $('<input>').attr({
                type: 'hidden',
                id: 'type',
                name: 'type',
                value: "simple"
            }).appendTo('#desc-form');
      }

      if(etapa == 2) {
            formData.push({"name": "product_id", "value": $("#product_id").val()});
            formData.push({"name": "type", "value": $("#type").val()});
      }

      if(etapa == 3) {
            $('<input>').attr({
                type: 'hidden',
                id: 'type',
                name: 'product_id',
                value: $("#product_id").val()
            }).appendTo('#carac-form');
            $('<input>').attr({
                type: 'hidden',
                id: 'type',
                name: 'type',
                value: $("#type").val()
            }).appendTo('#carac-form');
            $('<input>').attr({
                type: 'hidden',
                id: 'type',
                name: 'etapa',
                value: etapa
            }).appendTo('#carac-form');

            var formData = new FormData();

            var form_data = $("#carac-form").serializeArray();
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

      if(etapa == 4) {
            formData = $("#volumes-form").serializeArray();
            formData.push({"name": "product_id", "value": $("#product_id").val()});
            formData.push({"name": "type", "value": $("#type").val()});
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

      if(etapa != 3)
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
                  $("#product_id").val(obj.data.id);

                  if(etapa == 1) {
                        $("#action").val('edit');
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

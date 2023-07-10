$(document).ready(function() {
      
      $("[rel=tooltip]").tooltip({ placement: 'right'});

      $('.select2').select2({
            language: {
                  noResults: function () {
                       return "Sem resultado(s)";
                  }
            },
            width: '100%'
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

      $('.integer').inputmask({
            'alias':          'integer',
      });  

});

$('#modalTypePlanilha').on('shown.bs.modal', function (e) {
      getCategoria();
})

function getCategoria() {
      $.ajax({
            url: base_url + "/products/api_get_categorias",
            type: 'post',
            data: { },
            beforeSend: function( xhr ) {
            }
      })
      .done(function( data ) {
            var obj = JSON.parse(data);
            if(obj.recordsTotal > 0) {
                  $.each(obj.data, function(idx, data){
                        $('#categoria').append($('<option>', { 
                              value: data[0],
                              text : data[1] 
                        }));
                  });
            }
            $("#categoria").prop('disabled', false);
            $(".overlay").addClass('d-none');
            return false;
      });
}

$( "#categoria" ).change(function() {
      getGrupo();
});

function getGrupo() {
      $.ajax({
            url: base_url + "/products/api_get_grupos",
            type: 'post',
            data: { },
            beforeSend: function( xhr ) {
                  $(".overlay").removeClass('d-none');
            }
      })
      .done(function( data ) {
            var obj = JSON.parse(data);
            if(obj.recordsTotal > 0) {
                  $.each(obj.data, function(idx, data){
                        $('#grupo').append($('<option>', { 
                              value: data[0],
                              text : data[1] 
                        }));
                  });
            }
            $("#grupo").prop('disabled', false);
            $(".overlay").addClass('d-none');
            return false;
      });
}

$( "#grupo" ).change(function() {
      getSubgrupo(this.value);
});

function getSubgrupo(val) {
      $.ajax({
            url: base_url + "/products/api_get_subgrupos",
            type: 'post',
            data: { grupo_id: val },
            beforeSend: function( xhr ) {
                  $(".overlay").removeClass('d-none');
            }
      })
      .done(function( data ) {
            var obj = JSON.parse(data);
            if(obj.recordsTotal > 0) {
                  $.each(obj.data, function(idx, data){
                        $('#subgrupo').append($('<option>', { 
                              value: data[0],
                              text : data[1] 
                        }));
                  });
            }
            $("#subgrupo").prop('disabled', false);
            $(".overlay").addClass('d-none');
            return false;
      });
}

$('#form-mass_product').on('submit', function(e){
      e.preventDefault();

      if($("#categoria option:selected").val() != "") {
            $('<input>').attr({
                type: 'hidden',
                name: 'categoria_txt',
                value: $("#categoria option:selected").text()
            }).appendTo(this);
      }

      if($("#grupo option:selected").val() != "") {
            $('<input>').attr({
                type: 'hidden',
                name: 'grupo_txt',
                value: $("#grupo option:selected").text()
            }).appendTo(this);
      }

      if($("#subgrupo option:selected").val() != "") {
            $('<input>').attr({
                type: 'hidden',
                name: 'subgrupo_txt',
                value: $("#subgrupo option:selected").text()
            }).appendTo(this);
      }

      $( "#modalTypePlanilha" ).find('.close').trigger( "click" );
      this.submit();
});

$("input:file").change(function (){
      var fileName = $(this).val();
      $( "#form-upload_planilha" ).submit();
});
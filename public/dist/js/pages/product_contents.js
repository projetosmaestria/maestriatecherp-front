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

/*$("#categoria").change(function(){
      $.ajax({
            url: base_url + "/products/api_get_subgrupos",
            type: 'post',
            data: { grupo_id: $(this).val() },
            beforeSend: function( xhr ) {
                  $(".overlay").removeClass('d-none');
                  $("#subcategoria").prop('disabled', true);
                  $('#subcategoria').empty();
                  var newOption = new Option('Selecione uma subcategoria', '', false, false);
                  $('#subcategoria').append(newOption);
            }
      })
      .done(function( data ) {
            obj = JSON.parse(data);
            if(obj.erro == false) {
                  $.each( obj.data.subgrupos, function( key, value ) {
                        var newOption = new Option(value.DESCRICAO, value.ID, false, false);
                        $('#subcategoria').append(newOption).trigger('change');
                  });
            }
            $("#subcategoria").prop('disabled', false);
            $(".overlay").addClass('d-none');
            return false;
      });
}); 

$( "#class_fiscal" ).blur(function() {
      if($(this).val() != "") {
            $.ajax({
                  url: base_url + "/products/api_get_classfiscal",
                  type: 'post',
                  data: { type: "details", ncm: $(this).val() },
                  beforeSend: function( xhr ) {
                        $(".overlay").removeClass('d-none');
                  }
            })
            .done(function( data ) {
                  obj = JSON.parse(data);
                  if(obj.total_count == 0) {
                        $(this).val('');
                  } else {
                        $("input[name='class_fiscal']").val(obj.ncm[0].ID);
                        $(".class_fiscal_desc").html("<small>"+obj.ncm[0].NCM + " - " + obj.ncm[0].DESCRICAO+"</small>");
                        $( "#modal-class_fiscal" ).modal( "hide" );
                  }
                  $(".overlay").addClass('d-none');
                  return false;
            });
      }
});*/

$( "#class_fiscal" ).focus(function() {
      getClassFiscal();
});

function getClassFiscal() {
      $( "#modal-class_fiscal" ).modal( "show" );

      if ( ! $.fn.DataTable.isDataTable( '#datatable-class_fiscal' ) ) {
            var dt_class_fiscal = $("#datatable-class_fiscal").DataTable({
                  "responsive": true, 
                  "select": true,
                  "columnDefs": [
                        { "responsivePriority": 1, "targets": 0 },
                        { "responsivePriority": 2, "targets": 1 },
                        { "responsivePriority": 3, "targets": 2 }
                  ],
                  "lengthChange": true, 
                  "pageLength" : 10,
                  "lengthMenu": [ 10, 25, 50, 75, 100 ],
                  "autoWidth": false,
                  "ordering": true,
                  "language": {
                        "url": "//cdn.datatables.net/plug-ins/1.11.5/i18n/pt-BR.json"
                  },
                  "searching": true,
                  "aaSorting": [ [0,'asc'] ],
                  "processing": true,
                  "serverSide": true,
                  "ajax": {
                        "url": base_url + "/products/api_get_classfiscal", 
                        "dataType": "json", 
                        "type":"post", 
                        /*"data":{type: "list"}*/
                  },
            });
      }

      $('#datatable-class_fiscal tbody').on('click', 'tr', function () {
            $("input[name='class_fiscal_id']").val(dt_class_fiscal.row( this ).data()[0]);
            $("input[name='class_fiscal']").val(dt_class_fiscal.row( this ).data()[1] + " - " + dt_class_fiscal.row( this ).data()[2]);
            //$(".class_fiscal_desc").html("<small>"+dt_class_fiscal.row( this ).data()[1] + " - " + dt_class_fiscal.row( this ).data()[2]+"</small>");
            $( "#modal-class_fiscal" ).modal( "hide" );
      });
}

$( "#categoria_sax" ).focus(function() {
      getCategoria();
});

function getCategoria() {
      $( "#modal-categoria" ).modal( "show" );

      if ( ! $.fn.DataTable.isDataTable( '#datatable-categoria' ) ) {
            var dt_categoria = $("#datatable-categoria").DataTable({
                  "responsive": true, 
                  "select": true,
                  "columnDefs": [
                        { "responsivePriority": 1, "targets": 0 },
                        { "responsivePriority": 2, "targets": 1 }
                  ],
                  "lengthChange": true, 
                  "pageLength" : 10,
                  "lengthMenu": [ 10, 25, 50, 75, 100 ],
                  "autoWidth": false,
                  "ordering": false,
                  "language": {
                        "url": "//cdn.datatables.net/plug-ins/1.11.5/i18n/pt-BR.json"
                  },
                  "searching": true,
                  "aaSorting": [ [0,'asc'] ],
                  "processing": true,
                  "ajax": {
                        "url": base_url + "/products/api_get_categorias", 
                        "dataType": "json", 
                        "type":"post"
                  },
            });
      }

      $('#datatable-categoria tbody').on('click', 'tr', function () {
            $("input[name='categoria_sax_id']").val(dt_categoria.row( this ).data()[0]);
            $("input[name='categoria_sax']").val(dt_categoria.row( this ).data()[0] + " - " + dt_categoria.row( this ).data()[1]);
            $( "#modal-categoria" ).modal( "hide" );
      });
}

$( "#categoria" ).focus(function() {
      getGrupo();
});

function getGrupo() {
      $( "#modal-grupo" ).modal( "show" );

      if ( ! $.fn.DataTable.isDataTable( '#datatable-grupo' ) ) {
            var dt_grupo = $("#datatable-grupo").DataTable({
                  "responsive": true, 
                  "select": true,
                  "columnDefs": [
                        { "responsivePriority": 1, "targets": 0 },
                        { "responsivePriority": 2, "targets": 1 }
                  ],
                  "lengthChange": true, 
                  "pageLength" : 10,
                  "lengthMenu": [ 10, 25, 50, 75, 100 ],
                  "autoWidth": false,
                  "ordering": false,
                  "language": {
                        "url": "//cdn.datatables.net/plug-ins/1.11.5/i18n/pt-BR.json"
                  },
                  "searching": true,
                  "aaSorting": [ [0,'asc'] ],
                  "processing": true,
                  "ajax": {
                        "url": base_url + "/products/api_get_grupos", 
                        "dataType": "json", 
                        "type":"post"
                  },
            });
      } else {
            var dt_grupo = $("#datatable-grupo").DataTable();
      }

      $('#datatable-grupo tbody').on('click', 'tr', function () {
            $("input[name='categoria_id']").val(dt_grupo.row( this ).data()[0]);
            $("input[name='categoria']").val(dt_grupo.row( this ).data()[0] + " - " + dt_grupo.row( this ).data()[1]);
            $( "#modal-grupo" ).modal( "hide" );
            $("input[name='subcategoria_id']").val('');
            $("input[name='subcategoria']").val('');
            $("input[name='subcategoria']").prop('disabled', false);
      });
}

$( "#subcategoria" ).focus(function() {
      getSubgrupo();
});

function getSubgrupo() {
      $( "#modal-subgrupo" ).modal( "show" );

      if ( $.fn.DataTable.isDataTable( '#datatable-subgrupo' ) ) {
            $("#datatable-subgrupo").DataTable().clear().destroy();
      }

      var dt_subgrupo = $("#datatable-subgrupo").DataTable({
            "responsive": true, 
            "select": true,
            "columnDefs": [
                  { "responsivePriority": 1, "targets": 0 },
                  { "responsivePriority": 2, "targets": 1 }
            ],
            "lengthChange": true, 
            "pageLength" : 10,
            "lengthMenu": [ 10, 25, 50, 75, 100 ],
            "autoWidth": false,
            "ordering": false,
            "language": {
                  "url": "//cdn.datatables.net/plug-ins/1.11.5/i18n/pt-BR.json"
            },
            "searching": true,
            "aaSorting": [ [0,'asc'] ],
            "processing": true,
            "ajax": {
                  "url": base_url + "/products/api_get_subgrupos", 
                  "dataType": "json", 
                  "type": "post",
                  "data": {grupo_id: $("input[name='categoria_id']").val()}
            },
      });

      $('#datatable-subgrupo tbody').on('click', 'tr', function () {
            $("input[name='subcategoria_id']").val($("#datatable-subgrupo").DataTable().row( this ).data()[0]);
            $("input[name='subcategoria']").val($("#datatable-subgrupo").DataTable().row( this ).data()[0] + " - " + $("#datatable-subgrupo").DataTable().row( this ).data()[1]);
            $( "#modal-subgrupo" ).modal( "hide" );
      });
}
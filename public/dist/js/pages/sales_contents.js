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

$( "#cliente" ).focus(function() {
      getCliente();
});

function getCliente() {
      $( "#modal-cliente" ).modal( "show" );

      if ( ! $.fn.DataTable.isDataTable( '#datatable-cliente' ) ) {
            var dt_cliente = $("#datatable-cliente").DataTable({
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
                        "url": base_url + "/sales/api_get_cliente", 
                        "dataType": "json", 
                        "type":"post", 
                        /*"data":{type: "list"}*/
                  },
            });
      }

      $('#datatable-cliente tbody').on('click', 'tr', function () {
            $("input[name='cliente_id']").val(dt_cliente.row( this ).data()[0]);
            $("input[name='cliente']").val(dt_cliente.row( this ).data()[0] + " - " + dt_cliente.row( this ).data()[1] + " - " + dt_cliente.row( this ).data()[2]);
            //$(".class_fiscal_desc").html("<small>"+dt_class_fiscal.row( this ).data()[1] + " - " + dt_class_fiscal.row( this ).data()[2]+"</small>");
            $( "#modal-cliente" ).modal( "hide" );
      });
}

function getEditCliente() {
      $( "#modal-editcliente" ).modal( "show" );

      if ( ! $.fn.DataTable.isDataTable( '#datatable-editcliente' ) ) {
            var dt_cliente = $("#datatable-editcliente").DataTable({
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
                        "url": base_url + "/sales/api_get_cliente", 
                        "dataType": "json", 
                        "type":"post", 
                        /*"data":{type: "list"}*/
                  },
            });
      }

      $('#datatable-editcliente tbody').on('click', 'tr', function () {
            $("input[name='editcliente']").val(dt_editcliente.row( this ).data()[0]);
            $("input[name='editcliente']").val(dt_editcliente.row( this ).data()[1] + " - " + dt_editcliente.row( this ).data()[2]);
            //$(".class_fiscal_desc").html("<small>"+dt_class_fiscal.row( this ).data()[1] + " - " + dt_class_fiscal.row( this ).data()[2]+"</small>");
            $( "#modal-editcliente" ).modal( "hide" );
      });
}

$( "#categoria_sax" ).focus(function() {
      getCategoria();
});

function getSetEstoque() {
      $( "#modal-setEstoque" ).modal( "show" );

      if ( ! $.fn.DataTable.isDataTable( '#datatable-setEstoque' ) ) {
            var dt_setEstoque = $("#datatable-setEstoque").DataTable({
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
            });
      }

      $('#datatable-setEstoque tbody').on('click', 'tr', function () {
            $("input[name='setEstque']").val(dt_setEstoque.row( this ).data()[0]);
            $("input[name='setEstoque']").val(dt_setEstoque.row( this ).data()[0] + " - " + dt_setEstoque.row( this ).data()[1]);
            $( "#modal-setEstoque" ).modal( "hide" );
      });
}

$( "#categoria" ).focus(function() {
      getGrupo();
});

function getVendedor() {
      $( "#modal-vendedor" ).modal( "show" );

      if ( ! $.fn.DataTable.isDataTable( '#datatable-vendedor' ) ) {
                  var dt_vendedor = $("#datatable-vendedor").DataTable({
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
                        "url": base_url + "/sales/api_get_vendedor", 
                        "dataType": "json", 
                        "type":"post", 
                        /*"data":{type: "list"}*/
                  },
            });
      }

      $('#datatable-vendedor tbody').on('click', 'tr', function () {
            $("input[name='vendedor_id']").val(dt_vendedor.row( this ).data()[0]);
            $("input[name='vendedor']").val(dt_vendedor.row( this ).data()[0] + " - " + dt_vendedor.row( this ).data()[1]);
            //$(".class_fiscal_desc").html("<small>"+dt_class_fiscal.row( this ).data()[1] + " - " + dt_class_fiscal.row( this ).data()[2]+"</small>");
            $( "#modal-vendedor" ).modal( "hide" );
      });
}


function getTabPreco() {
      $( "#modal-tabpreco" ).modal( "show" );

      if ( $.fn.DataTable.isDataTable( '#datatable-tabpreco' ) ) {
            $("#datatable-tabpreco").DataTable().clear().destroy();
      }

      var dt_subgrupo = $("#datatable-tabpreco").DataTable({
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
                  "url": base_url + "/products/api_get_tabpreco", 
                  "dataType": "json", 
                  "type": "post",
                  "data": {grupo_id: $("input[name='tabpreco_id']").val()}
            },
      });

      $('#datatable-tabpreco tbody').on('click', 'tr', function () {
            $("input[name='tabpreco_id']").val($("#datatable-tabpreco").DataTable().row( this ).data()[0]);
            $("input[name='tabprecoa']").val($("#datatable-tabpreco").DataTable().row( this ).data()[0] + " - " + $("#datatable-tabpreco").DataTable().row( this ).data()[1]);
            $( "#modal-tabpreco" ).modal( "hide" );
      });
}
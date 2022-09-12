var dataTable;

$(document).ready(function() {
      $( "body" ).keydown(function(e){
          //e.preventDefault();
          var keyCode = e.keyCode || e.which;
          if(keyCode == 119)
              $("#modalFiltroList").modal('show');
      });

      $('#data_inicial').inputmask('dd/mm/yyyy', { 'placeholder': 'dd/mm/yyyy' });
      $('#data_final').inputmask('dd/mm/yyyy', { 'placeholder': 'dd/mm/yyyy' });      

      dataTable = init_datatable();

      $( "#btnBuscar" ).click(function() {
            dataTable.clear().destroy();
            dataTable = init_datatable();
      });

      $( "#btnLimparBusca" ).click(function() {
            $( "#modalFiltroList" ).find('input:text, input:password, input:file, select, textarea')
              .each(function() {
                  $(this).val('');
              });
            dataTable.clear().destroy();
            dataTable = init_datatable();
      });

      function init_datatable() {
            return $("#datatable").DataTable({
                  "responsive": true, 
                  "columnDefs": [
                        { "responsivePriority": 1, "targets": 0 },
                        { "responsivePriority": 2, "targets": 1 },
                        { "responsivePriority": 3, "targets": 2 },
                        { "responsivePriority": 4, "targets": 3 },
                        { orderable: false, targets: [ -1 ] }
                  ],
                  "lengthChange": true, 
                  "pageLength" : 10,
                  "lengthMenu": [ [10, 25, 50, -1], [10, 25, 50, "Todos"] ],
                  "autoWidth": false,
                  "ordering": true,
                  "language": {
                        "url": "//cdn.datatables.net/plug-ins/1.11.5/i18n/pt-BR.json"
                  },
                  "searching": true,
                  "sDom": "Brtipl",
                  "buttons": [
                        {
                              extend: 'excelHtml5',
                              exportOptions: {
                                columns: [ 0, 1, 2, 3 ]
                              }
                        },
                        {
                              extend: 'csvHtml5',
                              exportOptions: {
                                columns: [ 0, 1, 2, 3 ]
                              }
                        },
                        {
                              extend: 'pdfHtml5',
                              exportOptions: {
                                columns: [ 0, 1, 2, 3 ]
                              }
                        }
                  ],
                  "processing": true,
                  "serverSide": true,
                  "aaSorting": [ [0,'desc'] ],
                  "ajax": {
                        "url": "../groups/api_get", 
                        "dataType": "json", 
                        "type":"post", 
                        "data":{
                              "qtxt" : $("input[name=qtxt]").val(), 
                              "ativo" : $("select[name=ativo]").val(), 
                              "data_inicial" : $("input[name=data_inicial]").val(), 
                              "data_final" : $("input[name=data_final]").val()
                        }
                  },
            });
      }

      $('.toggle-vis').on('click', function (e) {
 
        // Get the column API object
        var column = dataTable.column($(this).attr('data-column'));
 
        // Toggle the visibility
        column.visible(!column.visible());
    });

      
});

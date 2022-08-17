var dataTable;

$(document).ready(function() {
      $( "body" ).keydown(function(e){
          //e.preventDefault();
          var keyCode = e.keyCode || e.which;
          if(keyCode == 119)
              $("#modalFiltroList").modal('show');
      });
      $('.select2').select2({
            language: {
                  noResults: function () {
                       return "Sem resultado(s)";
                  }
            },
            width: '100%',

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
            $(".select2").val(["AI", "AP", "FP"]).change();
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
                        { "responsivePriority": 4, "targets": 5 },
                        { orderable: false, targets: [ -1 ] }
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
                  "sDom": "rtipl",
                  "processing": true,
                  "serverSide": true,
                  "aaSorting": [ [5,'desc'] ],
                  "ajax": {
                        "url": "../sales/api_get", 
                        "dataType": "json", 
                        "type":"post", 
                        "data":{"qtxt" : $("input[name=qtxt]").val(), "situacao" : $("select[name=situacao]").val(), "data_inicial" : $("input[name=data_inicial]").val(), "data_final" : $("input[name=data_final]").val()}
                  },
            });
      }

      /*$("#datatable_search_query").keyup(function() {
            dataTable.search(this.value).draw();
      });*/

      $("#datatable_hist").DataTable({
            "responsive": true, 
            "columnDefs": [
                  { "responsivePriority": 1, "targets": 0 },
                  { "responsivePriority": 2, "targets": 1 }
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
            "sDom": "rtipl",
            "processing": true,
            "aaSorting": [ [1,'desc'] ],
      });

});
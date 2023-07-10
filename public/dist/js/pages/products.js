var dataTable;

$(document).ready(function() {
      $( "body" ).keydown(function(e){
          //e.preventDefault();
          var keyCode = e.keyCode || e.which;
          if(keyCode == 119)
              $("#modalFiltroList").modal('show');
      });

      toastr.options = {
            "closeButton": false,
            "debug": false,
            "newestOnTop": false,
            "progressBar": false,
            "positionClass": "toast-top-right",
            "progressBar": true,
            "preventDuplicates": false,
            "onclick": null,
            "showDuration": "300",
            "hideDuration": "1000",
            "timeOut": "5000",
            "extendedTimeOut": "1000",
            "showEasing": "swing",
            "hideEasing": "linear",
            "showMethod": "fadeIn",
            "hideMethod": "fadeOut"
      }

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
                        { "responsivePriority": 2, "targets": 3 },
                        { "responsivePriority": 3, "targets": 4 },
                        { "responsivePriority": 4, "targets": 2 },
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
                  "aaSorting": [ [0,'desc'] ],
                  "ajax": {
                        "url": "../products/api_get", 
                        "dataType": "json", 
                        "type":"post", 
                        "data":{
                              "view" : "products",
                              "qtxt" : $("input[name=qtxt]").val(), 
                              "status" : $("select[name=status]").val(), 
                              "marca" : $("select[name=marca]").val(), 
                              "data_inicial" : $("input[name=data_inicial]").val(), 
                              "data_final" : $("input[name=data_final]").val()
                        }
                  },
            });
      }
});


function myCallbackFunction(updatedCell, updatedRow, oldValue) {
      /*console.log("The new value for the cell is: " + updatedCell.data());
      console.log("The old value for that cell was: " + oldValue);
      console.log("The values for each cell in that row are: " + updatedRow.data());
      console.log(updatedRow.data());*/

      $.ajax({
            url: base_url + "/products/api_post_estoques",
            type: 'post',
            data: { produto_id: $("#produto_id").val(), setor_estoque_id: updatedRow.data().DT_RowId, atual: oldValue, novo: updatedCell.data() },
            beforeSend: function( xhr ) {
                  $(".overlay").removeClass('d-none');
            }
      })
      .done(function( data ) {
            obj = JSON.parse(data);
            if(obj.erro == false) {
                  toastr["success"]("Estoque do produto "+$("#produto_id").val()+" alterado.", "Sucesso");
            } else {
                  toastr["error"](obj.msg, "Erro");
            }
            $( "#modal-estoque" ).modal( "hide" );
            $(".overlay").addClass('d-none');
            return false;
      });
}

function getEstoque(id) {
      $( "#modal-estoque .modal-title" ).html( "Estoque do produto " + id );
      $( "#modal-estoque" ).modal( "show" );
      $( "#produto_id" ).val( id );

      if ( $.fn.DataTable.isDataTable( '#datatable-dt_estoque' ) ) {
            $("#datatable-dt_estoque").DataTable().MakeCellsEditable("destroy");
            $("#datatable-dt_estoque").DataTable().clear().destroy();
      }
       
      var dt_estoque = $("#datatable-dt_estoque").DataTable({
            "columnDefs": [
                  { "responsivePriority": 1, "targets": 0 },
                  { "responsivePriority": 2, "targets": 1 },
                  { "responsivePriority": 3, "targets": 3 },
                  { "responsivePriority": 4, "targets": 4 },
                  { "responsivePriority": 5, "targets": 2 },
                  { "responsivePriority": 6, "targets": 5 }
            ],
            "columns": [
                  { data: 'setor' },
                  { data: 'atual' },
                  { data: 'vendido' },
                  { data: 'comprado' },
                  { data: 'real' },
                  { data: 'reservado' },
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
            "processing": true,
            "serverSide": true,
            "aaSorting": [ [0,'desc'] ],
            "ajax": {
                  "url": base_url + "/products/api_get_estoque", 
                  "dataType": "json", 
                  "type":"post", 
                  "data": { product_id: id },
            },
      });

      dt_estoque.MakeCellsEditable({
            "onUpdate": myCallbackFunction,
            "columns": [1],
            "confirmationButton": { 
                  "confirmCss": 'btn-edit-confirm-datatable',
                  "cancelCss": 'btn-edit-cancel-datatable'
            },
            "inputTypes": [
                  {
                      "column": 1,
                      "type": "number",
                      "options": null
                  }
            ]
      });
}
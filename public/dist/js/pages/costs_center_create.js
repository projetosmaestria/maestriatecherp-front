var dt_list;
$(document).ready(function() {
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

      $('#data_limite').inputmask('dd/mm/yyyy', { 'placeholder': 'dd/mm/yyyy' });

      var data = {};
      if($("input[name=id]").val()) {
            data = { "id" : $("input[name=id]").val() };

            dt_list = $("#datatable-list_product").DataTable({
                  "responsive": true, 
                  "columnDefs": [
                        { "responsivePriority": 1, "targets": 0 },
                        { "responsivePriority": 2, "targets": 1 },
                        { "responsivePriority": 3, "targets": 4 },
                        { "responsivePriority": 4, "targets": 3 },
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
                  "serverSide": false,
                  "aaSorting": [ [0,'desc'] ],
                  "ajax": {
                        "url": base_url + "/costs_center/api_get",
                        "dataType": "json", 
                        "type":"post", 
                        "data": data
                  },
            });
      } else {
            dt_list = $("#datatable-list_product").DataTable({
                  "responsive": true, 
                  "columnDefs": [
                        { "responsivePriority": 1, "targets": 0 },
                        { "responsivePriority": 2, "targets": 1 },
                        { "responsivePriority": 3, "targets": 4 },
                        { "responsivePriority": 4, "targets": 3 },
                        { orderable: false, targets: [ -1 ] }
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
                  "sDom": "rtipl",
                  "aaSorting": [ [0,'asc'] ],
            });
      }

      dt_list.MakeCellsEditable({
            "onUpdate": myCallbackFunction,
            "columns": [4],
            "confirmationButton": { 
                  "confirmCss": 'btn-edit-confirm-datatable',
                  "cancelCss": 'btn-edit-cancel-datatable'
            },
            "inputTypes": [
                  {
                      "column": 4,
                      "type": "number",
                      "options": null
                  }
            ]
      });
});

function myCallbackFunction(updatedCell, updatedRow, oldValue) {
      /*console.log("The new value for the cell is: " + updatedCell.data());
      console.log("The old value for that cell was: " + oldValue);
      console.log("The values for each cell in that row are: " + updatedRow.data());
      console.log(updatedRow.data());*/

      var custo_medio = updatedRow.data()[3].replace(".", "");
      custo_medio = custo_medio.replace(",", ".");

      var perc = (parseFloat(updatedCell.data().replace(",", ".")) - parseFloat(custo_medio)) / parseFloat(custo_medio) * 100;

      var id = updatedRow.index();
      var res = Math.round(perc, -2);
      if (res == Number.POSITIVE_INFINITY || res == Number.NEGATIVE_INFINITY) {
            dt_list.cell({row:id, column: 5}).data( "0%" );
      } else {
            dt_list.cell({row:id, column: 5}).data( res + "%" );
      }
}

function getProdutos() {
      $( "#modalAddProduct" ).modal( "show" );
      if ( ! $.fn.DataTable.isDataTable( '#datatable-add_product' ) ) {
            var dt_add = $("#datatable-add_product").DataTable({
                  "responsive": true, 
                  "lengthChange": true, 
                  "pageLength" : 10,
                  "lengthMenu": [ 10, 25, 50, 75, 100 ],
                  "autoWidth": false,
                  "ordering": true,
                  "language": {
                        "url": "//cdn.datatables.net/plug-ins/1.11.5/i18n/pt-BR.json"
                  },
                  'columnDefs': [
                        {
                              'targets': 0,
                              'checkboxes': {
                                    'selectRow': true
                              }
                        },
                        { "responsivePriority": 1, "targets": 1 },
                        { "responsivePriority": 2, "targets": 2 },
                        { "responsivePriority": 3, "targets": 3 }
                  ],
                  'select': {
                     'style': 'multi'
                  },
                  "searching": true,
                  "aaSorting": [ [1,'asc'] ],
                  "processing": true,
                  "serverSide": true,
                  "ajax": {
                        "url": base_url + "/products/api_get", 
                        "dataType": "json", 
                        "type":"post", 
                        "data":{"view":"costs_center","status":true}
                  },
            });

            var rows_selected = [];

            function runRowsSelected(tr, f, t, c) {
                  var $row = tr;

                  var data = dt_add.row($row).data();

                  var rowId = data[0];
                  var rowRef = data[2];
                  var rowDesc = data[3];
                  var rowCost = data[4];

                  var index = -1;
                  $.each(rows_selected, function(idx, row){
                        if(row.id == rowId) {
                              index = idx;
                              return false;
                        }
                  });

                  if(t) {
                        if(c.checked)
                              rows_selected.push({'id':rowId, 'ref':rowRef, 'desc':rowDesc, 'cost':rowCost});
                        else
                              rows_selected.splice(index, 1);
                  } else {
                        if(f.checked && index === -1) {
                           rows_selected.push({'id':rowId, 'ref':rowRef, 'desc':rowDesc, 'cost':rowCost});
                        } else if (!f.checked && index !== -1){
                           rows_selected.splice(index, 1);
                        }
                  }

                  if(f.checked || t){
                     $row.addClass('selected');
                  } else {
                     $row.removeClass('selected');
                  }
            }

            $('#datatable-add_product thead').on('click', 'input[type="checkbox"]', function(e){
                  var $rows = $('#datatable-add_product tbody tr');
                  var checkbox = this;
                  $.each($rows, function(rowIdx, rowData){
                        runRowsSelected($(rowData), $(this).find('td:first input[type=checkbox]').get(0), true, checkbox);
                  });
            });

            $('#datatable-add_product tbody').on('click', 'input[type="checkbox"]', function(e){
                  runRowsSelected($(this).closest('tr'), this, false, false);
                  e.stopPropagation();
            });

            $('#form-add_product').on('submit', function(e){
                  e.preventDefault();

                  $.each(rows_selected, function(index_row, row){
                        if(row != null) {
                              var indexes = dt_list
                                    .rows()
                                    .indexes()
                                    .filter( function ( value, index ) {
                                          return row.id === dt_list.row(value).data()[0];
                                    });
                              var hasRowData = dt_list.rows(indexes).data().toArray();
                              
                              if(hasRowData.length > 0) {
                                    //rows_selected.splice(index_row, 1);
                              }
                              if(hasRowData.length == 0) {
                                    dt_list.row.add([row.id, row.ref, row.desc, row.cost, '', '', '<div class="btn-group"><button type="button" class="btn btn-danger" id="'+row.id+'" onclick="delProduto(this)"><i class="fas fa-trash"></i></button></div>']).draw();
                              }
                        }
                  });

                  $("#modalAddProduct").modal('hide');
            });
      }
}

function delProduto(btn) {
      var btnIdDelProd = $(btn).attr('id');
      $(btn).closest("tr").remove();
};

function saveCosts() {
      var rows = dt_list.rows().data();
      var itens = [];
      rows.each(function (value, index) {
            itens.push({"produto_id": value[0], "ultimo_custo_solicitacao": value[4]});
      });

      if(rows.length == 0 || $("#fornecedor").val() == "" || $("#data_limite").val() == "") {
            $("#modal-msg-error").find('.modal-title').html("Cadastro da solicitação incompleto");
            $("#modal-msg-error").find('.modal-body').html("<p>-Selecione um fornecedor.</p><p>-Digite uma data limite.</p><p>-Selecione algum produto e digite um novo custo para enviar a solicitação.</p>");
            $("#modal-msg-error").modal('show');
            return false;
      }

      $.ajax({
            url: base_url + "/costs_center/api_post",
            type: 'post',
            data: {"id": $("#id").val(), "fornecedor": $("#fornecedor").val(), "data_limite": $("#data_limite").val(), "itens": itens},
            beforeSend: function( xhr ) {
                  $(".overlay").removeClass('d-none');
            }
      })
      .done(function( data ) {
            obj = JSON.parse(data);
            if(obj.erro == false) {
                  /*toastr["success"]("Solicitação de custo salva.", "Sucesso");*/
                  window.location.href = base_url + "/costs_center";
            } else {
                  toastr["error"](obj.msg, "Erro");
            }
            $(".overlay").addClass('d-none');
            return false;
      });
}

$('input[name="tipo_custo"]').click(function(){
      //var value = $(this).val();
      $("#input-custo").val(0);
      $("#input-custo").attr("disabled", false);
      $("#btn-custo").attr("disabled", false);
});

$('#btn-custo').click(function(){
      var rows = dt_list.rows().data();

      rows.each(function (row, index) {
            var tipo_custo = $('input[name="tipo_custo"]:checked').val();

            if(tipo_custo == "alterar_custo") {
                  var custo_medio = row[3].replace(".", "");
                  custo_medio = custo_medio.replace(",", ".");

                  var input_custo = $('#input-custo').val();
                  input_custo = input_custo.replace(".", "");
                  input_custo = input_custo.replace(",", ".");
                  var perc = (parseFloat(input_custo) - parseFloat(custo_medio)) / parseFloat(custo_medio) * 100;

                  var id = index;
                  var res = Math.round(perc, -2);
                  dt_list.cell({row:id, column: 4}).data( input_custo );
                  if (res == Number.POSITIVE_INFINITY || res == Number.NEGATIVE_INFINITY) {
                        dt_list.cell({row:id, column: 5}).data( "0%" );
                  } else {
                        dt_list.cell({row:id, column: 5}).data( res + "%" );
                  }
            } else {
                  var custo_medio = row[3].replace(".", "");
                  custo_medio = custo_medio.replace(",", ".");

                  var perc = $('#input-custo').val();
                  perc = perc.replace(".", "");
                  perc = perc.replace(",", ".");
                  var novo_custo = parseFloat(custo_medio) + (parseFloat(custo_medio) * (perc / 100));
                  var id = index;
                  dt_list.cell({row:id, column: 4}).data( novo_custo.toFixed(2) );
                  dt_list.cell({row:id, column: 5}).data( perc + "%" );
            }

      });
});

$("input:file").change(function (){
      var fileName = $(this).val();
      $( "#form-upload_planilha" ).submit();
});
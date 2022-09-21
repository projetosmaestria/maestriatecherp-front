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
                        { "responsivePriority": 1, "targets": 0, 'checkboxes': {'selectRow': true}, orderable: false },
                        { "responsivePriority": 2, "targets": 1 },
                        { "responsivePriority": 3, "targets": 2 },
                        { "responsivePriority": 4, "targets": 3 },
                        { "responsivePriority": 5, "targets": 4 },
                        { "responsivePriority": 6, "targets": 5 },
                        { "responsivePriority": 7, "targets": 6 },
                        { orderable: false, targets: [ -1 ] }
                  ],
                  'select': {
                        'style': 'multi'
                  },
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
                                columns: [ 0, 1, 2, 3, 4, 5, 6 ]
                              }
                        },
                        {
                              extend: 'csvHtml5',
                              exportOptions: {
                                columns: [ 0, 1, 2, 3, 4, 5, 6 ]
                              }
                        },
                        {
                              extend: 'pdfHtml5',
                              exportOptions: {
                                columns: [ 0, 1, 2, 3, 4, 5, 6 ]
                              }
                        }
                  ],
                  "processing": true,
                  "serverSide": true,
                  "aaSorting": [ [1,'desc'] ],
                  "ajax": async (data, callback) => {
                        api_get(data).then(response => {
                              const objs = [];
                              
                              $.each(response.data, function (index, value) {
                                    let obj = [];
                                    obj.push(value.codigo);
                                    obj.push(value.codigo);
                                    obj.push((value.tipo == "F") ? "Física" : "Jurídica");
                                    obj.push(value.nome);
                                    obj.push(value.doc);
                                    obj.push((value.ativo == "S") ? "Sim" : "Não");
                                    obj.push(formatDate(value.data_cadastro));
                                    obj.push('<div class="btn-group">'+
                                        '<a href="'+base_url+'/general/clients/view/'+value.codigo+'" class="btn btn-default">Ver</a>'+
                                        '<button type="button" class="btn btn-default dropdown-toggle dropdown-icon" data-toggle="dropdown" aria-expanded="false">'+
                                          '<span class="sr-only">Toggle Dropdown</span>'+
                                        '</button>'+
                                        '<div class="dropdown-menu" role="menu" style="">'+
                                          '<a class="dropdown-item" href="'+base_url+'/general/clients/edit/'+value.codigo+'">Editar</a>'+
                                        '</div>'+
                                      '</div>');
                                    objs.push(obj);
                              });
                              var json_data = {
                                    "draw"            : data.draw,  
                                    "recordsTotal"    : response.total,  
                                    "recordsFiltered" : response.total, 
                                    "data"            : objs
                              };
                              console.log(json_data);
                              callback(json_data);
                        })
                  }
            });
      }

      $('.toggle-vis').on('click', function (e) {
            var column = dataTable.column($(this).attr('data-column'));
            column.visible(!column.visible());
      });

      $( "#btnRemover" ).click(function() {
            var rows_selected = dataTable.column(0).checkboxes.selected();
            var ids = rows_selected.join(",");
            api_delete(ids).then(response => {
                  toastr["success"](response.message, "Sucesso");
                  dataTable.clear().destroy();
                  dataTable = init_datatable();
            });
      });
      
});

async function api_get(data) {
      var column_to_order = "";
      if(data.order[0].column == 1)
            column_to_order = "codigo";
      if(data.order[0].column == 2)
            column_to_order = "tipo";
      if(data.order[0].column == 3)
            column_to_order = "nome";
      if(data.order[0].column == 4)
            column_to_order = "doc";
      if(data.order[0].column == 5)
            column_to_order = "ativo";
      if(data.order[0].column == 6)
            column_to_order = "data_cadastro";
      const response = await fetch(api_url + '/cliente/?' + new URLSearchParams({ 
            offset: data.start, 
            limit: data.length, 
            ordem: JSON.stringify([{campo : column_to_order, ordem : data.order[0].dir}]),
            texto : $("input[name=qtxt]").val(), 
            ativo : $("select[name=ativo]").val(), 
            data_inicial : $("input[name=data_inicial]").val(), 
            data_final : $("input[name=data_final]").val()
      }), {
            method: "get",
            headers: headers
      });

      if (response.ok) {
            let json = await response.json();
            return json;
      } else {
            return `HTTP error: ${response.status}`;
      }
}

async function api_delete(id) {
  try {
    const response = await fetch(api_url + '/cliente/' + id, {
      method: "delete",
      headers: headers
    });

    if (response.ok) {
      let json = await response.json();
      return json;
    } else {
      return `HTTP error: ${response.status}`;
    }
  } catch (err) {
    console.error(err);
  }
}
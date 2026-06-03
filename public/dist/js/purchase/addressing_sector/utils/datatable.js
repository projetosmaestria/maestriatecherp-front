import { api_get } from "/dist/js/helpers/api/get.js";

function get_params_modal(id) {
      var params = {
            "responsive": true, 
            "lengthChange": true, 
            "pageLength" : 10,
            "autoWidth": false,
            "ordering": true,
            "language": {
                  "url": "//cdn.datatables.net/plug-ins/1.11.5/i18n/pt-BR.json"
            },
            "searching": true,
            "processing": true,
            "serverSide": true,
            "order": [[0, 'asc']],
            "columnDefs": [
                  { "responsivePriority": 1, "targets": 0 },
                  { "responsivePriority": 2, "targets": 1 }
            ],
            "lengthMenu": [ [10, 25, 50], [10, 25, 50] ],
            "aaSorting": [ [0,'desc'] ],
            "initComplete": function () {
                  $(id+'_filter label input').focus();
            },
            "ajax": async (data, callback) => {
                  var column_to_order = "";
                  if(data.order[0].column == 0)
                        column_to_order = "codigo";
                  if(data.order[0].column == 1)
                        column_to_order = "descricao";

                  var params_get = { 
                        offset: data.start, 
                        limit: data.length, 
                        ordem: JSON.stringify([{campo : column_to_order, ordem : data.order[0].dir}]),
                        texto: data.search.value,
                        situacao: 'A'
                  };
                  
                  api_get('/enderecamento_setor/', params_get).then(response => {
                        const objs = [];
                        let data_list = Array.isArray(response) ? response : (response.data || []);
                        let total_records = Array.isArray(response) ? response.length : (response.total || 0);
                        
                        $.each(data_list, function (index, value) {
                              let obj = [];
                              obj.push(value.codigo);
                              obj.push(value.descricao);
                              objs.push(obj);
                        });
                        var json_data = {
                              "draw"            : data.draw,  
                              "recordsTotal"    : total_records,  
                              "recordsFiltered" : total_records, 
                              "data"            : objs
                        };
                        
                        callback(json_data);
                  })
            }
      };
      return params;
}

function get_params_list() {
      var params = {
            "responsive": true, 
            "lengthChange": true, 
            "pageLength" : 10,
            "autoWidth": false,
            "ordering": true,
            "language": {
                  "url": "//cdn.datatables.net/plug-ins/1.11.5/i18n/pt-BR.json"
            },
            "order": [[0, 'asc']],
            "searching": true,
            "processing": true,
            "serverSide": true,
            "columnDefs": [
                  { "responsivePriority": 1, "targets": 0, 'checkboxes': {'selectRow': true}, 'orderable': false },
                  { "responsivePriority": 2, "targets": 1 },
                  { "responsivePriority": 3, "targets": 2 },
                  { "responsivePriority": 4, "targets": 3 },
                  { "responsivePriority": 5, "targets": 4 },
                  { "responsivePriority": 6, "targets": 5 },
                  { 'orderable': false, 'targets': [ -1 ] }
            ],
            "select": {'style': 'multi'},
            "sDom": 'Brtipl',
            "buttons": [
                  {
                        extend: 'excelHtml5',
                        exportOptions: {
                          columns: [':visible:not(:eq(0), :eq(-1))']
                        }
                  },
                  {
                        extend: 'csvHtml5',
                        exportOptions: {
                          columns: [':visible:not(:eq(0), :eq(-1))']
                        }
                  },
                  {
                        extend: 'pdfHtml5',
                        exportOptions: {
                          columns: [':visible:not(:eq(0), :eq(-1))']
                        }
                  }
            ],
            "lengthMenu": [ [10, 25, 50, -1], [10, 25, 50, "Todos"] ],
            "aaSorting": [ [1,'desc'] ],
            "ajax": async (data, callback) => {
                  var column_to_order = "";
                  if(data.order[0].column == 1)
                        column_to_order = "codigo";
                  if(data.order[0].column == 3)
                        column_to_order = "descricao";
                  if(data.order[0].column == 4)
                        column_to_order = "ativo";
                  
                  var params_get = { 
                        offset: data.start, 
                        limit: data.length, 
                        ordem: JSON.stringify([{campo : column_to_order, ordem : data.order[0].dir}]),
                        texto : $("input[name=qtxt]").val(), 
                        // Passa o valor S/N diretamente conforme o select do filtro
                        ativo : $("select[name=ativo]").val(), 
                  };
                  
                  api_get('/enderecamento_setor/', params_get).then(response => {
                        const objs = [];
                        let data_list = Array.isArray(response) ? response : (response.data || []);
                        let total_records = Array.isArray(response) ? response.length : (response.total || 0);
                        
                        const mobileContainer = $('#mobile-cards-addressing-sector');
                        mobileContainer.empty();

                        $.each(data_list, function (index, value) {
                              let ativoStr = value.ativo === 'S' ? 'Ativo' : 'Inativo';
                              let filialStr = (value.area && value.area.empresa)
                                    ? (value.area.empresa.codigo + ' / ' + (value.area.empresa.nome_fantasia || value.area.empresa.razao_social))
                                    : '-';
                              let obj = [];
                              obj.push(value.codigo);
                              obj.push(value.codigo);
                              obj.push(filialStr);
                              obj.push(value.descricao);
                              obj.push(ativoStr);

                              const actions = '<div class="btn-group">' +
                              '    <a href="'+base_url+'/purchase/addressing_sector/view/'+value.codigo+'" class="btn btn-default">Ver</a>' +
                              '    <button type="button" class="btn btn-default dropdown-toggle dropdown-icon" data-toggle="dropdown" aria-expanded="false">' +
                              '        <span class="sr-only">Toggle Dropdown</span>' +
                              '    </button>' +
                              '    <div class="dropdown-menu" role="menu" style="">' +
                              '        <a class="dropdown-item" href="'+base_url+'/purchase/addressing_sector/edit/'+value.codigo+'">Editar</a>' +
                              '    </div>' +
                              '</div>';

                              obj.push(actions);
                              objs.push(obj);

                              // Renderiza os cards mobile
                              mobileContainer.append(`
                                     <div class="card-item">
                                          <div class="card-item-header">
                                                <span>Setor: ${value.codigo}</span>
                                          </div>
                                           <div class="card-item-body">
                                                 <div class="card-item-row">
                                                       <span class="card-item-label">Descrição:</span>
                                                       <span class="card-item-value">${value.descricao}</span>
                                                 </div>
                                                 <div class="card-item-row">
                                                       <span class="card-item-label">Filial:</span>
                                                       <span class="card-item-value">${filialStr}</span>
                                                 </div>
                                                 <div class="card-item-row">
                                                       <span class="card-item-label">Ativo:</span>
                                                       <span class="card-item-value">${ativoStr}</span>
                                                 </div>
                                           </div>
                                          <div class="card-item-actions">
                                                ${actions}
                                          </div>
                                    </div>
                              `);
                        });
                        var json_data = {
                              "draw"            : data.draw,  
                              "recordsTotal"    : total_records,  
                              "recordsFiltered" : total_records, 
                              "data"            : objs
                        };
                        
                        callback(json_data);
                  })
            }
      };
      return params;
}

function get_html_list() {
      return '<table id="datatable" class="table table-striped">'+
            '<thead>'+
                  '<tr>'+
                        '<th></th>'+
                        '<th>Cód.</th>'+
                        '<th>Filial</th>'+
                        '<th>Descrição</th>'+
                        '<th>Ativo</th>'+
                        '<th>Ações</th>'+
                  '</tr>'+
            '</thead>'+
            '<tbody></tbody>'+
      '</table>';
}

function get_html_modal() {
      return '<div class="modal fade" id="modal-dt-addressing-sector" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel" aria-hidden="true">'+
        '<div class="modal-dialog modal-xl" role="document">'+
          '<div class="modal-content">'+
            '<div class="modal-header">'+
              '<h5 class="modal-title">Setores de Endereçamento</h5>'+
              '<button type="button" class="close" data-dismiss="modal" aria-label="Close">'+
                '<span aria-hidden="true">&times;</span>'+
              '</button>'+
            '</div>'+
            '<div class="modal-body">'+
              '<table id="datatable-setor" class="table table-striped" style="cursor:pointer">'+
                '<thead>'+
                  '<tr>'+
                        '<th>Cód</th>'+
                        '<th>Descrição</th>'+
                  '</tr>'+
                '</thead>'+
                '<tbody></tbody>'+
              '</table>'+
            '</div>'+
            '<div class="modal-footer">'+
              '<button type="button" class="btn btn-default" data-dismiss="modal">Fechar</button>'+
            '</div>'+
          '</div>'+
        '</div>'+
      '</div>';
}

function datatable_html(is_modal = false) {
      if(is_modal == false) {
            var html = get_html_list();
      } 
      else {
            var html = get_html_modal();
      }
      return html;
}

function datatable(is_modal = false, id = "#datatable") {
      if(is_modal == false) {
            var params = get_params_list();
      } 
      else {
            var params = get_params_modal(id);
      }

      return $(id).DataTable(params);
};

export { datatable_html, datatable };

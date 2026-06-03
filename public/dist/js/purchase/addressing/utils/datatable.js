import { api_get } from "/dist/js/helpers/api/get.js";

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
                  { "responsivePriority": 7, "targets": 6 },
                  { "responsivePriority": 8, "targets": 7 },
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
                  if(data.order[0].column == 2)
                        column_to_order = "id_filial";
                  if(data.order[0].column == 3)
                        column_to_order = "nome";
                  if(data.order[0].column == 4)
                        column_to_order = "id_area";
                  if(data.order[0].column == 5)
                        column_to_order = "id_setor";
                  if(data.order[0].column == 6)
                        column_to_order = "seta";
                  if(data.order[0].column == 7)
                        column_to_order = "ativo";
                  
                  var params_get = { 
                        offset: data.start, 
                        limit: data.length, 
                        ordem: JSON.stringify([{campo : column_to_order, ordem : data.order[0].dir}]),
                        texto : $("input[name=qtxt]").val(), 
                        ativo : $("select[name=ativo]").val()=='A'?'S':$("select[name=ativo]").val()=='I'?'N':'', 
                  };
                  
                  api_get('/enderecamento/', params_get).then(response => {
                        const objs = [];
                        
                        const legendasSeta = {
                              'C': 'Cima', 'B': 'Baixo', 'D': 'Direita', 'E': 'Esquerda',
                              'CD': 'Cima/Direita', 'CE': 'Cima/Esquerda', 'BD': 'Baixo/Direita', 'BE': 'Baixo/Esquerda'
                        };
                        
                        const mobileContainer = $('#mobile-cards-addressing');
                        mobileContainer.empty();

                        $.each(response.data, function (index, value) {
                              let obj = [];
                              obj.push(value.codigo);
                              obj.push(value.codigo);
                              obj.push(value.id_filial ? value.id_filial.codigo + " / " + value.id_filial.nome_fantasia : "");
                              obj.push(value.nome);
                              obj.push(value.id_area ? value.id_area.descricao : "");
                              obj.push(value.id_setor ? value.id_setor.descricao : "");
                              obj.push(value.seta ? (legendasSeta[value.seta] || value.seta) : "");
                              obj.push((value.ativo == true || value.ativo == 'S') ? "Ativa" : "Inativa");

                              const actions = '<div class="btn-group">' +
                              '    <a href="'+base_url+'/purchase/addressing/view/'+value.codigo+'" class="btn btn-default">Ver</a>' +
                              '    <button type="button" class="btn btn-default dropdown-toggle dropdown-icon" data-toggle="dropdown" aria-expanded="false">' +
                              '        <span class="sr-only">Toggle Dropdown</span>' +
                              '    </button>' +
                              '    <div class="dropdown-menu" role="menu" style="">' +
                              '        <a class="dropdown-item" href="'+base_url+'/purchase/addressing/edit/'+value.codigo+'">Editar</a>' +
                              '    </div>' +
                              '</div>';

                              obj.push(actions);
                              objs.push(obj);

                              // Render Mobile Cards
                              mobileContainer.append(`
                                    <div class="card-item">
                                          <div class="card-item-header">
                                                <span>Cód: ${value.codigo}</span>
                                                <span class="badge ${value.ativo == 'S' ? 'badge-success' : 'badge-danger'}">${(value.ativo == true || value.ativo == 'S') ? "Ativa" : "Inativa"}</span>
                                          </div>
                                          <div class="card-item-body">
                                                <div class="card-item-row">
                                                      <span class="card-item-label">Descrição:</span>
                                                      <span class="card-item-value">${value.nome}</span>
                                                </div>
                                                <div class="card-item-row">
                                                      <span class="card-item-label">Filial:</span>
                                                      <span class="card-item-value">${value.id_filial ? value.id_filial.nome_fantasia : ""}</span>
                                                </div>
                                                <div class="card-item-row">
                                                      <span class="card-item-label">Área:</span>
                                                      <span class="card-item-value">${value.id_area ? value.id_area.descricao : ""}</span>
                                                </div>
                                                <div class="card-item-row">
                                                      <span class="card-item-label">Setor:</span>
                                                      <span class="card-item-value">${value.id_setor ? value.id_setor.descricao : ""}</span>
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
                              "recordsTotal"    : response.total,  
                              "recordsFiltered" : response.total, 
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
                        '<th>Área</th>'+
                        '<th>Setor</th>'+
                        '<th>Seta</th>'+
                        '<th>Situação</th>'+
                        '<th>Ações</th>'+
                  '</tr>'+
            '</thead>'+
            '<tbody></tbody>'+
      '</table>';
}

function datatable_html() {
      return get_html_list();
}

function datatable(id = "#datatable") {
      var params = get_params_list();
      return $(id).DataTable(params);
};

export { datatable_html, datatable };

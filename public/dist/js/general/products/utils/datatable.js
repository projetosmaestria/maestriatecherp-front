import { api_get } from "../../../helpers/api/get.js";

function get_params_modal() {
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
            "columnDefs": [
                  { "responsivePriority": 1, "targets": 0 },
                  { "responsivePriority": 2, "targets": 1 },
                  { "responsivePriority": 3, "targets": 2 },
                  { "responsivePriority": 4, "targets": 3 }
            ],
            "lengthMenu": [ [10, 25, 50], [10, 25, 50] ],
            "aaSorting": [ [0,'desc'] ],
            "ajax": async (data, callback) => {
                  var column_to_order = "";
                  if(data.order[0].column == 0)
                        column_to_order = "codigo";
                  if(data.order[0].column == 1)
                        column_to_order = "descricao";
                  if(data.order[0].column == 2)
                        column_to_order = "ativo";
                  if(data.order[0].column == 3)
                        column_to_order = "data_cadastro";

                  var params_get = { 
                        offset: data.start, 
                        limit: data.length, 
                        ordem: JSON.stringify([{campo : column_to_order, ordem : data.order[0].dir}]),
                        texto : data.search.value
                  };

                  api_get('/produto/', params_get).then(response => {
                        console.log(response);
                        const objs = [];
                        
                        $.each(response.data, function (index, value) {
                              let obj = [];
                              obj.push(value.codigo);
                              obj.push(value.descricao);
                              obj.push((value.ativo == "S") ? "Sim" : "Não");
                              obj.push((moment(value.data_cadastro).isValid()) ? moment(value.data_cadastro).format('DD/MM/YYYY') : "");
                              objs.push(obj);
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

function get_params_list() {
      const baseUrlApi = (typeof api_url !== 'undefined' ? api_url : (window.api_url || ''));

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
            "columnDefs": [
                  { "responsivePriority": 1, "targets": 0, 'checkboxes': {'selectRow': true}, 'orderable': false, 'className': 'text-center' },
                  { "responsivePriority": 2, "targets": 1, 'className': 'text-center' },
                  { "responsivePriority": 3, "targets": 2, 'orderable': false, 'className': 'text-center' },
                  { "responsivePriority": 4, "targets": 3 },
                  { "responsivePriority": 5, "targets": 4 },
                  { "responsivePriority": 6, "targets": 5 },
                  { "responsivePriority": 7, "targets": 6 },
                  { "responsivePriority": 8, "targets": 7, 'className': 'text-center' },
                  { "responsivePriority": 9, "targets": 8, 'className': 'text-right' },
                  { "responsivePriority": 10, "targets": 9, "visible": false },
                  { "responsivePriority": 11, "targets": 10, 'className': 'text-center' },
                  { "responsivePriority": 12, "targets": 11, 'className': 'text-center' },
                  { 'orderable': false, 'targets': [ -1 ], 'className': 'text-center' }
            ],
            "select": {'style': 'multi'},
            "sDom": 'Brtipl',
            "buttons": [
                  {
                        extend: 'excelHtml5',
                        exportOptions: {
                          columns: [':visible:not(:eq(0), :eq(2), :eq(-1))']
                        }
                  },
                  {
                        extend: 'csvHtml5',
                        exportOptions: {
                          columns: [':visible:not(:eq(0), :eq(2), :eq(-1))']
                        }
                  },
                  {
                        extend: 'pdfHtml5',
                        exportOptions: {
                          columns: [':visible:not(:eq(0), :eq(2), :eq(-1))']
                        }
                  }
            ],
            "lengthMenu": [ [10, 25, 50, -1], [10, 25, 50, "Todos"] ],
            "aaSorting": [ [1,'desc'] ],
            "ajax": async (data, callback) => {
                  var column_to_order = "codigo";
                  if (data.order && data.order.length > 0) {
                        var colIdx = data.order[0].column;
                        if(colIdx == 0 || colIdx == 1 || colIdx == 2)
                              column_to_order = "codigo";
                        else if(colIdx == 3)
                              column_to_order = "descricao";
                        else if(colIdx == 4)
                              column_to_order = "marca_id";
                        else if(colIdx == 5)
                              column_to_order = "num_fabricante";
                        else if(colIdx == 6)
                              column_to_order = "num_original";
                        else if(colIdx == 7)
                              column_to_order = "descricao";
                        else if(colIdx == 8)
                              column_to_order = "descricao";
                        else if(colIdx == 9)
                              column_to_order = "outro_cod";
                        else if(colIdx == 10)
                              column_to_order = "ativo";
                        else if(colIdx == 11)
                              column_to_order = "data_cadastro";
                  }

                  var params_get = { 
                        offset: data.start, 
                        limit: data.length, 
                        ordem: JSON.stringify([{campo : column_to_order, ordem : (data.order && data.order.length > 0 ? data.order[0].dir : 'desc')}]),
                        texto : $("input[name=qtxt]").val() || "", 
                        ativo : $("select[name=ativo]").val(),
                        data_inicial : (moment($("input[name=data_inicial]").val(), 'DD/MM/YYYY').isValid()) ? moment($("input[name=data_inicial]").val(), 'DD/MM/YYYY').format('YYYY-MM-DD') : "", 
                        data_final : (moment($("input[name=data_final]").val(), 'DD/MM/YYYY').isValid()) ? moment($("input[name=data_final]").val(), 'DD/MM/YYYY').format('YYYY-MM-DD') : ""
                  };

                  api_get('/produto/', params_get).then(response => {
                        console.log(response);
                        const objs = [];
                        
                        $.each(response.data, function (index, value) {
                              let precoVal = value.tabela?.produto?.preco ?? (value.preco ?? 0);
                              let precoFormatado = (precoVal && Number(precoVal) > 0)
                                  ? 'R$ ' + parseFloat(precoVal).toFixed(2).replace('.', ',')
                                  : '-';

                              let estqReal = (value.estoque_real !== undefined && value.estoque_real !== null && value.estoque_real !== '-') 
                                  ? value.estoque_real 
                                  : (value.estoque !== undefined ? value.estoque : '0');

                              let marcaTexto = value.marca_nome || (value.marca ? value.marca.descricao : '') || '-';

                              let imgHtml = '<img src="' + baseUrlApi + '/produto/foto/' + value.codigo + '" style="width: 44px; height: 44px; object-fit: contain;" class="img-thumbnail" onerror="this.onerror=null; this.src=\'/dist/img/no-image.png\';">';

                              let obj = [];
                              obj.push(value.codigo);
                              obj.push('<span class="prod-codigo-val font-weight-bold">' + value.codigo + '</span>');
                              obj.push(imgHtml);
                              obj.push(value.descricao || "");
                              obj.push(marcaTexto);
                              obj.push(value.num_fabricante || "");
                              obj.push(value.num_original || "");
                              obj.push('<span class="badge badge-info p-1 font-weight-normal">' + estqReal + '</span>');
                              obj.push(precoFormatado);
                              obj.push(value.outro_cod || "");
                              obj.push((value.ativo == "S") ? "Sim" : "Não");
                              obj.push((moment(value.data_cadastro).isValid()) ? moment(value.data_cadastro).format('DD/MM/YYYY') : "");
                              
                              let btn = '<div class="btn-group">'+
                                  '<a href="'+base_url+'/general/products/view/'+value.codigo+'" class="btn btn-default">Ver</a>'+
                                  '<button type="button" class="btn btn-default dropdown-toggle dropdown-icon" data-toggle="dropdown" data-display="static" aria-expanded="false">'+
                                    '<span class="sr-only">Toggle Dropdown</span>'+
                                  '</button>'+
                                  '<div class="dropdown-menu dropdown-menu-right" role="menu">'+
                                  '<a class="dropdown-item" href="'+base_url+'/general/products/edit_simple/'+value.codigo+'">Editar</a>';
                              if(value.grade != 0)
                                    btn += '<a class="dropdown-item" href="'+base_url+'/general/products/edit_configurable/'+value.grade+'">Grade</a>';
                              btn += '<a class="dropdown-item" href="'+base_url+'/general/products/integrations/'+value.codigo+'/simple">Integrações</a>';
                              btn += '</div>'+
                                '</div>';
                              obj.push(btn);
                              objs.push(obj);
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
      return '<table id="datatable" class="table table-striped align-middle" style="width: 100%;">'+
            '<thead>'+
                  '<tr>'+
                        '<th style="width: 30px;"></th>'+
                        '<th style="width: 70px;">Cód.</th>'+
                        '<th style="width: 50px;">Foto</th>'+
                        '<th>Descrição</th>'+
                        '<th>Marca</th>'+
                        '<th>Cód. Barra</th>'+
                        '<th>Ident. 1</th>'+
                        '<th style="width: 80px;">Estoque</th>'+
                        '<th style="width: 90px;">Preço</th>'+
                        '<th>Ident. 2</th>'+
                        '<th>Ativo</th>'+
                        '<th>Data Cadastro</th>'+
                        '<th style="width: 90px;">Ações</th>'+
                  '</tr>'+
            '</thead>'+
            '<tbody style="cursor: pointer;"></tbody>'+
      '</table>';
}

function get_html_modal() {
      return '<div class="modal fade" id="modal-dt-products" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel" aria-hidden="true">'+
        '<div class="modal-dialog modal-xl" role="document">'+
          '<div class="modal-content">'+
            '<div class="modal-header">'+
              '<h5 class="modal-title">Produto</h5>'+
              '<button type="button" class="close" data-dismiss="modal" aria-label="Close">'+
                '<span aria-hidden="true">&times;</span>'+
              '</button>'+
            '</div>'+
            '<div class="modal-body">'+
              '<table id="datatable" class="table table-striped" style="cursor:pointer">'+
                '<thead>'+
                  '<tr>'+
                        '<th>Cód.</th>'+
                        '<th>Descrição</th>'+
                        '<th>Ativo</th>'+
                        '<th>Data Cadastro</th>'+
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
      /* gerando html para listagem em tela */
      if(is_modal == false) {
            var html = get_html_list();
      } 
      /* gerando html para listagem em modal */
      else {
            var html = get_html_modal();
      }
      return html;
}


function datatable(is_modal = false) {

      /* gerando parâmetros para listagem em tela */
      if(is_modal == false) {
            var params = get_params_list();
      } 
      /* gerando parâmetros para listagem em modal */
      else {
            var params = get_params_modal();
      }

      return $("#datatable").DataTable(params);
};

export { datatable_html, datatable };
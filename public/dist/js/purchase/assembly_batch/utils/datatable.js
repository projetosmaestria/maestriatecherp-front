import { api_get } from "../../../helpers/api/get.js";
import { api_put } from "../../../helpers/api/put.js";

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
                  { "responsivePriority": 4, "targets": 3 },
                  { "responsivePriority": 5, "targets": 4 },
                  { "responsivePriority": 6, "targets": 5 },
                  { "responsivePriority": 7, "targets": 6 },
                  { "responsivePriority": 8, "targets": 7 },
                  { "responsivePriority": 9, "targets": 8 },
            ],
            "lengthMenu": [ [10, 25, 50], [10, 25, 50] ],
            "aaSorting": [ [0,'desc'] ],
            "ajax": async (data, callback) => {
                  var column_to_order = "";
                  if(data.order[0].column == 0)
                        column_to_order = "codigo";
                  if(data.order[0].column == 1)
                        column_to_order = "data_abertura";
                  if(data.order[0].column == 2)
                        column_to_order = "hora_abertura";
                  if(data.order[0].column == 3)
                        column_to_order = "data_fechamento";
                  if(data.order[0].column == 4)
                        column_to_order = "hora_fechamento";
                  if(data.order[0].column == 5)
                        column_to_order = "fatur_entrada";
                  if(data.order[0].column == 6)
                        column_to_order = "situacao";
                  if(data.order[0].column == 7)
                        column_to_order = "usuario";
                  if(data.order[0].column == 8)
                        column_to_order = "origem";

                  var params_get = { 
                        offset: data.start, 
                        limit: data.length, 
                        ordem: JSON.stringify([{campo : column_to_order, ordem : data.order[0].dir}]),
                        texto : data.search.value
                  };

                  api_get('/lote_montagem/', params_get).then(response => {
                        const objs = [];
                        
                        $.each(response.data, function (index, value) {
                              let obj = [];
                              obj.push(value.codigo);
                              obj.push((moment(value.data_abertura).isValid()) ? moment(value.data_cadastro).format('DD/MM/YYYY') : "");
                              obj.push(value.hora_abertura);
                              obj.push((moment(value.data_fechamento).isValid()) ? moment(value.data_cadastro).format('DD/MM/YYYY') : "");
                              obj.push(value.hora_fechamento);
                              obj.push(value.fatur_entrada);
                              obj.push(value.situacao);
                              obj.push(value.usuario.nome);
                              obj.push(value.origem);                              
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
                  { "responsivePriority": 9, "targets": 8 },              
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
                  if(data.order[0].column == 0)
                        column_to_order = "codigo";
                  if(data.order[0].column == 1)
                        column_to_order = "codigo";
                  if(data.order[0].column == 2)
                        column_to_order = "data_abertura";
                  if(data.order[0].column == 3)
                        column_to_order = "hora_abertura";
                  if(data.order[0].column == 4)
                        column_to_order = "data_fechamento";
                  if(data.order[0].column == 5)
                        column_to_order = "hora_fechamento";
                  if(data.order[0].column == 6)
                        column_to_order = "situacao";
                  if(data.order[0].column == 7)
                        column_to_order = "usuário";
                  if(data.order[0].column == 8)
                        column_to_order = "origem";
                  
                  var params_get = { 
                        offset: data.start, 
                        limit: data.length, 
                        ordem: JSON.stringify([{campo : column_to_order, ordem : data.order[0].dir}]),
                        texto : $("input[name=qtxt]").val(), 
                        data_inicial : (moment($("input[name=data_inicial]").val(), 'DD/MM/YYYY').isValid()) ? moment($("input[name=data_inicial]").val(), 'DD/MM/YYYY').format('YYYY-MM-DD') : "", 
                        data_final : (moment($("input[name=data_final]").val(), 'DD/MM/YYYY').isValid()) ? moment($("input[name=data_final]").val(), 'DD/MM/YYYY').format('YYYY-MM-DD') : ""
                  };

                  api_get('/lote_montagem/', params_get).then(response => {
                        console.log(response);
                        const objs = [];
                        
                        $.each(response.data, function (index, value) {
                              let obj = [];
                              obj.push(value.codigo);
                              obj.push(value.codigo);
                              obj.push((moment(value.data_abertura).isValid()) ? moment(value.data_abertura).format('DD/MM/YYYY') : "00/00/0000");
                              obj.push(value.hora_abertura);
                              obj.push((moment(value.data_fechamento).isValid()) ? moment(value.data_fechamento).format('DD/MM/YYYY') : "00/00/0000");
                              obj.push(value.hora_fechamento);
                              obj.push((value.situacao == "A") ? "Aberto" : "Fechado"); 
                              obj.push(value.usuario.nome);
                              obj.push(value.setor_estoque.nome);                 
                              obj.push('<div class="btn-group">'+
                                  '<a href="'+base_url+'/purchase/assembly_batch/view/'+value.codigo+'" class="btn btn-default">Ver</a>'+
                                  '<button type="button" class="btn btn-default dropdown-toggle dropdown-icon" data-toggle="dropdown" aria-expanded="false">'+
                                    '<span class="sr-only">Toggle Dropdown</span>'+
                                  '</button>'+
                                  '<div class="dropdown-menu" role="menu" style="">'+
                                    '<a class="dropdown-item" href="'+base_url+'/purchase/assembly_batch/edit/'+value.codigo+'">Editar</a>'+
                                    '<a class="dropdown-item" style="cursor: pointer;" onclick="FinalizarLote.call(this)">Finalizar Lote</a>'+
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
                        '<th>Data Abertura</th>'+
                        '<th>Hora Abetura</th>'+
                        '<th>Data Fechamento</th>'+
                        '<th>Hora Fechamento</th>'+
                        '<th>Situação</th>'+
                        '<th>Usuário</th>'+
                        '<th>Setor de Origem</th>'+
                        '<th>Ações</th>'+
                  '</tr>'+
            '</thead>'+
            '<tbody></tbody>'+
      '</table>';
}

function get_html_modal() {
      return '<div class="modal fade" id="modal-dt-groups" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel" aria-hidden="true">'+
        '<div class="modal-dialog modal-xl" role="document">'+
          '<div class="modal-content">'+
            '<div class="modal-header">'+
              '<h5 class="modal-title">Departamentos</h5>'+
              '<button type="button" class="close" data-dismiss="modal" aria-label="Close">'+
                '<span aria-hidden="true">&times;</span>'+
              '</button>'+
            '</div>'+
            '<div class="modal-body">'+
              '<table id="datatable" class="table table-striped" style="cursor:pointer">'+
                '<thead>'+
                  '<tr>'+
                        '<th>Cód.</th>'+
                        '<th>Descricação</th>'+                        
                        '<th>Data de Cadastro</th>'+
                        '<th>Ativo</th>'+
                        '<th>Cor</th>'+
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

async function FinalizarLote() {

    const row = $(this).closest('tr');
    const codigoLote = row.find('td:eq(1)').text();
    
    // Obter data e hora atual
    const now = new Date();
    const dataFechamento = now.toISOString().split('T')[0];
    const horaFechamento = now.toTimeString().split(' ')[0];
    
    const dadosAtualizacao = {
        data_fechamento: dataFechamento,
        hora_fechamento: horaFechamento,
        situacao: 'F'
    };
    
    try {
        const response = await api_put(`/lote_montagem/${codigoLote}`, JSON.stringify(dadosAtualizacao));
        console.log(response);
        
        Swal.fire({
            icon: 'success',
            title: 'Sucesso',
            text: 'Lote finalizado com sucesso!',
            timer: 2000,
            showConfirmButton: false
        });

        $('#datatable').DataTable().ajax.reload();
        
    } catch (error) {
        console.error('Erro ao finalizar lote:', error);
        
        Swal.fire({
            icon: 'error',
            title: 'Erro',
            text: 'Ocorreu um erro ao finalizar o lote. Por favor, tente novamente.',
            timer: 2000,
            showConfirmButton: false
        });
    }
}

window.FinalizarLote = FinalizarLote;

export { datatable_html, datatable };
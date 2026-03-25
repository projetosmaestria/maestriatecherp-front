import { api_get } from "../../../helpers/api/get.js";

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
            "columnDefs": [
                  { "responsivePriority": 1, "targets": 0 },
                  { "responsivePriority": 2, "targets": 1 },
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
                  };

                  api_get('/tipo_os/', params_get).then(response => {
                        const objs = [];
                        
                        $.each(response.data, function (index, value) {
                              let obj = [];
                              obj.push(value.codigo);
                              obj.push(value.descricao);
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
                        column_to_order = "id";
                  if(data.order[0].column == 1)
                        column_to_order = "id";
                  if(data.order[0].column == 2)
                        column_to_order = "filial";
                  if(data.order[0].column == 3)
                        column_to_order = "código";
                  if(data.order[0].column == 4)
                        column_to_order = "nome";
                  if(data.order[0].column == 5)
                        column_to_order = "natureza";
                  if(data.order[0].column == 6)
                        column_to_order = "ent_sai";
                  if(data.order[0].column == 7)
                        column_to_order = "tipo";
                  if(data.order[0].column == 9)
                        column_to_order = "gera_credito";
                  if(data.order[0].column == 9)
                        column_to_order = "carac_credito";
                  if(data.order[0].column == 10)
                        column_to_order = "ativa";
                  
                  var params_get = { 
                        offset: data.start, 
                        limit: data.length, 
                        ordem: JSON.stringify([{campo : column_to_order, ordem : data.order[0].dir}]),
                        texto : $("input[name=qtxt]").val(), 
                  };

                  api_get('/transacoes/', params_get).then(response => {
                        const objs = [];
                        
                        $.each(response.data, function (index, value) {
                              let obj = [];
                              obj.push(value.id);
                              obj.push(value.id);
                              obj.push(value.filial);
                              obj.push(value.codigo);
                              obj.push(value.nome);
                              obj.push(value.natureza);
                              obj.push(value.ent_sai);
                              
                              //campo TIPO
                              let tipoTraduzido = "";
                              switch(value.tipo) {
                                    case 'L': tipoTraduzido = "Complemento"; break;
                                    case 'C': tipoTraduzido = "Compra/Aquisição"; break;
                                    case 'H': tipoTraduzido = "Conhecimento de Transporte"; break;
                                    case 'D': tipoTraduzido = "Devolução"; break;
                                    case 'O': tipoTraduzido = "Outras Entradas/Saídas"; break;
                                    case 'T': tipoTraduzido = "Transferência"; break;
                                    case 'V': tipoTraduzido = "Venda/Prestação de Serviços"; break;
                                    case 'P': tipoTraduzido = "Permuta"; break;
                                    default: tipoTraduzido = value.tipo;
                              }
                              obj.push(tipoTraduzido);
                              
                              //campo GERA_CREDITO
                              let geraCreditoTraduzido = "";
                              switch(value.gera_credito) {
                                    case 'CREDITO': geraCreditoTraduzido = "Crédito"; break;
                                    case 'DEBITO': geraCreditoTraduzido = "Débito"; break;
                                    case 'NAO_GERAR': geraCreditoTraduzido = "Não Gerar"; break;
                                    case 'CONTA_RECEBER': geraCreditoTraduzido = "Conta a Receber"; break;
                                    case 'CONTA_PAGAR': geraCreditoTraduzido = "Conta a Pagar"; break;
                                    default: geraCreditoTraduzido = value.gera_credito;
                              }
                              obj.push(geraCreditoTraduzido);
                              
                              //campo CARAC_CREDITO
                              let caracCreditoTraduzido = "";
                              switch(value.carac_credito) {
                                    case 'N': caracCreditoTraduzido = "Normal"; break;
                                    case 'E': caracCreditoTraduzido = "Especial"; break;
                                    default: caracCreditoTraduzido = value.carac_credito;
                              }
                              obj.push(caracCreditoTraduzido);
                              
                              // Campo ATIVA
                              obj.push((value.ativa == "S") ? "Sim" : "Não");
                              
                              obj.push('<div class="btn-group">'+
                                  '<a href="'+base_url+'/general/transactions/edit/'+value.id+'" class="btn btn-default">Editar</a>'+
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
      };
      return params;
}

function get_html_list() {
      return '<table id="datatable" class="table table-striped">'+
            '<thead>'+
                  '<tr>'+
                        '<th></th>'+
                        '<th>ID</th>'+
                        '<th>Filial</th>'+
                        '<th>Cód.</th>'+
                        '<th>Nome</th>'+
                        '<th>Nat. Operação</th>'+
                        '<th>Ent/Sai</th>'+
                        '<th>Tipo Transação</th>'+
                        '<th>Gera Crédito?</th>'+
                        '<th>Tipo Créd.</th>'+
                        '<th>Ativo</th>'+
                        '<th>Ações</th>'+
                  '</tr>'+
            '</thead>'+
            '<tbody></tbody>'+
      '</table>';
}

function get_html_modal() {
      return '<div class="modal fade" id="modal-dt-transacoes" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel" aria-hidden="true">'+
        '<div class="modal-dialog modal-xl" role="document">'+
          '<div class="modal-content">'+
            '<div class="modal-header">'+
              '<h5 class="modal-title">Transações</h5>'+
              '<button type="button" class="close" data-dismiss="modal" aria-label="Close">'+
                '<span aria-hidden="true">&times;</span>'+
              '</button>'+
            '</div>'+
            '<div class="modal-body">'+
              '<table id="datatable" class="table table-striped" style="cursor:pointer">'+
                '<thead>'+
                  '<tr>'+
                        '<th>ID</th>'+
                        '<th>Cód.</th>'+
                        '<th>Filial</th>'+
                        '<th>Cód.</th>'+
                        '<th>Nome</th>'+
                        '<th>Nat. Operação</th>'+
                        '<th>Ent/Sai</th>'+
                        '<th>Tipo Transação</th>'+
                        '<th>Gera Crédito?</th>'+
                        '<th>Tipo Créd.</th>'+
                        '<th>Ativo</th>'+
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


function datatable(is_modal = false, id = "#datatable") {

      /* gerando parâmetros para listagem em tela */
      if(is_modal == false) {
            var params = get_params_list();
      } 
      /* gerando parâmetros para listagem em modal */
      else {
            var params = get_params_modal(id);
      }

      return $(id).DataTable(params);
};

export { datatable_html, datatable };
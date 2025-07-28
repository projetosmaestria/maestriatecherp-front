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
                  { "responsivePriority": 4, "targets": 3 },
                  { "responsivePriority": 5, "targets": 4 },
                  { "responsivePriority": 6, "targets": 5 },
                  { "responsivePriority": 7, "targets": 6 },
                  { "responsivePriority": 8, "targets": 7 },
                  { "responsivePriority": 9, "targets": 8 },
                  { "responsivePriority": 10, "targets": 9 },
            ],
            "lengthMenu": [ [10, 25, 50], [10, 25, 50] ],
            "aaSorting": [ [0,'desc'] ],
            "ajax": async (data, callback) => {
                  var column_to_order = "";
                  if(data.order[0].column == 0)
                        column_to_order = "filial";
                  if(data.order[0].column == 1)
                        column_to_order = "serie";
                  if(data.order[0].column == 2)
                        column_to_order = "numero_nf";
                  if(data.order[0].column == 3)
                        column_to_order = "dt_saida_entrada";
                  if(data.order[0].column == 4)
                        column_to_order = "codigo_cli_for";
                  if(data.order[0].column == 5)
                        column_to_order = "total_produtos";
                  if(data.order[0].column == 6)
                        column_to_order = "total_servicos";
                  if(data.order[0].column == 7)
                        column_to_order = "desc_prod";
                  if(data.order[0].column == 8)
                        column_to_order = "desc_serv";
                  if(data.order[0].column == 9)
                        column_to_order = "total_nf";

                  var params_get = { 
                        offset: data.start, 
                        limit: data.length, 
                        ordem: JSON.stringify([{campo : column_to_order, ordem : data.order[0].dir}]),
                        texto : data.search.value
                  };


                  api_get('/faturamentos/', params_get).then(response => {
                        const objs = [];
                        
                        $.each(response.data, function (index, value) {
                              let obj = [];
                              obj.push(value.filial);
                              obj.push(value.serie);
                              obj.push(value.numero_nf);
                              obj.push((moment(value.dt_saida_entrada).isValid()) ? moment(value.dt_saida_entrada).format('DD/MM/YYYY') : "");
                              let nomeCliFor = '';
                              if (value.cli_for === 'C' && value.cliente) {
                                  nomeCliFor = value.cliente.nome || value.codigo_cli_for;
                              } else if (value.cli_for === 'F' && value.fornecedor) {
                                  nomeCliFor = value.fornecedor.razao_social || value.codigo_cli_for;
                              } else {
                                  nomeCliFor = value.codigo_cli_for;
                              }
                              obj.push(nomeCliFor);
                              obj.push('R$ ' + value.total_produtos.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }));
                              obj.push('R$ ' + value.total_servicos.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }));
                              obj.push(value.desc_prod);
                              obj.push(value.desc_serv);
                              obj.push('R$ ' + value.total_nf.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }));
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
                  { "responsivePriority": 4, "targets": 3 },
                  { "responsivePriority": 5, "targets": 4 },
                  { "responsivePriority": 6, "targets": 5 },
                  { "responsivePriority": 7, "targets": 6 },
                  { "responsivePriority": 8, "targets": 7 },
                  { "responsivePriority": 9, "targets": 8 },
                  { "responsivePriority": 10, "targets": 9 },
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
                        column_to_order = "filial";
                  if(data.order[0].column == 2)
                        column_to_order = "serie";
                  if(data.order[0].column == 3)
                        column_to_order = "numero_nf";
                  if(data.order[0].column == 4)
                        column_to_order = "dt_saida_entrada";
                  if(data.order[0].column == 5)
                        column_to_order = "codigo_cli_for";
                  if(data.order[0].column == 6)
                        column_to_order = "total_produtos";
                  if(data.order[0].column == 7)
                        column_to_order = "total_servicos";
                  if(data.order[0].column == 8)
                        column_to_order = "desc_prod";
                  if(data.order[0].column == 9)
                        column_to_order = "desc_serv";
                  if(data.order[0].column == 10)
                        column_to_order = "total_nf";
                  if(data.order[0].column == 11)
                        column_to_order = "situacao_nfe";
                  
                  var filial = $('select[name="filial"]').val();
                  var serie = $('select[name="serie"]').val();
                  var cli_for = $('input[name="cli_for"]').val();
                  var situacao_nfe = $('select[name="situacao_nfe"]').val();
                  var data_inicial = $('input[name="data_inicial"]').val();
                  var data_final = $('input[name="data_final"]').val();
                  var qtxt = $('input[name="qtxt"]').val();
                  
                  var params_get = { 
                  offset: data.start, 
                  limit: data.length, 
                  ordem: JSON.stringify([{campo : column_to_order, ordem : data.order[0].dir}]),
                  texto: qtxt || data.search.value,
                  filial: filial,
                  serie: serie,
                  cli_for: cli_for,
                  situacao_nfe: situacao_nfe,
                  data_inicial: data_inicial,
                  data_final: data_final
                  };


                  api_get('/faturamentos/', params_get).then(response => {
                        console.log(response);
                        const objs = [];

                        $.each(response.data, function (index, value) {
                              let obj = [];

                               let rowClass = '';

                              obj.push(value.codigo);
                              obj.push(value.filial);
                              obj.push(value.serie.nome);
                              obj.push(value.numero_nf);
                              obj.push((moment(value.dt_saida_entrada).isValid()) ? moment(value.dt_saida_entrada).format('DD/MM/YYYY') : "");
                              let nomeCliFor = '';
                              if (value.cli_for === 'C' && value.cliente) {
                                  nomeCliFor = value.cliente.nome || value.codigo_cli_for;
                              } else if (value.cli_for === 'F' && value.fornecedor) {
                                  nomeCliFor = value.fornecedor.razao_social || value.codigo_cli_for;
                              } else {
                                  nomeCliFor = value.codigo_cli_for;
                              }
                              obj.push(nomeCliFor); 
                              obj.push('R$ ' + value.total_produtos.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }));
                              obj.push('R$ ' + value.total_servicos.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }));
                              obj.push('R$ ' + value.desc_prod.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }));
                              obj.push('R$ ' + value.desc_serv.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }));
                              obj.push('R$ ' + value.total_nf.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }));

                              // Adicionando a coluna de situação com o badge colorido
                              let situacaoText = '';
                              let badgeClass = '';
                              
                              switch(value.situacao_nfe) {
                                  case 'N':
                                      situacaoText = 'Não Transmitida';
                                      badgeClass = 'inherit';
                                      break;
                                  case 'T':
                                      situacaoText = 'Transmitida (Aguardando Receita)';
                                      badgeClass = '#A7F0F7';
                                      break;
                                  case 'R':
                                      situacaoText = 'Rejeitada';
                                      badgeClass = '#D3D3D3';
                                      break;
                                  case 'P':
                                      situacaoText = 'Pendente de Transmissão';
                                      badgeClass = '#FFFFCC';
                                      break;
                                  case 'A':
                                      situacaoText = 'Autorizada';
                                      badgeClass = '#C8E6C9';
                                      break;
                                  case 'D':
                                      situacaoText = 'Denegada';
                                      badgeClass = '#9E6D79';
                                      break;
                                  case 'C':
                                      situacaoText = 'Cancelada';
                                      badgeClass = '#FFCDD2';
                                      break;
                                  default:
                                      situacaoText = value.situacao_nfe;
                                      badgeClass = 'inherit';
                              }
                              
                              obj.push('<span class="badge" style="background-color: ' + badgeClass + '">' + situacaoText + '</span>');

                              objs.push(obj);
                              
                              let btn = '<div class="btn-group">'+
                                  '<a href="'+base_url+'/financial/billings/view/'+value.codigo+'" class="btn btn-default">Ver</a>'+
                                  '<button type="button" class="btn btn-default dropdown-toggle dropdown-icon" data-toggle="dropdown" aria-expanded="false">'+
                                    '<span class="sr-only">Toggle Dropdown</span>'+
                                  '</button>'+
                                  '<div class="dropdown-menu" role="menu" style="">';

                              if(value.situacao_nfe == "N") {
                                    btn += '<a class="dropdown-item btn-transmitir-lista" href="javascript:void(0);" data-id="'+value.codigo+'" data-toggle="modal" data-target="#modal-transmitir">Transmitir</a>';
                              }

                              btn += '</div>'+
                                    '</div>';
                              
                              obj.DT_RowClass = rowClass;
                              obj.push(btn);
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
      return '<table id="datatable-faturamentos" class="table table-striped">'+
            '<thead>'+
                  '<tr>'+
                        '<th></th>'+
                        '<th>Emp.</th>'+
                        '<th>Série</th>'+
                        '<th>Faturamento</th>'+
                        '<th>Entr./Saída</th>'+
                        '<th>Cliente/Fornecedor</th>'+
                        '<th>Produtos</th>'+
                        '<th>Serviços</th>'+
                        '<th>Desc. de Prod.</th>'+
                        '<th>Desc. de Serv.</th>'+
                        '<th>Total</th>'+
                        '<th>Situação</th>'+
                        '<th>Ações</th>'+
                  '</tr>'+
            '</thead>'+
            '<tbody></tbody>'+
      '</table>';
}

function get_html_modal() {
      return '<div class="modal fade" id="modal-dt-faturamentos" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel" aria-hidden="true">'+
        '<div class="modal-dialog modal-xl" role="document">'+
          '<div class="modal-content">'+
            '<div class="modal-header">'+
              '<h5 class="modal-title">Faturamentos</h5>'+
              '<button type="button" class="close" data-dismiss="modal" aria-label="Close">'+
                '<span aria-hidden="true">&times;</span>'+
              '</button>'+
            '</div>'+
            '<div class="modal-body">'+
              '<table id="datatable-faturamentos" class="table table-striped" style="cursor:pointer">'+
                '<thead>'+
                  '<tr>'+
                        '<th>Emp.</th>'+
                        '<th>Série</th>'+
                        '<th>Faturamento</th>'+
                        '<th>Entr./Saída</th>'+
                        '<th>Cliente/Fornecedor</th>'+
                        '<th>Produtos</th>'+
                        '<th>Serviços</th>'+
                        '<th>Desc. de Prod.</th>'+
                        '<th>Desc. de Serv.</th>'+
                        '<th>Total</th>'+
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

function datatable_html_faturamentos(is_modal = false) {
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


function datatable_faturamentos(is_modal = false) {

      /* gerando parâmetros para listagem em tela */
      if(is_modal == false) {
            var params = get_params_list();
      } 
      /* gerando parâmetros para listagem em modal */
      else {
            var params = get_params_modal();
      }

      return $("#datatable-faturamentos").DataTable(params);
};

export { datatable_html_faturamentos, datatable_faturamentos };
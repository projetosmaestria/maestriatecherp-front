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
                  { "responsivePriority": 6, "targets": 5 },
                  { "responsivePriority": 7, "targets": 6 },
                  { "responsivePriority": 8, "targets": 7 },
                  { "responsivePriority": 9, "targets": 8 },
                  { "responsivePriority": 10, "targets": 9 },
                  { "responsivePriority": 11, "targets": 10 },
                  { "responsivePriority": 12, "targets": 11 },
            ],
            "lengthMenu": [ [10, 25, 50], [10, 25, 50] ],
            "aaSorting": [ [0,'desc'] ],
            "ajax": async (data, callback) => {
                  var column_to_order = "";
                  if(data.order[0].column == 0)
                        column_to_order = "codigo";
                  if(data.order[0].column == 1)
                        column_to_order = "codigo";
                  if(data.order[0].column == 2)
                        column_to_order = "id_interna";
                  if(data.order[0].column == 3)
                        column_to_order = "data";
                  if(data.order[0].column == 4)
                        column_to_order = "cliente";
                  if(data.order[0].column == 5)
                        column_to_order = "vendedor";
                  if(data.order[0].column == 6)
                        column_to_order = "total_produtos"
                  if(data.order[0].column == 7)
                        column_to_order = "total_servico"
                  if(data.order[0].column == 8)
                        column_to_order = "desconto_produto"
                  if(data.order[0].column == 9)
                        column_to_order = "total_geral"
                  if(data.order[0].column == 10)
                        column_to_order = "situacao"
                  if(data.order[0].column == 11)
                        column_to_order = "status"

                  var params_get = { 
                        offset: data.start, 
                        limit: data.length, 
                        ordem: JSON.stringify([{campo : column_to_order, ordem : data.order[0].dir}]),
                        texto : data.search.value
                  };

                  api_get('/pedido/', params_get).then(response => {
                        console.log(response);
                        const objs = [];
                        
                        $.each(response.data, function (index, value) {
                              let obj = [];
                              obj.push(value.codigo);
                              obj.push(value.codigo);
                              obj.push(value.id_interna);
                              obj.push((moment(value.data_cadastro).isValid()) ? moment(value.data_cadastro).format('DD/MM/YYYY') : "");
                              obj.push(value.cliente.nome);
                              obj.push(value.vendedor.nome);
                              obj.push('R$ ' + value.total_produtos.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }));
                              obj.push('R$ ' + value.total_servico.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }));
                              obj.push('R$ ' + value.desconto_produto.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }));
                              obj.push('R$ ' + value.total_geral.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }));
                              var txt_situacao = StatusPedidoExtenso(value.situacao, value.tipo);
                              var class_situacao = "badge-secondary"; 
                              if(txt_situacao == "Em andamento") {
                              class_situacao = "badge-primary"; 
                              } else if(txt_situacao == "Orçamento") {
                              class_situacao = "badge-info";
                              } else if(txt_situacao == "Ordem de Serviço") {
                              class_situacao = "badge-primary";
                              }// } else if(txt_situacao == "Aprovado Parcial")
                              //     class_situacao = "badge-success";
                              else if(txt_situacao == "Aprovado Integral")
                              class_situacao = "badge-success";
                              else if(txt_situacao == "Faturado Parcial")
                              class_situacao = "badge-info"; 
                              else if(txt_situacao == "Faturado")
                              class_situacao = "badge-warning-light";
                              else if(txt_situacao == "Cancelado")
                              class_situacao = "badge-danger"; 
                              });
                              obj.push('<span class="badge ' + class_situacao + '">' + txt_situacao + '</span>');
                              obj.push(value.status.cor);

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
                  { "responsivePriority": 3, "targets": 2},
                  { "responsivePriority": 4, "targets": 3 },
                  { "responsivePriority": 5, "targets": 4 },
                  { "responsivePriority": 6, "targets": 5 },
                  { "responsivePriority": 7, "targets": 6 },
                  { "responsivePriority": 8, "targets": 7 },
                  { "responsivePriority": 9, "targets": 8 },
                  { "responsivePriority": 10, "targets": 9 },
                  { "responsivePriority": 11, "targets": 10 },
                  { "responsivePriority": 12, "targets": 11 },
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
                        column_to_order = "id_interna";
                  if(data.order[0].column == 3)
                        column_to_order = "data";
                  if(data.order[0].column == 4)
                        column_to_order = "cliente";
                  if(data.order[0].column == 5)
                        column_to_order = "vendedor"
                  if(data.order[0].column == 6)
                        column_to_order = "total_produtos"
                  if(data.order[0].column == 7)
                        column_to_order = "total_servico"
                  if(data.order[0].column == 8)
                        column_to_order = "desconto_produto"
                  if(data.order[0].column == 9)
                        column_to_order = "total_geral"
                  if(data.order[0].column == 10)
                        column_to_order = "situacao"
                  if(data.order[0].column == 11)
                        column_to_order = "status"
                  
                  var params_get = { 
                        offset: data.start, 
                        limit: data.length, 
                        ordem: JSON.stringify([{campo : column_to_order, ordem : data.order[0].dir}]),
                        texto : $("input[name=qtxt]").val(),
                        
                  };

                  function bgrToHex(decimalColor) {
                        if (!decimalColor || decimalColor === 0) return "#FFFFFF";
                        let b = (decimalColor >> 16) & 0xFF;
                        let g = (decimalColor >> 8) & 0xFF;
                        let r = decimalColor & 0xFF;
                        return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
                  }

                  api_get('/pedido/', params_get).then(response => {
                        console.log(response);
                        const objs = [];
                        
                        $.each(response.data, function (index, value) {
                              let obj = [];
                              obj.push(value.codigo);
                              obj.push(value.codigo);
                              obj.push(value.id_interna);
                              obj.push((moment(value.data_cadastro).isValid()) ? moment(value.data_cadastro).format('DD/MM/YYYY') : "");
                              obj.push(value.cliente.nome);
                              obj.push(value.vendedor.nome);
                              obj.push('R$ ' + value.total_produtos.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }));
                              obj.push('R$ ' + value.total_servico.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }));
                              obj.push('R$ ' + value.desconto_produto.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }));
                              obj.push('R$ ' + value.total_geral.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }));

                              var txt_situacao = StatusPedidoExtenso(value.situacao, value.tipo);
                              var class_situacao = "badge-secondary"; 
                              if(txt_situacao == "Em andamento") {
                              class_situacao = "badge-primary"; 
                              } else if(txt_situacao == "Orçamento") {
                              class_situacao = "badge-info";
                              } else if(txt_situacao == "Ordem de Serviço") {
                              class_situacao = "badge-primary";
                              }// } else if(txt_situacao == "Aprovado Parcial")
                              //     class_situacao = "badge-success";
                              else if(txt_situacao == "Aprovado Integral")
                              class_situacao = "badge-success";
                              else if(txt_situacao == "Faturado Parcial")
                              class_situacao = "badge-info"; 
                              else if(txt_situacao == "Faturado")
                              class_situacao = "badge-warning-light";
                              else if(txt_situacao == "Cancelado")
                              class_situacao = "badge-danger"; 
                              obj.push('<span class="badge ' + class_situacao + '">' + txt_situacao + '</span>');
                              let hexColor = bgrToHex(parseInt(value.status.cor));
                              let colorBox = '<div style="width: 100px; height: 20px; background-color: ' + hexColor + '; border: 1px solid #000;"></div>';
                              obj.push(colorBox);

                              let btn = '<div class="btn-group">'+
                                  '<a href="'+base_url+'/sales/details/'+value.codigo+'" class="btn btn-default">Ver</a>'+
                                  '<button type="button" class="btn btn-default dropdown-toggle dropdown-icon" data-toggle="dropdown" aria-expanded="false">'+
                                    '<span class="sr-only">Toggle Dropdown</span>'+
                                  '</button>'+
                                  '<div class="dropdown-menu" role="menu" style="">'+
                                  '<a class="dropdown-item" href="/sales/tag/' + value.codigo + '" target="_blank">Etiqueta</a>'+
                                  '<a class="dropdown-item" href="javascript:void(0);" data-toggle="modal" data-target="#printModal" data-id="' + value.codigo + '">Imprimir</a>'+
                                  '<a class="dropdown-item" href="javascript:void(0);" data-toggle="modal" data-id="' + value.codigo + '" data-target="#modalStatus">Status</a>';+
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
      return '<table id="datatable-sales" class="table table-striped">'+
            '<thead>'+
                  '<tr>'+
                        '<th></th>'+
                        '<th>Cód.</th>'+
                        '<th>Cód. Interno</th>'+
                        '<th>Data</th>'+
                        '<th>Cliente</th>'+
                        '<th>Vendedor</th>'+
                        '<th>Produtos</th>'+
                        '<th>Serviços</th>'+
                        '<th>Descontos</th>'+
                        '<th>Total Geral</th>'+
                        '<th>Situação</th>'+
                        '<th>Status</th>'+
                        '<th>Ações</th>'+
                  '</tr>'+
            '</thead>'+
            '<tbody style="cursor: pointer;"></tbody>'+
      '</table>';
}

function get_html_modal() {
      return '<div class="modal fade" id="modal-dt-sales" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel" aria-hidden="true">'+
        '<div class="modal-dialog modal-xl" role="document">'+
          '<div class="modal-content">'+
            '<div class="modal-header">'+
              '<h5 class="modal-title">Status</h5>'+
              '<button type="button" class="close" data-dismiss="modal" aria-label="Close">'+
                '<span aria-hidden="true">&times;</span>'+
              '</button>'+
            '</div>'+
            '<div class="modal-body">'+
              '<table id="datatable" class="table table-striped" style="cursor:pointer">'+
                '<thead>'+
                  '<tr>'+
                        '<th></th>'+
                        '<th>Cód.</th>'+
                        '<th>Cód. Interno</th>'+
                        '<th>Data</th>'+
                        '<th>Cliente</th>'+
                        '<th>Vendedor</th>'+
                        '<th>Produtos</th>'+
                        '<th>Serviços</th>'+
                        '<th>Descontos</th>'+
                        '<th>Total Geral</th>'+
                        '<th>Situação</th>'+
                        '<th>Status</th>'+
                  '</tr>'+
                '</thead>'+
                '<tbody style="cursor: pointer;></tbody>'+
              '</table>'+
            '</div>'+
            '<div class="modal-footer">'+
              '<button type="button" class="btn btn-default" data-dismiss="modal">Fechar</button>'+
            '</div>'+
          '</div>'+
        '</div>'+
      '</div>';
}

function datatable_html_sales(is_modal = false) {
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


function datatable_sales(is_modal = false) {

      /* gerando parâmetros para listagem em tela */
      if(is_modal == false) {
            var params = get_params_list();
      } 
      /* gerando parâmetros para listagem em modal */
      else {
            var params = get_params_modal();
      }

      return $("#datatable-sales").DataTable(params);
};

function StatusPedidoExtenso(index, tipo) {
      switch(index) {
          case 'AI': return 'Aprovado Integral';
          case 'EA': 
              // Verificando o tipo do pedido
              if(tipo === "1") {
                  return 'Orçamento';
              } else if(tipo === "3") {
                  return 'Ordem de Serviço';
              }
              return '';
          // case 'AP': return 'Aprovado Parcial';
          case 'RE': return 'Reprovado';
          case 'FI': return 'Faturado';
          case 'FP': return 'Faturado Parcial';
          case 'BM': return 'Baixa Manual';
          case 'CA': return 'Cancelado';
          default: return 'Status Desconhecido';
      }
  };

  $('#printModal').on('shown.bs.modal', function (e) {
      var sale_id = $(e.relatedTarget).data('id');
      api_get('/pedido/imprimir/configuracao').then(response => {
          $('.overlay').hide()
          if(response.configuracoes) {
              var html = '';
              $.each(response.configuracoes, function (index, value) {
                  if(value.tipo_documento == "PV") {
                      html += '<div class="form-check">'+
                          '<input class="form-check-input" type="radio" name="imprimir_config" id="imprimir_config-'+value.id+'" value="'+value.id+'"';
                      if(value.padrao == 'X')
                          html += ' checked';    
                      html += '><label class="form-check-label" for="imprimir_config-'+value.id+'">'+
                              value.descricao+
                          '</label>'+
                        '</div>';
                  }
              });
              $('#sale_id').val(sale_id);
              $('#printModal .modal-body').html(html);
          }
      })
  })

  $('#printModal').on('hidden.bs.modal', function (e) {
      $('.overlay').show()
      $('#printModal .modal-body').html('')
  });

export { datatable_html_sales, datatable_sales };
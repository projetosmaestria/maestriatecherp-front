import { api_get } from "../../../helpers/api/get.js";

function formatarMoeda(valor) {
      const num = parseFloat(valor) || 0;
      return 'R$ ' + num.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function StatusPedidoExtenso(index, tipo) {
      switch(index) {
          case 'AI': return 'Pedido';
          case 'EA': 
              if(tipo === "1") {
                  return 'Orçamento';
              } else if(tipo === "3") {
                  return 'Ordem de Serviço';
              }
              return 'Orçamento';
          case 'AP': return 'Aprovado Parcial';
          case 'RE': return 'Reprovado';
          case 'FI': return 'Faturado';
          case 'FP': return 'Faturado Parcial';
          case 'BM': return 'Baixa Manual';
          case 'CA': return 'Cancelado';
          default: return 'Orçamento';
      }
}

function bgrToHex(decimalColor) {
      let b = (decimalColor >> 16) & 0xFF;
      let g = (decimalColor >> 8) & 0xFF;
      let r = decimalColor & 0xFF;
      return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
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
                  var column_to_order = "codigo";
                  if(data.order && data.order.length > 0) {
                        if(data.order[0].column == 0 || data.order[0].column == 1)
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
                              column_to_order = "total_produtos";
                        if(data.order[0].column == 7)
                              column_to_order = "total_servico";
                        if(data.order[0].column == 8)
                              column_to_order = "desconto_produto";
                        if(data.order[0].column == 9)
                              column_to_order = "total_geral";
                        if(data.order[0].column == 10)
                              column_to_order = "situacao";
                        if(data.order[0].column == 11)
                              column_to_order = "status";
                  }

                  let dataIniVal = $("input[name=data_inicial]").val();
                  let dataFimVal = $("input[name=data_final]").val();
                  let statusSelecionados = $("#status_filtro").val();

                  let dataInicial = (dataIniVal && moment(dataIniVal, 'DD/MM/YYYY').isValid()) ? moment(dataIniVal, 'DD/MM/YYYY').format('YYYY-MM-DD') : "";
                  let dataFinal = (dataFimVal && moment(dataFimVal, 'DD/MM/YYYY').isValid()) ? moment(dataFimVal, 'DD/MM/YYYY').format('YYYY-MM-DD') : "";

                  var params_get = { 
                        offset: data.start, 
                        limit: data.length, 
                        ordem: JSON.stringify([{campo : column_to_order, ordem : (data.order && data.order[0]) ? data.order[0].dir : 'desc'}]),
                        texto : $("input[name=qtxt]").val() || "",
                        codigo_pedido: $("#codigo_pedido").val() ? $("#codigo_pedido").val().trim() : "",
                        cliente_busca: $("#cliente_busca").val() ? $("#cliente_busca").val().trim() : "",
                        vendedor_busca: $("#vendedor_busca").val() ? $("#vendedor_busca").val().trim() : "",
                        valor_de: $("#valor_de").val() ? $("#valor_de").val().trim() : "",
                        valor_ate: $("#valor_ate").val() ? $("#valor_ate").val().trim() : "",
                        status: (Array.isArray(statusSelecionados) && statusSelecionados.length > 0) ? statusSelecionados.join(',') : (statusSelecionados || ""),
                        data_inicial: dataInicial,
                        data_final: dataFinal,
                        tela: 'quotes'
                  };

                  api_get('/pedido/', params_get).then(response => {
                        const objs = [];
                        
                        $.each(response.data, function (index, value) {
                              let obj = [];
                              obj.push(value.codigo);
                              obj.push(value.codigo);
                              obj.push(value.id_interna);
                              obj.push((moment(value.data_cadastro).isValid()) ? moment(value.data_cadastro).format('DD/MM/YYYY') : "");
                              obj.push(value.cliente ? value.cliente.nome : "");
                              obj.push(value.vendedor ? value.vendedor.nome : "");
                              obj.push(formatarMoeda(value.total_produtos));
                              obj.push(formatarMoeda(value.total_servico));
                              obj.push(formatarMoeda(value.desconto_produto));
                              obj.push(formatarMoeda(value.total_geral));
                              
                              var txt_situacao = StatusPedidoExtenso(value.situacao, value.tipo);
                              var class_situacao = "badge-info";
                              obj.push('<span class="badge ' + class_situacao + '">' + txt_situacao + '</span>');
                              
                              let cor = value.status?.cor;
                              let hexColor = (!cor || cor === 0) ? '#FFFFFF' : bgrToHex(parseInt(cor));
                              let colorBox = '<div style="width: 100px; height: 20px; background-color: ' + hexColor + '; border: 1px solid #000;"></div>';
                              obj.push(colorBox);

                              let pode_editar = response.pode_editar || false;
                              let btnEditar = pode_editar ? '<a class="dropdown-item" href="'+base_url+'/sales/details/'+value.codigo+'">Editar</a>' : '';

                              let btn = '<div class="btn-group">'+
                                    '<a href="'+base_url+'/sales/details_view/'+value.codigo+'" class="btn btn-default">Ver</a>'+
                                    '<button type="button" class="btn btn-default dropdown-toggle dropdown-icon" data-toggle="dropdown" data-boundary="window" aria-expanded="false">'+
                                    '<span class="sr-only">Toggle Dropdown</span>'+
                                    '</button>'+
                                    '<div class="dropdown-menu dropdown-menu-right" role="menu">'+
                                    btnEditar +
                                    '<a class="dropdown-item" href="/sales/tag/' + value.codigo + '" target="_blank">Etiqueta</a>'+
                                    '<a class="dropdown-item" href="javascript:void(0);" data-toggle="modal" data-target="#printModal" data-id="' + value.codigo + '">Imprimir</a>'+
                                    '<a class="dropdown-item" href="javascript:void(0);" data-toggle="modal" data-id="' + value.codigo + '" data-target="#modalStatus">Status</a>'+
                                    '</div>';
                              obj.push(btn);
                              obj.push(pode_editar ? 1 : 0);
                              obj.push(0); // pode_separar não se aplica a orçamentos
                              obj.push(value.situacao);
                              objs.push(obj);
                        });

                        var json_data = {
                              "draw"            : data.draw,  
                              "recordsTotal"    : response.total,  
                              "recordsFiltered" : response.total, 
                              "data"            : objs
                        };
                        
                        callback(json_data);
                  }).catch(err => {
                        console.error("Erro ao listar orçamentos:", err);
                        callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                  });
            }
      };
      return params;
}

function get_html_list() {
      return '<table id="datatable-quotes" class="table table-striped">'+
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

function datatable_html_quotes() {
      return get_html_list();
}

function datatable_quotes() {
      var params = get_params_list();
      return $("#datatable-quotes").DataTable(params);
}

export { datatable_html_quotes, datatable_quotes, StatusPedidoExtenso };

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
                  { "responsivePriority": 3, "targets": 2 },
                  { "responsivePriority": 4, "targets": 3 }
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
                        column_to_order = "nome";
                  if(data.order[0].column == 2)
                        column_to_order = "ativo";
                  if(data.order[0].column == 3)
                        column_to_order = "data_cadastro";

                  var params_get = { 
                        offset: data.start, 
                        limit: data.length, 
                        ordem: JSON.stringify([{campo : column_to_order, ordem : data.order[0].dir}]),
                        texto: data.search.value,
                        ativo: 'S'
                  };

                  api_get('/centro_custo/', params_get).then(response => {
                        const objs = [];
                        
                        $.each(response.data, function (index, value) {
                              let obj = [];
                              obj.push(value.codigo);
                              obj.push(value.nome);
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
                  { 
                        "responsivePriority": 1, 
                        "targets": 0, 
                        'checkboxes': {'selectRow': true}, 
                        'orderable': false,
                        'className': 'no-sort dt-checkboxes-cell'
                  },
                  { "responsivePriority": 2, "targets": 1 },
                  { "responsivePriority": 3, "targets": 2 },
                  { "responsivePriority": 4, "targets": 3 },
                  { "responsivePriority": 5, "targets": 4 },
                  { "responsivePriority": 6, "targets": 5 },
                  { "responsivePriority": 7, "targets": 6 },
                  { "responsivePriority": 8, "targets": 7 },
                  { "responsivePriority": 9, "targets": 8 },
                  { "responsivePriority": 10, "targets": 9 },
                  { 
                        "responsivePriority": 11, 
                        "targets": 10,
                        "orderable": false
                  },
                  { "responsivePriority": 12, "targets": 11 }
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
            "aaSorting": [ [3, 'asc'], [1, 'asc'] ],
            "ajax": async (data, callback) => {
                  var column_to_order = "DATA_MVTO";
                  var order_direction = "asc";
                  
                  // Se o usuário clicou para ordenar por outra coluna, respeita
                  if (data.order && data.order.length > 0) {
                        if(data.order[0].column == 1)
                              column_to_order = "CODIGO";
                        if(data.order[0].column == 2)
                              column_to_order = "DOCUMENTO";
                        if(data.order[0].column == 3)
                              column_to_order = "DATA_MVTO";
                        if(data.order[0].column == 4)
                              column_to_order = "DATA_CONCILIACAO_FULL";
                        if(data.order[0].column == 5)
                              column_to_order = "N_PLANO";
                        if(data.order[0].column == 6)
                              column_to_order = "N_CLI_FOR";
                        if(data.order[0].column == 7)
                              column_to_order = "N_PAGAR_RECEBER";
                        if(data.order[0].column == 8)
                              column_to_order = "VALOR"; // Entrada
                        if(data.order[0].column == 9)
                              column_to_order = "VALOR"; // Saída
                        
                        order_direction = data.order[0].dir;
                  }
                  
                  var params_get = { 
                    offset: data.start, 
                    limit: data.length, 
                    texto: $("input[name=qtxt]").val(),
                    conciliado: $('#conciliado').val() || 'N',
                    origem: $('#origem').val() || 'todas',
                    tipo: $('#tipo').val() || '',
                    data_inicial: $("input[name=data_inicial]").val() || '',
                    data_final: $("input[name=data_final]").val() || '',
                    conta_id: $('#conta_id').val() || '',
                    calcular_saldo_anterior: 'S',
                    ordem: JSON.stringify([{campo: column_to_order, ordem: order_direction}])
                  };

                  api_get('/conciliacoes/', params_get).then(response => {
                        const objs = [];
                        let saldoAcumulado = response.saldo_anterior || 0;
                        
                        // Atualizar saldo anterior no header se existir
                        if (response.saldo_anterior !== undefined) {
                              atualizarSaldoAnterior(response.saldo_anterior);
                        }
                        
                        $.each(response.data, function (index, value) {
                            let obj = [];
                            obj.push(value.CODIGO);
                            obj.push(value.CODIGO);
                            obj.push(value.DOCUMENTO || '');
                            obj.push(value.DATA_MVTO ? new Date(value.DATA_MVTO).toLocaleDateString('pt-BR') : '');
                            obj.push(value.CONCILIACAO_FORMATADA || '');
                            obj.push(value.N_PLANO || '');
                            obj.push(value.N_CLI_FOR || '');
                            obj.push(value.N_PAGAR_RECEBER || '');
                            
                            // Distribuir valores nas colunas corretas
                            let valor = parseFloat(value.VALOR) || 0;
                            if (value.CREDITO_DEBITO === 'C') {
                                // Entrada para crédito (coluna 8)
                                obj.push(valor.toLocaleString('pt-BR', {style: 'currency', currency: 'BRL'}));
                                // Saída (coluna 9)
                                obj.push('R$ 0,00');
                                // Atualizar saldo acumulado para entrada
                                saldoAcumulado += valor;
                            } else if (value.CREDITO_DEBITO === 'D' || value.CREDITO_DEBITO === 'R') {
                                // Entrada (coluna 8)
                                obj.push('R$ 0,00');
                                // Saída para débito (coluna 9)
                                obj.push(valor.toLocaleString('pt-BR', {style: 'currency', currency: 'BRL'}));
                                // Atualizar saldo acumulado para saída
                                saldoAcumulado -= valor;
                            } else {
                                // Fallback
                                obj.push('R$ 0,00');
                                obj.push('R$ 0,00');
                            }
                            
                            // COLUNA 10: SALDO ACUMULADO (não ordenável)
                            obj.push(saldoAcumulado.toLocaleString('pt-BR', {style: 'currency', currency: 'BRL'}));
                            
                            // COLUNA 11: Centro de Custo
                            obj.push(value.N_CENTROCUSTO || '');
                            
                            objs.push(obj);
                        });
                        
                        var json_data = {
                              "draw"            : data.draw,  
                              "recordsTotal"    : response.total,  
                              "recordsFiltered" : response.total, 
                              "data"            : objs
                        };
                        callback(json_data);
                  });
            },
            "drawCallback": function(settings) {
                // Atualiza estado dos botões após o redesenho da tabela
                setTimeout(function() {
                    updateConciliarButtonState && updateConciliarButtonState();
                }, 100);
                
                // Verifica se deve mostrar/ocultar coluna de saldo baseado no filtro atual
                const conciliado = $('#conciliado').val();
                const table = $('#datatable-conciliations').DataTable();
                
                if (conciliado === 'S') {
                    // Mostra a coluna de saldo (coluna 10)
                    table.column(10).visible(true);
                } else {
                    // Oculta a coluna de saldo
                    table.column(10).visible(false);
                }
            },
            "initComplete": function() {
                $(this).DataTable().search('').draw();
                
                // Configura ordenação padrão
                const table = $(this).DataTable();
                
                if (table.state) {
                    table.state.clear();
                }

                table.order([3, 'asc'], [1, 'asc']).draw();
            }
      };
      return params;
}

function get_html_list() {
    return '<table id="datatable-conciliations" class="table table-striped">'+
        '<thead>'+
            '<tr>'+
                '<th class="no-sort" style="width: 30px; text-align: center;"></th>'+
                '<th>Cód.</th>' +
                '<th>Documento</th>' +
                '<th>Lançamento</th>' +
                '<th>Conciliação</th>' +
                '<th>Plano Financeiro</th>' +
                '<th>Cliente/Fornecedor</th>' +
                '<th>Origem</th>' +
                '<th>Entrada</th>' +
                '<th>Saída</th>' +
                '<th>Saldo</th>' +
                '<th>Centro de Custo</th>' +
            '</tr>'+
        '</thead>'+
        '<tbody></tbody>'+
    '</table>';
}

function get_html_modal() {
      return '<div class="modal fade" id="modal-dt-costs_center" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel" aria-hidden="true">'+
        '<div class="modal-dialog modal-xl" role="document">'+
          '<div class="modal-content">'+
            '<div class="modal-header">'+
              '<h5 class="modal-title">Centro de Custo</h5>'+
              '<button type="button" class="close" data-dismiss="modal" aria-label="Close">'+
                '<span aria-hidden="true">&times;</span>'+
              '</button>'+
            '</div>'+
            '<div class="modal-body">'+
              '<table id="datatable-conciliations" class="table table-striped" style="cursor:pointer">'+
                '<thead>'+
                  '<tr>'+
                        '<th>Cód.</th>' +
                        '<th>Documento</th>' +
                        '<th>Lançamento</th>' +
                        '<th>Conciliação</th>' +
                        '<th>Plano Financeiro</th>' +
                        '<th>Cliente/Fornecedor</th>' +
                        '<th>Origem</th>' +
                        '<th>Entrada</th>' +
                        '<th>Saída</th>' +
                        '<th>Saldo</th>' +
                        '<th>Centro de Custo</th>' +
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

// Função para atualizar o saldo anterior no header
function atualizarSaldoAnterior(saldo) {
    const saldoFormatado = saldo.toLocaleString('pt-BR', {style: 'currency', currency: 'BRL'});
    $('#saldoAnteriorValor').text(saldoFormatado);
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

function datatable(is_modal = false, id = "#datatable-conciliations") {
      if(is_modal == false) {
            var params = get_params_list();
      } 
      else {
            var params = get_params_modal(id);
      }

      return $(id).DataTable(params);
};

export { datatable_html, datatable, atualizarSaldoAnterior };
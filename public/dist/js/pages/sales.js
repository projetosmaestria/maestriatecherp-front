var dataTable;

async function api_get(endpoint, params) {
      const response = await fetch(api_url + endpoint+'?' + new URLSearchParams(params), {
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
  
$(document).ready(function() {
      $( "body" ).keydown(function(e){
          //e.preventDefault();
          var keyCode = e.keyCode || e.which;
          if(keyCode == 119)
              $("#modalFiltroList").modal('show');
      });
      $('.select2').select2({
            language: {
                  noResults: function () {
                       return "Sem resultado(s)";
                  }
            },
            width: '100%',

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
            $(".select2").val(["AI", "AP", "FP"]).change();
            dataTable.clear().destroy();
            dataTable = init_datatable();
      });

      function init_datatable() {
            return $("#datatable").DataTable({
                  "responsive": true, 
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
                        { orderable: false, targets: [ -1 ] }
                  ],
                  "lengthChange": true, 
                  "pageLength" : 10,
                  "lengthMenu": [ 10, 25, 50, 75, 100 ],
                  "autoWidth": false,
                  "ordering": true,
                  "language": {
                        "url": "//cdn.datatables.net/plug-ins/1.11.5/i18n/pt-BR.json"
                  },
                  "searching": true,
                  "sDom": "rtipl",
                  "processing": true,
                  "serverSide": true,
                  "aaSorting": [ [5,'desc'] ],
                  // "ajax": {
                  //       "url": "../sales/api_get", 
                  //       "dataType": "json", 
                  //       "type":"post", 
                  //       "data":{"qtxt" : $("input[name=qtxt]").val(), "situacao" : $("select[name=situacao]").val(), "data_inicial" : $("input[name=data_inicial]").val(), "data_final" : $("input[name=data_final]").val()}
                  // },
                  

                  "ajax": async (data, callback) => {
                        var column_to_order = "";
                        if(data.order[0].column == 0)
                              column_to_order = "codigo";
                        if(data.order[0].column == 1)
                              column_to_order = "id_interna";
                        if(data.order[0].column == 2)
                              column_to_order = "data_cadastro";
                        if(data.order[0].column == 3)
                              column_to_order = "cliente";
                        if(data.order[0].column == 4)
                              column_to_order = "vendedor";
                        if(data.order[0].column == 5)
                              column_to_order = "total_geral";
                        if(data.order[0].column == 6)
                              column_to_order = "previsao_entrega";
                        if(data.order[0].column == 7)
                              column_to_order = "situacao";
                              
                        var params_get = {
                              situacao: $('#situacao').val()
                        };
            
                        api_get('/pedido/', params_get).then(response => {
                              const objs = [];
                              $.each(response.data, function (index, value) {
                                    let html = '<div class="btn-group">'
                                    html += '    <a class="btn btn-default" href="/sales/details/' + value.codigo + '">Ver</a>'
                                    html += '    <button type="button" class="btn btn-default dropdown-toggle dropdown-icon" data-toggle="dropdown">'
                                    html += '        <span class="sr-only">Toggle Dropdown</span>'
                                    html += '    </button>'
                                    html += '    <div class="dropdown-menu" role="menu">'
                                    html += '        <a class="dropdown-item" href="/sales/tag/' + value.codigo + '" target="_blank">Etiqueta</button>'
                                    html += '    </div>'
                                    html += '</div>'


                                    let obj = [];
                                    obj.push(value.codigo);
                                    obj.push(value.id_interna);
                                    obj.push((moment(value.data_cadastro).isValid()) ? moment(value.data_cadastro).format('DD/MM/YYYY') : "");
                                    obj.push(value.cliente.nome);
                                    obj.push(value.vendedor.nome);
                                    obj.push(value.total_geral);
                                    obj.push((moment(value.previsao_entrega).isValid()) ? moment(value.previsao_entrega).format('DD/MM/YYYY') : "");
                                    obj.push(StatusPedidoExtenso(value.situacao));
                                    obj.push(html);
                                    objs.push(obj);
                              });
                              var json_data = {
                                    "draw"        : data.draw,  
                                    "recordsTotal"    : response.total,  
                                    "recordsFiltered" : response.total, 
                                    "data"        : objs
                              };

                              callback(json_data);
                        })
                  },
            });
      }

      /*$("#datatable_search_query").keyup(function() {
            dataTable.search(this.value).draw();
      });*/

      $("#datatable_hist").DataTable({
            "responsive": true, 
            "columnDefs": [
                  { "responsivePriority": 1, "targets": 0 },
                  { "responsivePriority": 2, "targets": 1 }
            ],
            "lengthChange": true, 
            "pageLength" : 10,
            "lengthMenu": [ 10, 25, 50, 75, 100 ],
            "autoWidth": false,
            "ordering": true,
            "language": {
                  "url": "//cdn.datatables.net/plug-ins/1.11.5/i18n/pt-BR.json"
            },
            "searching": true,
            "sDom": "rtipl",
            "processing": true,
            "aaSorting": [ [1,'desc'] ],
      });

});
import { api_get } from "../../../helpers/api/get.js";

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
            "searching": false,
            "processing": true,
            "serverSide": true,
            "columnDefs": [
                  { "responsivePriority": 1, "targets": 0 },
                  { "responsivePriority": 2, "targets": 1 },
                  { "responsivePriority": 3, "targets": 2 },
                  { "responsivePriority": 4, "targets": 3 },
                  { "responsivePriority": 5, "targets": 4 },
                  { 'orderable': false, 'targets': [ -1 ] }
            ],
            "lengthMenu": [ [10, 25, 50, -1], [10, 25, 50, "Todos"] ],
            "aaSorting": [ [0,'desc'] ],
            "sDom": 'Brtipl',
            "buttons": [
                  {
                        extend: 'excelHtml5',
                        exportOptions: {
                          columns: [':visible:not(:eq(-1))']
                        }
                  },
                  {
                        extend: 'csvHtml5',
                        exportOptions: {
                          columns: [':visible:not(:eq(-1))']
                        }
                  },
                  {
                        extend: 'pdfHtml5',
                        exportOptions: {
                          columns: [':visible:not(:eq(-1))']
                        }
                  }
            ],
            "ajax": async (data, callback) => {
                  var column_to_order = "";
                  if(data.order[0].column == 0) column_to_order = "codigo";
                  if(data.order[0].column == 1) column_to_order = "nome";
                  if(data.order[0].column == 2) column_to_order = "identificador";
                  if(data.order[0].column == 3) column_to_order = "ativo";
                  if(data.order[0].column == 4) column_to_order = "data_cadastro";

                  var params_get = {
                        offset: data.start,
                        limit: data.length,
                        ordem: JSON.stringify([{campo : column_to_order, ordem : data.order[0].dir}]),
                        texto : $("input[name=qtxt]").val(),
                        ativo : $("select[name=ativo]").val()
                  };

                  try {
                        const response = await api_get('/dre_variavel/', params_get);
                        const objs = [];

                        $.each(response.data, function (index, value) {
                              let obj = [];
                              obj.push(value.codigo);
                              obj.push(value.nome);
                              obj.push(value.identificador);
                              obj.push((value.ativo == "S") ? "Sim" : "Não");
                              obj.push((moment(value.data_cadastro).isValid()) ? moment(value.data_cadastro).format('DD/MM/YYYY') : "");
                              obj.push('<a href="'+base_url+'/financial/dre_variables/view/'+value.codigo+'" class="btn btn-default btn-sm">Ver</a>');
                              objs.push(obj);
                        });

                        callback({
                              "draw": data.draw,
                              "recordsTotal": response.total,
                              "recordsFiltered": response.total,
                              "data": objs
                        });
                  } catch (error) {
                        console.error("Erro ao carregar variáveis do DRE:", error);
                        callback({ "draw": data.draw, "recordsTotal": 0, "recordsFiltered": 0, "data": [] });
                  }
            }
      };
      return params;
}

function get_html_list() {
      return '<table id="datatable-dre_variavel" class="table table-striped">'+
            '<thead>'+
                  '<tr>'+
                        '<th>Cód.</th>'+
                        '<th>Nome</th>'+
                        '<th>Identificador</th>'+
                        '<th>Ativo</th>'+
                        '<th>Data Cadastro</th>'+
                        '<th>Ações</th>'+
                  '</tr>'+
            '</thead>'+
            '<tbody></tbody>'+
      '</table>';
}

function datatable_html() {
      return get_html_list();
}

function datatable(tableId = "#datatable-dre_variavel") {
      return $(tableId).DataTable(get_params_list());
};

export { datatable_html, datatable };

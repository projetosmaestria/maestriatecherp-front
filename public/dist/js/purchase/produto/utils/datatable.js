import { api_get } from "/dist/js/helpers/api/get.js";

function get_params_modal(id) {
    var params = {
        "responsive": true,
        "lengthChange": true,
        "pageLength": 10,
        "autoWidth": false,
        "ordering": true,
        "language": {
            "url": "//cdn.datatables.net/plug-ins/1.11.5/i18n/pt-BR.json"
        },
        "searching": true,
        "processing": true,
        "serverSide": true,
        "order": [[0, 'asc']],
        "columnDefs": [
            { "responsivePriority": 1, "targets": 0 },
            { "responsivePriority": 2, "targets": 1 }
        ],
        "lengthMenu": [[10, 25, 50], [10, 25, 50]],
        "ajax": async (data, callback) => {
            var column_to_order = "";
            if (data.order[0].column == 0)
                column_to_order = "codigo";
            if (data.order[0].column == 1)
                column_to_order = "descricao";

            var params_get = {
                offset: data.start,
                limit: data.length,
                ordem: JSON.stringify([{ campo: column_to_order, ordem: data.order[0].dir }]),
                texto: data.search.value,
                situacao: 'A'
            };

            api_get('/produto/', params_get).then(response => {
                const objs = [];
                let data_list = Array.isArray(response) ? response : (response.data || []);
                let total_records = Array.isArray(response) ? response.length : (response.total || 0);

                $.each(data_list, function (index, value) {
                    let obj = [];
                    obj.push(value.codigo);
                    obj.push(value.descricao);
                    objs.push(obj);
                });
                var json_data = {
                    "draw": data.draw,
                    "recordsTotal": total_records,
                    "recordsFiltered": total_records,
                    "data": objs
                };

                callback(json_data);
            })
        }
    };
    return params;
}

function datatable(id = "#datatable-produto") {
    var params = get_params_modal(id);
    return $(id).DataTable(params);
};

export { datatable };

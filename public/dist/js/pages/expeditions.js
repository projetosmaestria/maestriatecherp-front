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
            "aaSorting": [ [0,'desc'] ],
            
            "ajax": async (data, callback) => {
                var column_to_order = "";
                if(data.order[0].column == 0)
                    column_to_order = "codigo";
                if(data.order[0].column == 1)
                    column_to_order = "data_cadastro";
                if(data.order[0].column == 2)
                    column_to_order = "transportadora";
                if(data.order[0].column == 3)
                    column_to_order = "total";
                    
                var params_get = {};
        
                api_get('/expedicao/', params_get).then(response => {
                    const objs = [];
                    $.each(response.data, function (index, value) {
                        let total = 0
                        let html = '<a href="/expedition/details/'+value.codigo+'" class="btn btn-sm btn-light">Ver</a>'
                        
                        for(let i = 0; i < value.notas.length; i++){
                            total += parseFloat(value.notas[i].total_nf)
                        }
                        
                        let obj = [];
                        obj.push(value.codigo);
                        obj.push((moment(value.data_cadastro).isValid()) ? moment(value.data_cadastro).format('DD/MM/YYYY HH:mm:ss') : "");
                        obj.push(value.transportadora);
                        obj.push(total.toFixed(2).replace('.',','));
                        obj.push(html);
                        objs.push(obj);
                    });

                    var json_data = {
                        "draw"      : data.draw,  
                        "recordsTotal"    : response.total,  
                        "recordsFiltered" : response.total, 
                        "data"      : objs
                    };

                    callback(json_data);
                })
            },
        });
    }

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
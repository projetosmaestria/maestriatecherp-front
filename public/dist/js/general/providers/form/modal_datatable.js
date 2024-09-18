async function Datatable(id, texto, ajax, pos_id = 0, pos_txt = 0){
    $('#modal-listagem-' + id).modal('show')

    $('#modal-listagem-datatable-' + id).DataTable().destroy();
    $('#modal-listagem-datatable-' + id).DataTable({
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
        // "columnDefs": [
        //       { "responsivePriority": 1, "targets": 0 },
        //       { "responsivePriority": 2, "targets": 1 },
        // ],
        "lengthMenu": [ [10, 25, 50], [10, 25, 50] ],
        "aaSorting": [ [0,'asc'] ],
        "initComplete": function () {
              $('modal-listagem-datatable-' + id + '_filter label input').focus();
        },
        "ajax": ajax
    })
    
    $('#modal-listagem-datatable-' + id + ' tbody').on('click', 'tr', function () {
        $("#" + id).val(this.childNodes[pos_id].innerText);
        $("#" + texto).text(this.childNodes[pos_txt].innerText + ' - ' + this.childNodes[pos_txt+1].innerText);
        $("#modal-listagem-" + id).modal("hide");
    });
}

export { Datatable }
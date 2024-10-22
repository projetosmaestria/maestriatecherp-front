import { Carregar } from "./utils/lib.js";

$(function () {
    $("input[data-bootstrap-switch]").each(function(){
        $(this).bootstrapSwitch('state', $(this).prop('checked'));
    });
    
    Carregar(false)

    $('span.form-control').attr('style','background:#e9ecef')
    $('.input-group-append').hide('input-group-append')
    $('table .form-control').hide('input-group-append')
    $('table a').hide('input-group-append')
    $('#btn_add').hide('input-group-append')
});

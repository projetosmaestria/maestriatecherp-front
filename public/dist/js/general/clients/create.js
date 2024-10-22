import { ModalSubregioes } from "./utils/datatable.js";
import { Add, Salvar } from "./utils/lib.js";

$(function () {
    $("input[data-bootstrap-switch]").each(function(){
        $(this).bootstrapSwitch('state', $(this).prop('checked'));
    });

    $('form').on('submit', function(e){
        e.preventDefault();
        var form = $(this)[0];
        
        Salvar()
    });

    
    $('#subregiao-texto').on('click', ()=>{ ModalSubregioes() })
    $('#subregiao-buscar').on('click', ()=>{ ModalSubregioes() })

    $('#btn_add').on('click', ()=>{ Add() })
});
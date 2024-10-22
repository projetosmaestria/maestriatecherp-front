import { ModalSubregioes } from "./utils/datatable.js";
import { Add, Carregar, Salvar } from "./utils/lib.js";

$(function () {
    Carregar()
    

    $('form').on('submit', function(e){
        e.preventDefault();
        var form = $(this)[0];
        
        Salvar()
    });

    
    $('#subregiao-texto').on('click', ()=>{ ModalSubregioes() })
    $('#subregiao-buscar').on('click', ()=>{ ModalSubregioes() })

    $('#btn_add').on('click', ()=>{ Add() })
});
import { datatable_html, datatable } from "./utils/datatable.js";
import { filters } from "../../helpers/filters.js";

var dataTable;

function Upload(){
    if($('#planilha').val() == '')
        $('#planilha_erro').show()
    else
    {
        alert('Wheeeeeee')
        $('#modal_upload').modal('hide')
    }
}

function Download(){
    $('#modal_download').modal('hide')
}

$(document).ready(function() {

    //$("#datatable-list-microregions").html(datatable_html());
    dataTable = datatable();
    filters(dataTable, '/tagliarisheets/');
    
    // Upload
    $('#btn_upload').on('click', ()=>{
        $('#planilha').val('')
        $('#planilha_erro').hide()
        $('#modal_upload').modal('show')
    })

    $('#btn_upload_enviar').on('click', ()=>{ Upload() })

    
    // Download
    $('#btn_download').on('click', ()=>{
        $('#mes').val('')
        $('#mes_erro').hide()
        $('#modal_download').modal('show')
    })

    $('#btn_download_enviar').on('click', ()=>{ Download() })

});


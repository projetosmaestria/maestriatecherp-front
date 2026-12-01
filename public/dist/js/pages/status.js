import { api_put } from "../helpers/api/put.js";
import { api_get } from "../helpers/api/get.js";

function DataBr(data) {
    let dt = data.split('-')

    if(dt.length == 3){
        return dt[2] + '/' + dt[1] + '/' + dt[0]
    }else{
        return data
    }
}

function allowDrop(ev) {
    ev.preventDefault();
}

async function drop(ev) {
    ev.preventDefault();
    var data = ev.originalEvent.dataTransfer.getData("elem_id");
    
    let target = ev.target
    if(target.localName != 'td'){
        target = target.parentNode
    }
    
    let os = data.split('_')[1]
    let status = target.id.split('_')[1]

    let json = JSON.stringify({ os, status })
    let result = await api_put('/status', '', json)/*.then(result=>{
        console.log(result)
        target.appendChild(document.getElementById(data));
    })*/

    target.appendChild(document.getElementById(data));
}

async function BuscaOSStatus(status){
    let texto = $('#qtxt').val()
    let situacao = $('#situacao').val()
    let data_inicial = $('#data_inicial').val()
    let data_final = $('#data_final').val()

    let params = {
        'status': status,
        'texto': texto,
        'situacao': situacao,
        'data_inicial': data_inicial,
        'data_final': data_final,
        'limit': -1
    }

    $('#st_'+status).html('<div class="spinner-border"></div>')

    let result = await api_get('/pedido', params)
    
    let html = ''

    result.data.reverse().map(r=>{
        html += "<div id='os_" + r.codigo + "' class='card_os' draggable='true' ondragstart='drag(event)'>"
        if(r.token != null){
            html += "    <b>OS:</b> <a href='/sales/view/" + r.token.hash + "' target='_blank'>" + r.codigo + "</a><br>"
        }else{
            html += "    <b>OS:</b> " + r.codigo + "<br>"
        }
        
        html += "    <b>Cliente:</b> " + r.cliente.nome + "<br>"
        html += "    <b>Cadastro:</b> " + DataBr(r.data_cadastro)
        html += "</div>"
    })

    $('#st_'+status).html(html)
}

function BuscaOS(){
    BuscaOSStatus(0)

    let inStatus = $('.inputIdStatus')
    for(let i = 0; i < inStatus.length; i++){
        BuscaOSStatus(inStatus[i].value)
    }
}

document.addEventListener('DOMContentLoaded',()=>{
    // $('.card_os').attr("draggable","true")
    // $('.card_os').on('dragstart', event=>{
    //     drag(event)
    // })

    $('.col_status').on('drop', event=>{
        drop(event)
    })
    $('.col_status').on('dragover', event=>{
        allowDrop(event)
    })
    

    $('#btnBuscar').on('click',()=>{
        BuscaOS(0)
    })
})
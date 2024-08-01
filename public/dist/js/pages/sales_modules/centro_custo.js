import { GetListSpan } from "./helper.js"
import { api_get } from "../../helpers/api/get.js";

function GetCentroCustoId(){
    $('#setor_spin').show()
    api_get('/centro_custo/'+$('#centro_custo_id').val(), { ativo: 'S' }).then(response => {
        $('#centro_custo_spin').hide()
        
        if(response != null){
            $('#centro_custo').text(response.nome);
            $('#centro_custo_p').text('')
        }else{
            $('#centro_custo_id').val('')
            $('#centro_custo').text('')
            $('#centro_custo_p').text('Centro de custo não encontrado')
        }
    })
}

function Lista() {
    var params_get = { 
        ativo: 'S',
        texto: $('#m_busca-centro_custo').val()
    };

    api_get('/centro_custo/', params_get).then(response => {
        let html = ''
        response.data.map(r=>{
            html += '<li class="list-group-item">'
            html += '    <b>Código:</b> <span>' + r.codigo + '</span><br>'
            html += '    <b>Desc.:</b> <span>' + r.nome + '</span>'
            html += '</li>'
        })
        $('#lista-centro_custo').html(html)
    })
}

function GetCentroCustoMobile() {
    $( "#modal-centro_custo" ).modal( "show" );
    
    Lista();
    $('#m_busca-centro_custo').on('keyup', ()=>{
        Lista();
    });

    $('#lista-centro_custo').on('click', 'li', function () {
        let lista = GetListSpan(this.childNodes)
        
        $("#centro_custo_id").val(lista[0].innerText);
        $("#centro_custo").text(lista[0].innerText + ' / ' + lista[1].innerText);

        $( "#modal-centro_custo" ).modal( "hide" );
    });
}

export { GetCentroCustoId, GetCentroCustoMobile }
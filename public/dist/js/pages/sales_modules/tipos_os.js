import { GetListSpan } from "./helper.js"
import { api_get } from "../../helpers/api/get.js";

function GetTipoOSId(){
    $('#tipo_os_spin').show()
    api_get('/tipo_os/'+$('#tipo_os_id').val(), { ativo: '1' }).then(response => {
        $('#tipo_os_spin').hide()
        
        if(response != null){
            $('#tipo_os').text(response.codigo + " / " +response.descricao);
            $('#tipo_os_p').text('')
        }else{
            $('#tipo_os_id').val('')
            $('#tipo_os').text('')
            $('#tipo_os_p').text('Tipo de Ordem de Serviço não encontrado')
        }
    })
}

function Lista() {
    var params_get = {
        texto: $('#m_busca-tipo_os').val()
    };

    api_get('/tipo_os/', params_get).then(response => {
        let html = ''
        response.data.map(r=>{
            html += '<li class="list-group-item">'
            html += '    <b>Código:</b> <span>' + r.codigo + '</span><br>'
            html += '    <b>Desc.:</b> <span>' + r.descricao + '</span>'
            html += '</li>'
        })
        $('#lista-tipo_os').html(html)
    })
}

function GetTipoOSMobile() {
    $( "#modal-tipo_os" ).modal( "show" );
    
    Lista();
    $('#m_busca-tipo_os').on('keyup', ()=>{
        Lista();
    });

    $('#lista-tipo_os').on('click', 'li', function () {
        let lista = GetListSpan(this.childNodes)
        
        $("#tipo_os_id").val(lista[0].innerText);
        $("#tipo_os").text(lista[0].innerText + ' / ' + lista[1].innerText);

        $( "#modal-tipo_os" ).modal( "hide" );
    });
}

export { GetTipoOSId, GetTipoOSMobile }
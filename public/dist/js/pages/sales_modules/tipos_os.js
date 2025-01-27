import { GetListSpan } from "./helper.js"
import { api_get } from "../../helpers/api/get.js";

function GetTipoOsId(){
    $('#tipos_os_spin').show()
    api_get('/tipos_os/'+$('#tipos_os_id').val(), { ativo: '1' }).then(response => {
        $('#tipos_os_spin').hide()
        
        if(response != null){
            $('#tipos_os').text(response.nome);
            $('#tipos_os_p').text('')
        }else{
            $('#tipos_os_id').val('')
            $('#tipos_os').text('')
            $('#tipos_os_p').text('Tipo de pedido não encontrado')
        }
    })
}

function Lista() {
    var params_get = { 
        ativo: '1',
        texto: $('#m_busca-tipos_os').val()
    };

    api_get('/tipos_os/', params_get).then(response => {
        let html = ''
        response.data.map(r=>{
            html += '<li class="list-group-item">'
            html += '    <b>Código:</b> <span>' + r.codigo + '</span><br>'
            html += '    <b>Desc.:</b> <span>' + r.tipo + '</span>'
            html += '</li>'
        })
        $('#lista-tipos_os').html(html)
    })
}

function GetTipoOsMobile() {
    $( "#modal-tipos_os" ).modal( "show" );
    
    Lista();
    $('#m_busca-tipos_os').on('keyup', ()=>{
        Lista();
    });

    $('#lista-tipos_os').on('click', 'li', function () {
        let lista = GetListSpan(this.childNodes)
        
        $("#tipos_os_id").val(lista[0].innerText);
        $("#tipos_os").text(lista[0].innerText + ' / ' + lista[1].innerText);

        $( "#modal-tipos_os" ).modal( "hide" );
    });
}

export { GetTipoOsId, GetTipoOsMobile }
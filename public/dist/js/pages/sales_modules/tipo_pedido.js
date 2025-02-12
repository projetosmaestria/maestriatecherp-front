import { GetListSpan } from "./helper.js"
import { api_get } from "../../helpers/api/get.js";

function GetTipoPedidoId(){
    $('#setor_spin').show()
    api_get('/tipo_pedido/'+$('#tipo_pedido_id').val(), { ativo: '1' }).then(response => {
        $('#tipo_pedido_spin').hide()
        
        if(response != null){
            $('#tipo_pedido').text(response.codigo + " / " + response.nome);
            $('#tipo_pedido_p').text('')
        }else{
            $('#tipo_pedido_id').val('')
            $('#tipo_pedido').text('')
            $('#tipo_pedido_p').text('Tipo de pedido não encontrado')
        }
    })
}

function Lista() {
    var params_get = { 
        ativo: '1',
        texto: $('#m_busca-tipo_pedido').val()
    };

    api_get('/tipo_pedido/', params_get).then(response => {
        let html = ''
        response.data.map(r=>{
            html += '<li class="list-group-item">'
            html += '    <b>Código:</b> <span>' + r.codigo + '</span><br>'
            html += '    <b>Desc.:</b> <span>' + r.tipo + '</span>'
            html += '</li>'
        })
        $('#lista-tipo_pedido').html(html)
    })
}

function GetTipoPedidoMobile() {
    $( "#modal-tipo_pedido" ).modal( "show" );
    
    Lista();
    $('#m_busca-tipo_pedido').on('keyup', ()=>{
        Lista();
    });

    $('#lista-tipo_pedido').on('click', 'li', function () {
        let lista = GetListSpan(this.childNodes)
        
        $("#tipo_pedido_id").val(lista[0].innerText);
        $("#tipo_pedido").text(lista[0].innerText + ' / ' + lista[1].innerText);

        $( "#modal-tipo_pedido" ).modal( "hide" );
    });
}

export { GetTipoPedidoId, GetTipoPedidoMobile }
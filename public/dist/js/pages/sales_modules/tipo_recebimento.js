import { GetListSpan } from "./helper.js"
import { api_get } from "../../helpers/api/get.js";

function GetTipoRecebimentoId(){
    $('#setor_spin').show()
    api_get('/tipo_recebimento/'+$('#tipo_recebimento_id').val(), { ativo: 'S' }).then(response => {
        $('#tipo_recebimento_spin').hide()
        
        if(response != null){
            $('#tipo_recebimento').text(response.nome);
            $('#tipo_recebimento_p').text('')
        }else{
            $('#tipo_recebimento_id').val('')
            $('#tipo_recebimento').text('')
            $('#tipo_recebimento_p').text('Centro de custo não encontrado')
        }
    })
}

function Lista() {
    var params_get = { 
        ativo: 'S',
        texto: $('#m_busca-tipo_recebimento').val()
    };

    api_get('/tipo_recebimento/', params_get).then(response => {
        let html = ''
        response.data.map(r=>{
            html += '<li class="list-group-item">'
            html += '    <b>Código:</b> <span>' + r.codigo + '</span><br>'
            html += '    <b>Filial:</b> <span>' + r.filial + '</span><br>'
            html += '    <b>Tipo Juros:</b> <span>' + r.tipo_juros + '</span><br>'
            html += '    <b>Desc.:</b> <span>' + r.nome + '</span><br>'
            html += '    <b>Juros:</b> <span>' + r.juros + '</span><br>'
            html += '    <b>Multa:</b> <span>' + r.multa + '</span>'
            html += '</li>'
        })
        $('#lista-tipo_recebimento').html(html)
    })
}

function GetTipoRecebimentoMobile() {
    $( "#modal-tipo_recebimento" ).modal( "show" );
    
    Lista();
    $('#m_busca-tipo_recebimento').on('keyup', ()=>{
        Lista();
    });

    $('#lista-tipo_recebimento').on('click', 'li', function () {
        let lista = GetListSpan(this.childNodes)
        
        $("#tipo_recebimento_id").val(lista[0].innerText);
        $("#tipo_recebimento").text(lista[0].innerText + ' / ' + lista[3].innerText);

        $( "#modal-tipo_recebimento" ).modal( "hide" );
    });
}

export { GetTipoRecebimentoId, GetTipoRecebimentoMobile }
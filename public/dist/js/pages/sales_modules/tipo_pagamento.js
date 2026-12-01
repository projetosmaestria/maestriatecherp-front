import { GetListSpan } from "./helper.js"
import { api_get } from "../../helpers/api/get.js";

function GetTipoPagamentoId(){
    $('#setor_spin').show()
    api_get('/tipo_recebimento/'+$('#tipo_pagamento_id').val(), { ativo: 'S' }).then(response => {
        $('#tipo_pagamento_spin').hide()
        
        if(response != null){
            $('#tipo_pagamento').text(response.nome);
            $('#tipo_pagamento_p').text('')
        }else{
            $('#tipo_pagamento_id').val('')
            $('#tipo_pagamento').text('')
            $('#tipo_pagamento_p').text('Centro de custo não encontrado')
        }
    })
}

function Lista() {
    var params_get = { 
        ativo: 'S',
        texto: $('#m_busca-tipo_pagamento').val()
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
        $('#lista-tipo_pagamento').html(html)
    })
}

function GetTipoPagamentoMobile() {
    $( "#modal-tipo_pagamento" ).modal( "show" );
    
    Lista();
    $('#m_busca-tipo_pagamento').on('keyup', ()=>{
        Lista();
    });

    $('#lista-tipo_pagamento').on('click', 'li', function () {
        let lista = GetListSpan(this.childNodes)
        
        $("#tipo_pagamento_id").val(lista[0].innerText);
        $("#tipo_pagamento").text(lista[0].innerText + ' / ' + lista[3].innerText);

        $( "#modal-tipo_pagamento" ).modal( "hide" );
    });
}

export { GetTipoPagamentoId, GetTipoPagamentoMobile }
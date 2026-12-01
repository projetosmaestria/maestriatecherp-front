import { GetListSpan } from "./helper.js"
import { api_get } from "../../helpers/api/get.js";

function GetPlanoFinanceiroId(){
    $('#setor_spin').show()
    api_get('/plano_financeiro/'+$('#plano_financeiro_id').val(), { ativo: 'S' }).then(response => {
        $('#plano_financeiro_spin').hide()
        
        if(response != null){
            $('#plano_financeiro').text(response.nome);
            $('#plano_financeiro_p').text('')
        }else{
            $('#plano_financeiro_id').val('')
            $('#plano_financeiro').text('')
            $('#plano_financeiro_p').text('Centro de custo não encontrado')
        }
    })
}

function Lista() {
    var params_get = { 
        ativo: 'S',
        texto: $('#m_busca-plano_financeiro').val()
    };

    api_get('/plano_financeiro/', params_get).then(response => {
        let html = ''
        response.data.map(r=>{
            html += '<li class="list-group-item">'
            html += '    <b>Código:</b> <span>' + r.codigo + '</span><br>'
            html += '    <b>Cód. Contábil:</b> <span>' + r.cod_contabil + '</span><br>'
            html += '    <b>Desc.:</b> <span>' + r.nome + '</span><br>'        
            html += '</li>'
        })
        $('#lista-plano_financeiro').html(html)
    })
}

function GetPlanoFinanceiroMobile() {
    $( "#modal-plano_financeiro" ).modal( "show" );
    
    Lista();
    $('#m_busca-plano_financeiro').on('keyup', ()=>{
        Lista();
    });

    $('#lista-plano_financeiro').on('click', 'li', function () {
        let lista = GetListSpan(this.childNodes)
        
        $("#plano_financeiro_id").val(lista[0].innerText);
        $("#plano_financeiro").text(lista[0].innerText + ' / ' + ' / ' + lista[2].innerText + ' / ' + lista[1].innerText);

        $( "#modal-plano_financeiro" ).modal( "hide" );
    });
}

export { GetPlanoFinanceiroId, GetPlanoFinanceiroMobile }
import { GetListSpan } from "./helper.js"
import { api_get } from "../../helpers/api/get.js";

function GetProdClieId(){
    $('#prod_clie_spin').show()
    api_get('/prod_clie/'+$('#prod_clie_id').val(), { ativo: '1' }).then(response => {
        $('#prod_clie_spin').hide()
        
        if(response != null){
            $('#prod_clie').text(response.codigo + " / " + response.descricao);
            $('#prod_clie_p').text('')
        }else{
            $('#prod_clie_id').val('')
            $('#prod_clie').text('')
            $('#prod_clie_p').text('Tipo de Ordem de Serviço não encontrado')
        }
    })
}

function Lista() {
    var params_get = {
        texto: $('#m_busca-prod_clie').val()
    };

    api_get('/prod_clie/', params_get).then(response => {
        let html = ''
        response.data.map(r=>{
            html += '<li class="list-group-item">'
            html += '    <b>Código:</b> <span>' + r.codigo + '</span><br>'
            html += '    <b>Desc.:</b> <span>' + r.descricao + '</span>'
            html += '</li>'
        })
        $('#lista-prod_clie').html(html)
    })
}

function GetProdClieMobile() {
    $( "#modal-prod_clie" ).modal( "show" );
    
    Lista();
    $('#m_busca-prod_clie').on('keyup', ()=>{
        Lista();
    });

    $('#lista-prod_clie').on('click', 'li', function () {
        let lista = GetListSpan(this.childNodes)
        
        $("#prod_clie_id").val(lista[0].innerText);
        $("#prod_clie").text(lista[0].innerText + ' / ' + lista[1].innerText);

        $( "#modal-prod_clie" ).modal( "hide" );
    });
}

export { GetProdClieId, GetProdClieMobile }
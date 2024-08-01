import { GetListSpan } from "./helper.js"
import { api_get } from "../../helpers/api/get.js";

function Lista() {

    var params_get = { 
        // vendedor: $('#vendedor_id').val(),
        // offset: data.start, 
        // limit: data.length, 
        // ordem: JSON.stringify([{campo : column_to_order, ordem : data.order[0].dir}]),
        // texto : data.search.value
        ativo: 'S',
        texto: $('#m_busca-marketplace').val()
    }

    api_get('/fornecedor/', params_get).then(response => {
        let html = ''
        response.data.map(r=>{
            html += '<li class="list-group-item">'
            html += '    <b>Código:</b> <span>' + r.codigo + '</span><br>'
            html += '    <b>Nome:</b> <span>' + r.razao_social + '</span><br>'
            if(r.razao_social != r.nome_fantasia){
                html += '    <b>Apelido:</b> <span>' + r.nome_fantasia + '</span><br>'
            }
            html += '    <b>Para consumo:</b> <span>' + (r.para_consumo == 'S' ? 'Sim' : 'Não') + '</span><br>'
            html += '</li>'
        })

        $('#lista-marketplace').html(html)
    })

}

function GetMarketplace() {
    $( "#modal-marketplace" ).modal( "show" );

    Lista();
    $('#m_busca-marketplace').on('keyup', ()=>{
        Lista();
    });

    $('#lista-marketplace').on('click', 'li', function () {
        let lista = GetListSpan(this.childNodes)
        
        $("#intermediador_marketplace_id").val(lista[0].innerText);
        $("#intermediador_marketplace").text(lista[1].innerText);
        $( "#modal-marketplace" ).modal( "hide" );
    });
}

export { GetMarketplace }
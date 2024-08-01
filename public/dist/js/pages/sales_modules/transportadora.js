import { GetListSpan } from "./helper.js"
import { api_get } from "../../helpers/api/get.js";

function Lista(){

    var params_get = { 
        // vendedor: $('#vendedor_id').val(),
        // offset: data.start, 
        // limit: data.length, 
        // ordem: JSON.stringify([{campo : column_to_order, ordem : data.order[0].dir}]),
        // texto : data.search.value
        ativ_empr: 'P',
        ativo: 'S',
        texto: $('#m_busca-transportadora').val()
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
            html += '</li>'
        })

        $('#lista-transportadora').html(html)
    })

}

function GetTransportadora() {
    $( "#modal-transportadora" ).modal( "show" );

    Lista();
    $('#m_busca-transportadora').on('keyup', ()=>{
        Lista();
    });

    $('#lista-transportadora').on('click', 'li', function () {
        let lista = GetListSpan(this.childNodes)
        
        $("#transportadora_id").val(lista[0].innerText);
        $("#transportadora").text(lista[1].innerText);
        $( "#modal-transportadora" ).modal( "hide" );
    });
}

export { GetTransportadora }
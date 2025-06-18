import { GetListSpan } from "./helper.js"
import { api_get } from "../../helpers/api/get.js";

function GetSetorEstoqueId(){
    $('#setor_spin').show()
    api_get('/setor/'+$('#setor_id').val(), { ativo: 'S' }).then(response => {
        $('#setor_spin').hide()
        
        if(response != null){
            $('#setor').text(response.codigo + " / " + response.nome);
            $('#setor_p').text('')
        }else{
            $('#setor_id').val('')
            $('#setor').text('')
            $('#setor_p').text('Setor não encontrado')
        }
    })
}

function Lista(){
    var params_get = { 
        vendedor: $('#vendedor_id').val(),
        // offset: data.start, 
        // limit: data.length, 
        // ordem: JSON.stringify([{campo : column_to_order, ordem : data.order[0].dir}]),
        texto : $('#m_busca-setor_estoque').val(),
        ativo: 'S',
        filial: $("#filial_id").val()
    }

    api_get('/setor/', params_get).then(response => {
        let html = ''
        response.data.map(r=>{
            html += '<li class="list-group-item">'
            html += '    <b>Código:</b> <span>' + r.codigo + '</span><br>'
            html += '    <b>Setor:</b> <span>' + r.nome + '</span><br>'
            html += '</li>'
        })
        $('#lista-setor_estoque').html(html)
    })

}

function GetSetorEstoqueMobile() {
    $( "#modal-setEstoque .modal-title" ).html( "Setor Estoque" );
    $( "#modal-setEstoque" ).modal( "show" );

    Lista();
    $('#m_busca-setor_estoque').on('keyup', ()=>{
        Lista();
    });

    $('#lista-setor_estoque').on('click', 'li', function () {
        let lista = GetListSpan(this.childNodes)
        
        $("#setor_id").val(lista[0].innerText);
        $("#setor").text(lista[1].innerText);
        $( "#modal-setEstoque" ).modal( "hide" );
    });
}

export { GetSetorEstoqueId, GetSetorEstoqueMobile }
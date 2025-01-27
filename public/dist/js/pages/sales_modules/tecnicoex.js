import { GetListSpan } from "./helper.js"
import { api_get } from "../../helpers/api/get.js";

function GetTecnicoExId(){
    $('#tecnicoex_spin').show()
    api_get('/colaborador/'+$('#tecnicoex_id').val(), { ativo: 'S' }).then(response => {
        $('#tecnicoex_spin').hide()
        
        if(response != null){
            $('#tecnicoex').text(response.nome);
            $('#tecnicoex_p').text('')

            if(response.tipo_pedido != 0) {
                $("#tipo_pedido_id").val(response.tipo_pedido_model.codigo)
                $("#tipo_pedido").text(response.tipo_pedido_model.tipo)
            }
            
        }else{
            $('#tecnicoex_id').val('')
            $('#tecnicoex').text('')
            $('#tecnicoex_p').text('Técnico não encontrado')
        }
    })
}

function ListaTecnicoEx(){

    var params_get = { 
        // offset: data.start, 
        // limit: data.length, 
        // ordem: JSON.stringify([{campo : column_to_order, ordem : data.order[0].dir}]),
        texto: $('#m_busca-tecnicoexes').val(),
        ativo: 'S'
    };

    api_get('/colaborador/', params_get).then(response => {
        let html = ''
        response.data.map(r=>{
            html += '<li class="list-group-item">'
            html += '    <b>Código:</b> <span>' + r.codigo + '</span><br>'
            html += '    <b>Nome:</b> <span>' + r.nome + '</span><br>'
            if(r.nome != r.apelido){
                html += '    <b>Apelido:</b> <span>' + r.apelido + '</span><br>'
            }
            html += '    <b>Cidade:</b> <span>' + r.cidade + ' - ' + r.estado + '</span><br>'
            html += '    <b>Tipo:</b> <span>' + r.tipo + '</span><br>'
            html += '</li>'
        })
        $('#lista-tecnicoexes').html(html)
    })

}

function GetTecnicoExMobile() {
    $( "#modal-tecnicoex" ).modal( "show" );

    ListaTecnicoEx()

    $('#m_busca-tecnicoexes').on('keyup', ()=>{
        ListaTecnicoEx();
    });

    $('#lista-tecnicoexes').on('click', 'li', function () {
        let lista = GetListSpan(this.childNodes)
        
        $("#tecnicoex_id").val(lista[0].innerText);
        $("#tecnicoex").text(lista[2].innerText + ' / ' + lista[1].innerText);

        GetTecnicoExId()

        $( "#modal-tecnicoex" ).modal( "hide" );
    });
}

export { GetTecnicoExId, GetTecnicoExMobile }
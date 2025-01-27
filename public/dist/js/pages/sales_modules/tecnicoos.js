import { GetListSpan } from "./helper.js"
import { api_get } from "../../helpers/api/get.js";

function GetTecnicoOsId(){
    $('#tecnicoex_spin').show()
    api_get('/colaborador/'+$('#tecnicoex_id').val(), { ativo: 'S' }).then(response => {
        $('#tecnicoex_spin').hide()
        
        if(response != null){
            $('#tecnicoos').text(response.nome);
            $('#tecnicoos_p').text('')

            if(response.tipo_pedido != 0) {
                $("#tipo_pedido_id").val(response.tipo_pedido_model.codigo)
                $("#tipo_pedido").text(response.tipo_pedido_model.tipo)
            }
            
        }else{
            $('#tecnicoos_id').val('')
            $('#tecnicoos').text('')
            $('#tecnicoos_p').text('Técnico não encontrado')
        }
    })
}

function ListaTecnicoOs(){

    var params_get = { 
        // offset: data.start, 
        // limit: data.length, 
        // ordem: JSON.stringify([{campo : column_to_order, ordem : data.order[0].dir}]),
        texto: $('#m_busca-tecnicooses').val(),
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
        $('#lista-tecnicooses').html(html)
    })

}

function GetTecnicoOsMobile() {
    $( "#modal-tecnicoos" ).modal( "show" );

    ListaTecnicoOs()

    $('#m_busca-tecnicooses').on('keyup', ()=>{
        Listatecnicoos();
    });

    $('#lista-tecnicooses').on('click', 'li', function () {
        let lista = GetListSpan(this.childNodes)
        
        $("#tecnicoos_id").val(lista[0].innerText);
        $("#tecnicoos").text(lista[2].innerText + ' / ' + lista[1].innerText);

        GetTecnicoOsId()

        $( "#modal-tecnicoos" ).modal( "hide" );
    });
}

export { GetTecnicoOsId, GetTecnicoOsMobile }
import { GetListSpan } from "./helper.js"
import { api_get } from "../../helpers/api/get.js";

function GetTecnicoOsId(){
    $('#tecnicoos_spin').show()
    api_get('/colaborador/'+$('#tecnicoos_id').val(), { ativo: 'S' }).then(response => {
        $('#tecnicoos_spin').hide()
        
        if(response != null){
            $('#tecnicoos').text(response.codigo + " / " + response.nome);
            $('#tecnicoos_p').text('')            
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
        texto: $('#m_busca-tecnicoos').val(),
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
        $('#lista-tecnicoos').html(html)
    })

}

function GetTecnicoOsMobile() {
    $( "#modal-tecnicoos" ).modal( "show" );

    ListaTecnicoOs()

    $('#m_busca-tecnicoos').on('keyup', ()=>{
        Listatecnicoos();
    });

    $('#lista-tecnicoos').on('click', 'li', function () {
        let lista = GetListSpan(this.childNodes)
        
        $("#tecnicoos_id").val(lista[0].innerText);
        $("#tecnicoos").text(lista[2].innerText + ' / ' + lista[1].innerText);

        GetTecnicoOsId()

        $( "#modal-tecnicoos" ).modal( "hide" );
    });
}

export { GetTecnicoOsId, GetTecnicoOsMobile }
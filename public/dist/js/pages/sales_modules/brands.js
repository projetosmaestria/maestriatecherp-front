import { GetListSpan } from "./helper.js"
import { api_get } from "../../helpers/api/get.js";

function GetBrandsId(){
    $('#marca_spin').show()
    api_get('/marca/'+$('#marca_id').val(), { ativo: 'S' }).then(response => {
        $('#marca_spin').hide()
        
        if(response != null){
            $('#marca').text(response.codigo + " / " + response.descricao);
            $('#marca_p').text('')            
        }else{
            $('#brands_id').val('')
            $('#brands').text('')
            $('#brands_p').text('Marca não encontrado')
        }
    })
}

function ListaBrands(){

    var params_get = { 
        // offset: data.start, 
        // limit: data.length, 
        // ordem: JSON.stringify([{campo : column_to_order, ordem : data.order[0].dir}]),
        texto: $('#m_busca-marca').val(),
        ativo: 'S'
    };

    api_get('/marca/', params_get).then(response => {
        console.log(response);
        let html = ''
        response.data.map(r=>{
            html += '<li class="list-group-item">'
            html += '    <b>Código:</b> <span>' + r.codigo + '</span><br>'
            html += '    <b>Descrição:</b> <span>' + r.descricao + '</span><br>'
            html += '</li>'
        })
        $('#lista-marca').html(html)
    })

}

function GetBrandsMobile() {
    $( "#modal-marca" ).modal( "show" );

    ListaBrands()

    $('#m_busca-marca').on('keyup', ()=>{
        ListaBrands();
    });

    $('#lista-marca').on('click', 'li', function () {
        let lista = GetListSpan(this.childNodes)
        console.log(lista);
        $("#marca_id").val(lista[0].innerText);
        $("#marca").text(lista[0].innerText + ' / ' + lista[1].innerText);

        GetBrandsId()
        
        $( "#modal-marca" ).modal( "hide" );
    });
}

export { GetBrandsId, GetBrandsMobile }
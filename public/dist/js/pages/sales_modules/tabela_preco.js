import { GetListSpan } from "./helper.js"
import { api_get } from "../../helpers/api/get.js";

function Lista() {
    let params = {
        cliente: $('#cliente_id').val(),
        vendedor: $('#vendedor_id').val(),
        ativo: 'S',
        texto: $('#m_busca-tabela_precos').val()
    }

    api_get('/tabela_precos/', params).then(response => {
        let html = ''
        response.data.map(r=>{
            html += '<li class="list-group-item">'
            html += '    <b>Código:</b> <span>' + r.codigo + '</span><br>'
            html += '    <b>Desc.:</b> <span>' + r.descricao + '</span>'
            html += '</li>'
        })
        $('#lista-tabela_precos').html(html)
    })
}

function GetTabelaPrecoMobile(prod = false) {
    $( "#modal-tabela_precos" ).modal( "show" );
    
    Lista();
    $('#m_busca-tabela_precos').on('keyup', ()=>{
        Lista();
    });

    $('#lista-tabela_precos').on('click', 'li', function () {
        let lista = GetListSpan(this.childNodes)

        if(prod) {
            $("#m_tabela").val(lista[0].innerText);
            $("#tabela_ref").text(lista[1].innerText);
        } else {
            $("#tabela_id").val(lista[0].innerText);
            $("#tabela").text(lista[0].innerText + ' / ' + lista[1].innerText);
        }

        $( "#modal-tabela_precos" ).modal( "hide" );
    });
}

export { GetTabelaPrecoMobile }
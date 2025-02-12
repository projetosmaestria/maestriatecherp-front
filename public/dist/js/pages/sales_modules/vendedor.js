import { GetListSpan } from "./helper.js"
import { api_get } from "../../helpers/api/get.js";

function GetVendedorId() {
    $('#vendedor_spin').show();
    api_get('/colaborador/' + $('#vendedor_id').val(), { ativo: 'S' }).then(response => {
        $('#vendedor_spin').hide();

        if (response) {
            $('#vendedor').text(response.codigo + " / " + response.nome);
            $('#vendedor_p').text('');

            if (response.setores.length > 0) {
                // Garante que o primeiro setor já seja preenchido corretamente
                $("#setor_id").val(response.setores[0].codigo);
                $("#setor").text(response.setores[0].codigo + " / " + response.setores[0].nome);

                // Se existir um setor padrão, ele sobrescreve o valor corretamente
                response.setores.forEach(r => {
                    if (r.padrao == 'S') {
                        $("#setor_id").val(r.codigo);
                        $("#setor").text(r.codigo + " / " + r.nome);
                    }
                });
            }

            if (response.tipo_pedido != 0) {
                $("#tipo_pedido_id").val(response.tipo_pedido_model.codigo);
                $("#tipo_pedido").text(response.tipo_pedido_model.tipo);
            }

            if (response.depart != 0) {
                $("#centro_custo_id").val(response.centro_custo_model.codigo);
                $("#centro_custo").text(response.centro_custo_model.nome);
            }
        } else {
            $('#vendedor_id').val('');
            $('#vendedor').text('');
            $('#vendedor_p').text('Vendedor não encontrado');
        }
    }).catch(error => {
        console.error("Erro ao buscar vendedor:", error);
        $('#vendedor_spin').hide();
    });
}


function ListaVendedores(){

    var params_get = { 
        // offset: data.start, 
        // limit: data.length, 
        // ordem: JSON.stringify([{campo : column_to_order, ordem : data.order[0].dir}]),
        texto: $('#m_busca-vendedores').val(),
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
        $('#lista-vendedores').html(html)
    })

}

function GetVendedorMobile() {
    $( "#modal-vendedor" ).modal( "show" );

    ListaVendedores()

    $('#m_busca-vendedores').on('keyup', ()=>{
        ListaVendedores();
    });

    $('#lista-vendedores').on('click', 'li', function () {
        let lista = GetListSpan(this.childNodes)
        
        $("#vendedor_id").val(lista[0].innerText);
        $("#vendedor").text(lista[2].innerText + ' / ' + lista[1].innerText);

        GetVendedorId()

        $( "#modal-vendedor" ).modal( "hide" );
    });
}

export { GetVendedorId, GetVendedorMobile }
import { GetListSpan } from "./helper.js"
import { api_get } from "../../helpers/api/get.js";

function GetClienteId(){
    $('#cliente_spin').show()
    api_get('/cliente/'+$('#cliente_id').val(), { ativo: 'S' }).then(response => {
        $('#cliente_spin').hide()
        
        if(response != null){
            let nome = response.apelido
            if(response.apelido !=  response.nome){
                nome = response.apelido + ' / ' +  response.nome
            }
            $('#cliente').text(nome);
            $('#cliente_p').text('')

            // vendedor
            if(response.vendedor != null){
                $('#vendedor_id').val(response.vendedor.codigo)
                $('#vendedor').text(response.vendedor.nome)
                
                // setor de estoque
                if(response.vendedor.setor_obj != null){
                    $('#setor_id').val(response.vendedor.setor_obj.codigo)
                    $('#setor').text(response.vendedor.setor_obj.nome)
                }
            }
            
            // indicador de presença
            if(response.indicador_presenca >= 0){
                $('#indicador_presenca').val(response.indicador_presenca)
            }

            // transportadora
            if(response.transportadora != null){
                $('#transportadora_id').val(response.transportadora.codigo)
                $('#transportadora').text(response.transportadora.razao_social)
            }

            // frete
            $('#frete').val(response.frete)
            
            // tabela de preços
            let tabelas_id = []
            if(response.tabelas != null && response.tabelas.length > 0){
                let tabOk = false
                for(let i = 0; i < response.tabelas.length; i++){
                    tabelas_id.push(response.tabelas[i].codigo)

                    if(response.tabelas[i].padrao == 'S' && !tabOk){
                        $('#tabela_id').val(response.tabelas[i].codigo)
                        $('#tabela').text(response.tabelas[i].descricao)
                        tabOk = true
                    }
                }

                if(!tabOk && response.tabelas.length > 0){
                    $('#tabela_id').val(response.tabelas[0].codigo)
                    $('#tabela').text(response.tabelas[0].descricao)
                }
            }else{
                // Carrega tabela padrão
                api_get('/tabela_precos/', { padrao: 'S', ordem: { ordem:'asc' }}).then(tabelas => {
                    tabelas_id.push(tabelas.data[0].codigo)

                    $('#tabela_id').val(tabelas.data[0].codigo)
                    $('#tabela').text(tabelas.data[0].descricao)
                })
            }
            //ClienteProdutoTabPreco(tabelas_id)

            // forma de pagamento
            if(response.forma_pagamento_padrao != null){
                $('#forma_pagamento_id').val(response.forma_pagamento_padrao.codigo)
                $('#forma_pagamento').text(response.forma_pagamento_padrao.descricao)
                //SetParcelas()
            }

            // tipo de recebimento
            if(response.tipo_recebimento_padrao != null){
                $('.parcelas_tipo_recebimento').val(response.tipo_recebimento_padrao.codigo)
            }

            // Indicador de presença
            if(!$('#indicador_presenca').val() || !$('#cliente_id').val()){
                $('#indicador_presenca').val(response.indicador_presenca)
            }
        }else{
            $('#cliente_id').val('')
            $('#cliente').text('')
            $('#cliente_p').text('Cliente não encontrado')
        }
    })
}

function ListaClientes(){
    var params_get = { 
        // offset: data.start, 
        // limit: data.length, 
        // ordem: JSON.stringify([{campo : column_to_order, ordem : data.order[0].dir}]),
        texto: $('#m_busca-clientes').val(),
        ativo: 'S'
    };

    api_get('/cliente/', params_get).then(response => {
        let html = ''
        response.data.map(r=>{
            html += '<li class="list-group-item">'
            html += '    <b>Código:</b> <span>' + r.codigo + '</span><br>'
            html += '    <b>Nome:</b> <span>' + r.nome + '</span><br>'
            if(r.razao_social != r.apelido){
                html += '    <b>Apelido:</b> <span>' + r.apelido + '</span><br>'
            }
            html += '    <b>' + (r.tipo=='J'?'CNPJ':'CPF') + ':</b> <span>' + r.doc + '</span><br>'
            html += '    <b>Data de Cadastro:</b> <span>' + r.data_cadastro.split('-').reverse().join('/') + '</span><br>'
            html += '</li>'
        })
        $('#lista-clientes').html(html)
    })
}

function GetClienteMobile() {
    $("#modal-cliente").modal( "show" );
    
    ListaClientes();

    $('#m_busca-clientes').on('keyup', ()=>{
        ListaClientes();
    });

    $('#lista-clientes').on('click', 'li', function () {
        let lista = GetListSpan(this.childNodes)
        
        $("#cliente_id").val(lista[0].innerText);
        $("#cliente").text(lista[2].innerText + ' / ' + lista[1].innerText);
        $( "#modal-cliente" ).modal( "hide" );

        GetClienteId()
    });
}

export { GetClienteMobile }
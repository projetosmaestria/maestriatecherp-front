import { GetListSpan } from "./helper.js"
import { api_get } from "../../helpers/api/get.js";

function GetClienteId(){
    $('#cliente_spin').show()
    api_get('/cliente/'+$('#cliente_id').val(), { ativo: 'S' }).then(response => {
        $('#cliente_spin').hide()
        
        if(response != null){

            $('#cliente').text(response.codigo + " / " + response.nome);
            $('#cliente_p').text('');
            $('#pc_cliente').text(response.codigo + " / " + response.nome);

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
                api_get('/tabela_precos/', { padrao: 'S' }).then(tabelas => {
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

function ListaClientes(params = {}) {
    const defaultParams = { 
        texto: $('#m_busca-clientes').val(),
        ativo: 'S'
    };
    
    const params_get = {...defaultParams, ...params};

    api_get('/cliente/', params_get).then(response => {
        let html = '';
        response.data.forEach(r => {
            html += `
            <li class="list-group-item d-flex justify-content-between align-items-start" >
                <div class="ms-2 me-auto" data-id="${r.codigo}">
                    <div class="fw-bold">${r.nome} <small class="text-muted">#${r.codigo}</small></div>
                    <div class="cliente-info">
                        <span class="badge bg-${r.tipo=='J'?'info':'primary'}">${r.tipo=='J'?'CNPJ':'CPF'}: ${r.doc}</span>
                        ${r.razao_social != r.apelido ? `<div class="text-muted"><small>Apelido: ${r.apelido}</small></div>` : ''}
                        <div class="text-muted"><small>Cadastro: ${r.data_cadastro.split('-').reverse().join('/')}</small></div>
                    </div>
                </div>
                <button type="button" class="btn btn-sm btn-warning btn-edit-cliente" 
                        data-id="${r.codigo}"
                        data-toggle="modal" 
                        data-target="#modal-edit_cliente"
                        title="Alterar Cliente">
                    <i class="fas fa-edit"></i>
                </button>
            </li>`;
        });
        $('#lista-clientes').html(html);
    }).catch(error => {
        console.error('Erro ao carregar clientes:', error);
    });
}

function GetClienteMobile() {
    $("#modal-cliente").modal("show");
    
    ListaClientes();

    $('#m_busca-clientes').off('keyup').on('keyup', function() {
        ListaClientes({texto: $(this).val()});
    });

    $('#lista-clientes').off('click', 'li.list-group-item').on('click', 'li.list-group-item', function(e) {
        if ($(e.target).closest('.btn-edit-cliente').length) {
            return;
        }
        
        const $div = $(this).find('div[data-id]');
        const codigo = $div.data('id');
        const nome = $div.find('.fw-bold').contents().first().text().trim();
        const doc = $div.find('.badge').text();
        

        if (!codigo) {
            console.error('ID do cliente não encontrado no elemento:', $div);
            return;
        }

        $("#cliente_id").val(codigo);
        $("#cliente").text(`${nome} / ${doc}`);
        
        $("#modal-cliente").modal("hide");
        
        GetClienteId(codigo);
    });
}

function initClienteMobile() {
    $(document).off('click', '.btn-open-clientes').on('click', '.btn-open-clientes', GetClienteMobile);
}

$(document).ready(function() {
    initClienteMobile();
});

export { GetClienteMobile }
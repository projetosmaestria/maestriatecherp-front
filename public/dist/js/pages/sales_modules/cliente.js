import { GetListSpan } from "./helper.js"
import { api_get } from "../../helpers/api/get.js";
import { configurarListagemModalMobile } from "./helper_modal_paginacao.js";
import { definirPresenca, consumidorDoCliente } from "./campos_fiscais.js";
import { Impostos } from "./impostos.js";
import { conferirClienteEscolhido } from "../../general/sales/utils/travas_orcamento.js";

function GetClienteId(idInformado = null){
    let rawId = idInformado || $('#cliente_id').val();
    if (!rawId) return;
    rawId = String(rawId).trim();
    if (rawId.length > 1 && /[^a-zA-Z0-9\s]$/.test(rawId)) {
        rawId = rawId.slice(0, -1).trim();
    }

    $('#cliente_spin').show()
    api_get('/cliente/' + encodeURIComponent(rawId), { ativo: 'S' }).then(response => {
        $('#cliente_spin').hide()
        
        if(response != null && response.codigo){
            $('#cliente_id').val(response.codigo);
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
            
            // indicador de presença (índice do desktop → código da NF-e) e consumidor final do cadastro
            if(response.indicador_presenca >= 0){
                definirPresenca(response.indicador_presenca)
            }
            consumidorDoCliente(response)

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
                    if (tabelas && tabelas.data && tabelas.data.length > 0) {
                        tabelas_id.push(tabelas.data[0].codigo)
                        $('#tabela_id').val(tabelas.data[0].codigo)
                        $('#tabela').text(tabelas.data[0].descricao)
                    }
                })
            }

            // forma de pagamento
            if(response.forma_pagamento_padrao != null){
                $('#forma_pagamento_id').val(response.forma_pagamento_padrao.codigo)
                $('#forma_pagamento').text(response.forma_pagamento_padrao.descricao)
            }

            // tipo de recebimento: o padrão do cliente vale também para as parcelas geradas depois (ParcelasEventos)
            $('#tb_parcelas').attr('data-tipo-recebimento-padrao', response.tipo_recebimento_padrao ? response.tipo_recebimento_padrao.codigo : '')
            if(response.tipo_recebimento_padrao != null){
                $('.parcelas_tipo_recebimento').val(response.tipo_recebimento_padrao.codigo)
            }

            // Indicador de presença
            if(!$('#indicador_presenca').val() || !$('#cliente_id').val()){
                definirPresenca(response.indicador_presenca)
            }
            Impostos()
        }else{
            $('#cliente_id').val('')
            $('#cliente').text('')
            $('#cliente_p').text('Cliente não encontrado')
        }
    }).catch(err => {
        console.error("Erro ao buscar cliente por ID:", err);
        $('#cliente_spin').hide();
        $('#cliente_id').val('');
        $('#cliente').text('');
        $('#cliente_p').text('Cliente não encontrado');
    })
}

const clienteModalController = configurarListagemModalMobile({
    modalId: '#modal-cliente',
    inputId: '#m_busca-clientes',
    listaId: '#lista-clientes',
    endpoint: '/cliente/',
    getExtraParams: () => ({ ativo: 'S' }),
    placeholder: 'Buscar por código, nome ou CPF/CNPJ...',
    renderItem: (r) => `
        <li class="list-group-item d-flex justify-content-between align-items-start list-group-item-action" style="cursor: pointer;">
            <div class="ms-2 me-auto" data-id="${r.codigo}">
                <div class="font-weight-bold"><b>Código:</b> <span>${r.codigo}</span> - <span>${r.nome}</span></div>
                <div class="cliente-info small">
                    <span class="badge badge-${r.tipo=='J'?'info':'primary'}">${r.tipo=='J'?'CNPJ':'CPF'}: ${r.doc || r.cpf || r.cnpj || '-'}</span>
                    ${r.razao_social && r.razao_social != r.apelido ? `<div class="text-muted"><small>Razão: ${r.razao_social}</small></div>` : ''}
                    ${r.apelido ? `<div class="text-muted"><small>Apelido: ${r.apelido}</small></div>` : ''}
                </div>
            </div>
            <button type="button" class="btn btn-sm btn-warning btn-edit-cliente" 
                    data-id="${r.codigo}"
                    data-toggle="modal" 
                    data-target="#modal-edit_cliente"
                    title="Alterar Cliente">
                <i class="fas fa-edit"></i>
            </button>
        </li>`,
    onSelectItem: async (r) => {
        // Carteira do vendedor (001.18) e avisos de bloqueio antes de trocar o cliente da tela
        if (!(await conferirClienteEscolhido(r.codigo, $('#filial_id').val()))) return;
        $("#cliente_id").val(r.codigo);
        const docFormatado = r.doc || r.cpf || r.cnpj || '';
        $("#cliente").text(`${r.nome} ${docFormatado ? '/ ' + docFormatado : ''}`);
        GetClienteId(r.codigo);
    }
});

function GetClienteMobile() {
    clienteModalController.abrirModal();
}

function initClienteMobile() {
    $(document).off('click', '.btn-open-clientes').on('click', '.btn-open-clientes', GetClienteMobile);
}

$(document).ready(function() {
    initClienteMobile();
});

export { GetClienteMobile }
import { api_get } from "../../../helpers/api/get.js";
import { buscarVinculo } from "./outros_dados.js";

async function CarregaIntegracao(fornecedor = null, view = true){
    buscarVinculo('/tipo_recebimento/', fornecedor.tipo_pagamento_split_id).then(response => {
        if(response){
            $('#tipo_pagamento_split_id').val(response.codigo)
            $('#tipo_pagamento_split-texto').text(response.codigo + ' - ' + response.nome)
        }
    })

    buscarVinculo('/plano_financeiro/', fornecedor.plano_financeiro_split_id).then(response => {
        if(response){
            $('#plano_financeiro_split_id').val(response.codigo)
            $('#plano_financeiro_split-texto').text(response.codigo + ' - ' + response.nome)
        }
    })
    
    buscarVinculo('/centro_custo/', fornecedor.centro_custo_split_id).then(response => {
        if(response){
            $('#centro_custo_split_id').val(response.codigo)
            $('#centro_custo_split-texto').text(response.codigo + ' - ' + response.nome)
        }
    })
    
    buscarVinculo('/projeto/', fornecedor.projeto_split_id).then(response => {
        if(response){
            $('#projeto_split_id').val(response.id_projeto)
            $('#projeto_split-texto').text(response.id_projeto + ' - ' + response.descricao)
        }
    })
    
    buscarVinculo('/projeto_atividade/', fornecedor.atividade_split_id).then(response => {
        if(response){
            $('#atividade_split_id').val(response.id_atividade)
            $('#atividade_split-texto').text(response.id_atividade + ' - ' + response.descricao)
        }
    })
    
    $('#percentual_split').val(fornecedor.percentual_split)
    $('#projetoatividade_ct_receb_split')[0].checked = fornecedor.projetoatividade_ct_receb_split == 'S'

    // Marketplace
    for(let i = 0; i < fornecedor.marketplace.length; i++)
    {
        let marketplace = fornecedor.marketplace[i]

        let mktForn = await buscarVinculo('/fornecedor/', marketplace.marketplace_id)
        
        MarketplaceTb(
            marketplace.marketplace_id, 
            mktForn ? mktForn.codigo + ' - ' + mktForn.razao_social : marketplace.marketplace_id, 
            marketplace.marketplace,
            view
        )
    }
    
    // Mercos
    for(let i = 0; i < fornecedor.transportadora_mercos.length; i++)
    {
        let mercos = fornecedor.transportadora_mercos[i]

        let filial = await buscarVinculo('/empresa/', mercos.filial)
        
        TransportadoraMercosTb(
            mercos.filial, 
            filial ? filial.codigo + ' - ' + filial.razao_social : mercos.filial, 
            mercos.mercos_id, 
            mercos.descricao,
            view
        )
    }
}

function MarketplaceTb(marketplace_id, texto, marketplace, view = true){
    let id = 'transportadora_mercos_tb_' + Math.floor(Math.random()*10000000)

    let html = '<tr id="' + id + '">' +
        '<td><span class="marketplace_id" style="display:none">' + marketplace_id + '</span>' +
        '<span class="marketplace_id-texto">' + texto + '</span></td>' +
        '<td><span class="marketplace">' + marketplace + '</span></td>' +
        '<td>' + (view ? '<a href="javascript:void(0)" class="text-danger form_tf" onclick="TableItemRemove(\''+id+'\')"><i class="fa fa-trash"></i></a>' : '') + '</td>' +
    '</tr>'

    $('#marketplace_tb').append(html)
}

function MarketplaceAdd(){
    let erro = false

    if($('#marketplace_id').val() == '') {
        erro = true
        $('#marketplace_id-texto').addClass('is-invalid')
    }

    if($('#marketplace').val() == '') {
        erro = true
        $('#marketplace').addClass('is-invalid')
    }

    if(!erro)
    {
        MarketplaceTb(
            $('#marketplace_id').val(),
            $('#marketplace_id-texto').text(),
            $('#marketplace').val(),
        )

        $('#marketplace_id').val('')
        $('#marketplace_id-texto').text('')
        $('#marketplace').val('')

        $('#marketplace_id-texto').removeClass('is-invalid')
        $('#marketplace').removeClass('is-invalid')
    }
}

function SalvarIntegracao(fornecedor){
    fornecedor.marketplaces = []
    let marketplace_id = $('.marketplace_id')
    let marketplace = $('.marketplace')

    for(let i = 0; i < marketplace_id.length; i++)
    {
        fornecedor.marketplaces.push({
            marketplace_id: marketplace_id[i].innerText,
            marketplace: marketplace[i].innerText.toUpperCase(),
        })
    }

    fornecedor.transportadora_mercos = []
    let transportadora_mercos_filial = $('.transportadora_mercos_filial')
    let transportadora_mercos_id = $('.transportadora_mercos_id')
    let transportadora_mercos_descricao = $('.transportadora_mercos_descricao')

    for(let i = 0; i < transportadora_mercos_filial.length; i++)
    {
        fornecedor.transportadora_mercos.push({
            filial: transportadora_mercos_filial[i].innerText,
            mercos_id: transportadora_mercos_id[i].innerText.toUpperCase(),
            descricao: transportadora_mercos_descricao[i].innerText
        })
    }

    
    fornecedor.percentual_split = $('#percentual_split').val()
    fornecedor.tipo_pagamento_split_id = $('#tipo_pagamento_split_id').val()
    fornecedor.plano_financeiro_split_id = $('#plano_financeiro_split_id').val()
    fornecedor.centro_custo_split_id = $('#centro_custo_split_id').val()
    fornecedor.projetoatividade_ct_receb_split = $('#projetoatividade_ct_receb_split').is(":checked") ? 'S' : 'N'
    fornecedor.projeto_split_id = $('#projeto_split_id').val()
    fornecedor.atividade_split_id = $('#atividade_split_id').val()

    return fornecedor
}

function TransportadoraMercosTb(filial, texto, codigo, descricao, view = true){
    let id = 'transportadora_mercos_tb_' + Math.floor(Math.random()*10000000)

    let html = '<tr id="' + id + '">' +
        '<td><span class="transportadora_mercos_filial" style="display:none">' + filial + '</span>' +
        '<span class="transportadora_mercos_filial-texto">' + texto + '</span></td>' +
        '<td><span class="transportadora_mercos_id">' + codigo + '</span></td>' +
        '<td><span class="transportadora_mercos_descricao">' + descricao + '</span></td>' +
        '<td>' + (view ? '<a href="javascript:void(0)" class="text-danger" onclick="TableItemRemove(\''+id+'\')"><i class="fa fa-trash"></i></a>' : '') + '</td>' +
    '</tr>'

    $('#transportadora_mercos_filial_tb').append(html)
}

function TransportadoraMercosAdd(){
    let erro = false

    if($('#transportadora_mercos_filial').val() == '') {
        erro = true
        $('#transportadora_mercos_filial-texto').addClass('is-invalid')
    }

    if($('#transportadora_mercos_id').val() == '') {
        erro = true
        $('#transportadora_mercos_id').addClass('is-invalid')
    }

    if($('#transportadora_mercos_descricao').val() == '') {
        erro = true
        $('#transportadora_mercos_descricao').addClass('is-invalid')
    }

    if(!erro)
    {
        TransportadoraMercosTb(
            $('#transportadora_mercos_filial').val(),
            $('#transportadora_mercos_filial-texto').text(),
            $('#transportadora_mercos_id').val(),
            $('#transportadora_mercos_descricao').val()
        )

        $('#transportadora_mercos_filial').val('')
        $('#transportadora_mercos_filial-texto').text('')
        $('#transportadora_mercos_id').val('')
        $('#transportadora_mercos_descricao').val('')

        $('#transportadora_mercos_filial-texto').removeClass('is-invalid')
        $('#transportadora_mercos_id').removeClass('is-invalid')
        $('#transportadora_mercos_descricao').removeClass('is-invalid')
    }
}

export { CarregaIntegracao, SalvarIntegracao, TransportadoraMercosAdd, MarketplaceAdd }

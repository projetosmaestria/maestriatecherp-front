import { api_get } from "../../../helpers/api/get.js";
import { api_get_id } from "../../../helpers/api/get_id.js";

import { Datatable } from "./modal_datatable.js";

function ModalMarketplace(){
    let ajax = async (data, callback) => {
        var column_to_order = "";
        if(data.order[0].column == 0)
              column_to_order = "codigo";
        if(data.order[0].column == 1)
              column_to_order = "nome";

        var params_get = { 
              offset: data.start, 
              limit: data.length, 
              ordem: JSON.stringify([{campo : column_to_order, ordem : data.order[0].dir}]),
              texto : data.search.value,
              ativo: 'S'
        };
        
        api_get('/fornecedor/', params_get).then(response => {
              const objs = [];
              
              $.each(response.data, function (index, value) {
                    let obj = [];
                    obj.push(value.codigo);
                    obj.push(value.razao_social);
                    objs.push(obj);
              });
              var json_data = {
                    "draw"            : data.draw,  
                    "recordsTotal"    : response.total,  
                    "recordsFiltered" : response.total, 
                    "data"            : objs
              };
              
              callback(json_data);
        })
    }

    Datatable('marketplace_id', 'marketplace_id-texto', ajax)
}

function ModalFilial(){
    let ajax = async (data, callback) => {
        var column_to_order = "";
        if(data.order[0].column == 0)
              column_to_order = "codigo";
        if(data.order[0].column == 1)
              column_to_order = "nome";

        var params_get = { 
              offset: data.start, 
              limit: data.length, 
              ordem: JSON.stringify([{campo : column_to_order, ordem : data.order[0].dir}]),
              texto : data.search.value,
              ativo: 'S'
        };
        
        api_get('/empresa/', params_get).then(response => {
              const objs = [];
              
              $.each(response.data, function (index, value) {
                    let obj = [];
                    obj.push(value.codigo);
                    obj.push(value.razao_social);
                    objs.push(obj);
              });
              var json_data = {
                    "draw"            : data.draw,  
                    "recordsTotal"    : response.total,  
                    "recordsFiltered" : response.total, 
                    "data"            : objs
              };
              
              callback(json_data);
        })
    }

    Datatable('transportadora_mercos_filial', 'transportadora_mercos_filial-texto', ajax)
}

function ModalTipoPgtoInt(){
    let ajax = async (data, callback) => {
        var column_to_order = "";
        if(data.order[0].column == 0)
              column_to_order = "codigo";
        if(data.order[0].column == 1)
              column_to_order = "nome";

        var params_get = { 
              offset: data.start, 
              limit: data.length, 
              ordem: JSON.stringify([{campo : column_to_order, ordem : data.order[0].dir}]),
              texto : data.search.value,
              ativo: 'S'
        };
        
        api_get('/tipo_recebimento/', params_get).then(response => {
              const objs = [];
              
              $.each(response.data, function (index, value) {
                    let obj = [];
                    obj.push(value.codigo);
                    obj.push(value.nome);
                    objs.push(obj);
              });
              var json_data = {
                    "draw"            : data.draw,  
                    "recordsTotal"    : response.total,  
                    "recordsFiltered" : response.total, 
                    "data"            : objs
              };
              
              callback(json_data);
        })
    }

    Datatable('tipo_pagamento_split_id', 'tipo_pagamento_split-texto', ajax)
}

function ModalPlanoFinanceiroInt(){
    let ajax = async (data, callback) => {
        var column_to_order = "";
        if(data.order[0].column == 0)
              column_to_order = "codigo";
        if(data.order[0].column == 1)
              column_to_order = "nome";

        var params_get = { 
              offset: data.start, 
              limit: data.length, 
              ordem: JSON.stringify([{campo : column_to_order, ordem : data.order[0].dir}]),
              texto : data.search.value,
              ativo: 'S'
        };
        
        api_get('/plano_financeiro/', params_get).then(response => {
              const objs = [];
              
              $.each(response.data, function (index, value) {
                    let obj = [];
                    obj.push(value.codigo);
                    obj.push(value.nome);
                    objs.push(obj);
              });
              var json_data = {
                    "draw"            : data.draw,  
                    "recordsTotal"    : response.total,  
                    "recordsFiltered" : response.total, 
                    "data"            : objs
              };
              
              callback(json_data);
        })
    }

    Datatable('plano_financeiro_split_id', 'plano_financeiro_split-texto', ajax)
}

function ModalCentrosCustoInt(){
    let ajax = async (data, callback) => {
        var column_to_order = "";
        if(data.order[0].column == 0)
              column_to_order = "codigo";
        if(data.order[0].column == 1)
              column_to_order = "nome";

        var params_get = { 
              offset: data.start, 
              limit: data.length, 
              ordem: JSON.stringify([{campo : column_to_order, ordem : data.order[0].dir}]),
              texto : data.search.value,
              ativo: 'S'
        };
        
        api_get('/centro_custo/', params_get).then(response => {
              const objs = [];
              
              $.each(response.data, function (index, value) {
                    let obj = [];
                    obj.push(value.codigo);
                    obj.push(value.nome);
                    objs.push(obj);
              });
              var json_data = {
                    "draw"            : data.draw,  
                    "recordsTotal"    : response.total,  
                    "recordsFiltered" : response.total, 
                    "data"            : objs
              };
              
              callback(json_data);
        })
    }

    Datatable('centro_custo_split_id', 'centro_custo_split-texto', ajax)
}

function ModalProjetoInt(){
    let ajax = async (data, callback) => {
        var column_to_order = "";
        if(data.order[0].column == 0)
            column_to_order = "id_projeto";
        if(data.order[0].column == 1)
            column_to_order = "descricao";

        var params_get = { 
            offset: data.start, 
            limit: data.length, 
            ordem: JSON.stringify([{campo : column_to_order, ordem : data.order[0].dir}]),
            texto : data.search.value,
            ativo: 'S'
        };
        
        api_get('/projeto/', params_get).then(response => {
            const objs = [];
            
            $.each(response.data, function (index, value) {
                let obj = [];
                obj.push(value.id_projeto);
                obj.push(value.descricao);
                objs.push(obj);
            });
            var json_data = {
                "draw"            : data.draw,  
                "recordsTotal"    : response.total,  
                "recordsFiltered" : response.total, 
                "data"            : objs
            };
            
            callback(json_data);
        })
    }

    Datatable('projeto_split_id', 'projeto_split-texto', ajax)
}

function ModalAtividadeInt(){
    let ajax = async (data, callback) => {
        var column_to_order = "";
        if(data.order[0].column == 0)
            column_to_order = "id_atividade";
        if(data.order[0].column == 1)
            column_to_order = "descricao";

        var params_get = { 
            offset: data.start, 
            limit: data.length, 
            ordem: JSON.stringify([{campo : column_to_order, ordem : data.order[0].dir}]),
            texto : data.search.value,
            id_projeto: $('#projeto_split_id').val()
        };
        
        api_get('/projeto_atividade/', params_get).then(response => {
            const objs = [];
            
            $.each(response.data, function (index, value) {
                let obj = [];
                obj.push(value.id_atividade);
                obj.push(value.descricao);
                objs.push(obj);
            });
            var json_data = {
                "draw"            : data.draw,  
                "recordsTotal"    : response.total,  
                "recordsFiltered" : response.total, 
                "data"            : objs
            };
            
            callback(json_data);
        })
    }

    Datatable('atividade_split_id', 'atividade_split-texto', ajax)
}

async function CarregaIntegracao(fornecedor = null, view = true){
    api_get_id('/tipo_recebimento/', fornecedor.tipo_pagamento_split_id).then(response => {
        if(response){
            $('#tipo_pagamento_split_id').val(response.codigo)
            $('#tipo_pagamento_split-texto').text(response.codigo + ' - ' + response.nome)
        }
    })

    api_get_id('/plano_financeiro/', fornecedor.plano_financeiro_split_id).then(response => {
        if(response){
            $('#plano_financeiro_split_id').val(response.codigo)
            $('#plano_financeiro_split-texto').text(response.codigo + ' - ' + response.nome)
        }
    })
    
    api_get_id('/centro_custo/', fornecedor.centro_custo_split_id).then(response => {
        if(response){
            $('#centro_custo_split_id').val(response.codigo)
            $('#centro_custo_split-texto').text(response.codigo + ' - ' + response.nome)
        }
    })
    
    api_get_id('/projeto/', fornecedor.projeto_split_id).then(response => {
        if(response){
            $('#projeto_split_id').val(response.id_projeto)
            $('#projeto_split-texto').text(response.id_projeto + ' - ' + response.descricao)
        }
    })
    
    api_get_id('/projeto_atividade/', fornecedor.atividade_split_id).then(response => {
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

        let mktForn = await api_get_id('/fornecedor/', marketplace.marketplace_id)
        
        MarketplaceTb(
            marketplace.marketplace_id, 
            mktForn.codigo + ' - ' + mktForn.razao_social, 
            marketplace.marketplace,
            view
        )
    }
    
    // Mercos
    for(let i = 0; i < fornecedor.transportadora_mercos.length; i++)
    {
        let mercos = fornecedor.transportadora_mercos[i]

        let filial = await api_get_id('/empresa/', mercos.filial)
        
        TransportadoraMercosTb(
            mercos.filial, 
            filial.codigo + ' - ' + filial.razao_social, 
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

export { 
    ModalMarketplace, ModalTipoPgtoInt, ModalPlanoFinanceiroInt, ModalCentrosCustoInt, ModalProjetoInt, ModalAtividadeInt, CarregaIntegracao, SalvarIntegracao, ModalFilial,
    TransportadoraMercosAdd, MarketplaceAdd
 }
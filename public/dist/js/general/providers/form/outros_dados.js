import { api_get } from "../../../helpers/api/get.js";
import { api_get_id } from "../../../helpers/api/get_id.js";

import { Datatable } from "./modal_datatable.js";

function ModalAtividades(){
    let ajax = async (data, callback) => {
        var column_to_order = "";
        if(data.order[0].column == 0)
              column_to_order = "cnae";
        if(data.order[0].column == 1)
              column_to_order = "nome";

        var params_get = { 
              offset: data.start, 
              limit: data.length, 
              ordem: JSON.stringify([{campo : column_to_order, ordem : data.order[0].dir}]),
              texto : data.search.value
        };
        
        api_get('/atividade/', params_get).then(response => {
              const objs = [];
              
              $.each(response.data, function (index, value) {
                    let obj = [];
                    obj.push(value.codigo);
                    obj.push(value.cnae);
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

    Datatable('cnae', 'cnae-texto', ajax, 0, 1)
}

function ModalClientes(){
    let ajax = async (data, callback) => {
        var column_to_order = "";
        if(data.order[0].column == 0)
              column_to_order = "codigo";
        if(data.order[0].column == 1)
              column_to_order = "nome";
        if(data.order[0].column == 2)
              column_to_order = "doc";

        var params_get = { 
              offset: data.start, 
              limit: data.length, 
              ordem: JSON.stringify([{campo : column_to_order, ordem : data.order[0].dir}]),
              texto : data.search.value,
              ativo: 'S'
        };
        
        api_get('/cliente/', params_get).then(response => {
            const objs = [];
            
            $.each(response.data, function (index, value) {
                let doc = (value.tipo=='J'?'CNPJ':'CPF') + ': ' + value.doc
                let obj = [];
                obj.push(value.codigo);
                obj.push(value.nome);
                obj.push(doc);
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

    Datatable('cliente_copia_id', 'cliente_copia-texto', ajax)
}

function ModalTransportadoras(){
    let ajax = async (data, callback) => {
        var column_to_order = "";
        if(data.order[0].column == 0)
              column_to_order = "codigo";
        if(data.order[0].column == 1)
              column_to_order = "razao_social";

        var params_get = { 
              offset: data.start, 
              limit: data.length, 
              ordem: JSON.stringify([{campo : column_to_order, ordem : data.order[0].dir}]),
              texto : data.search.value,
              ativ_empr: 'P',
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

    Datatable('transportadora_id', 'transportadora-texto', ajax)
}

function ModalRedeGrupos(){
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
        
        api_get('/rede_grupo/', params_get).then(response => {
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

    Datatable('rede_grupo_id', 'rede_grupo-texto', ajax)
}

function ModalDeparts(){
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

    Datatable('depart_id', 'depart-texto', ajax)
}

function ModalCentrosCusto(){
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

    Datatable('centro_custo_id', 'centro_custo-texto', ajax)
}

function ModalProjetos(){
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

    Datatable('projeto_id', 'projeto-texto', ajax)
}

function ModalProjetoAtividades(){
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
            id_projeto: $('#projeto_id').val()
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

    Datatable('atividade_id', 'atividade-texto', ajax)
}

function ModalFormaPgtoCA(){
    let ajax = async (data, callback) => {
        var column_to_order = "";
        if(data.order[0].column == 0)
              column_to_order = "codigo";
        if(data.order[0].column == 1)
              column_to_order = "descricao";

        var params_get = { 
              offset: data.start, 
              limit: data.length, 
              ordem: JSON.stringify([{campo : column_to_order, ordem : data.order[0].dir}]),
              texto : data.search.value,
              ativo: 'S'
        };
        
        api_get('/forma_pagamento/', params_get).then(response => {
              const objs = [];
              
              $.each(response.data, function (index, value) {
                    let obj = [];
                    obj.push(value.codigo);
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

    Datatable('forma_pgto_compra_automatica_id', 'forma_pgto_compra_automatica-texto', ajax)
}

function ModalTipoPgtoCA(){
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

    Datatable('tipo_pgto_compra_automatica_id', 'tipo_pgto_compra_automatica-texto', ajax)
}

async function CarregaOutrosDados(fornecedor = null, view = true) {
    if (fornecedor != null)
    {
        api_get_id('/atividade/', fornecedor.cnae).then(response => {
            if(response){
                $('#cnae').val(response.codigo)
                $('#cnae-texto').text(response.cnae + ' - ' + response.nome)
            }
        })
        
        api_get_id('/cliente/', fornecedor.cliente_copia_id).then(response => {
            if(response){
                $('#cliente_copia_id').val(response.codigo)
                $('#cliente_copia-texto').text(response.codigo + ' - ' + response.nome)
            }
        })
        
        api_get_id('/fornecedor/', fornecedor.transportadora_id).then(response => {
            if(response){
                $('#transportadora_id').val(response.codigo)
                $('#transportadora-texto').text(response.codigo + ' - ' + response.razao_social)
            }
        })
        
        api_get_id('/rede_grupo/', fornecedor.rede_grupo_id).then(response => {
            if(response){
                $('#rede_grupo_id').val(response.codigo)
                $('#rede_grupo-texto').text(response.codigo + ' - ' + response.nome)
            }
        })
        
        api_get_id('/centro_custo/', fornecedor.depart_id).then(response => {
            if(response){
                $('#depart_id').val(response.codigo)
                $('#depart-texto').text(response.codigo + ' - ' + response.nome)
            }
        })
        
        api_get_id('/plano_financeiro/', fornecedor.centro_custo_id).then(response => {
            if(response){
                $('#centro_custo_id').val(response.codigo)
                $('#centro_custo-texto').text(response.codigo + ' - ' + response.nome)
            }
        })
        
        api_get_id('/projeto/', fornecedor.projeto_id).then(response => {
            if(response){
                $('#projeto_id').val(response.id_projeto)
                $('#projeto-texto').text(response.id_projeto + ' - ' + response.descricao)
            }
        })
        
        api_get_id('/projeto_atividade/', fornecedor.atividade_id).then(response => {
            if(response){
                $('#atividade_id').val(response.id_atividade)
                $('#atividade-texto').text(response.id_atividade + ' - ' + response.descricao)
            }
        })
        
        api_get_id('/forma_pagamento/', fornecedor.forma_pgto_compra_automatica_id).then(response => {
            if(response){
                $('#forma_pgto_compra_automatica_id').val(response.codigo)
                $('#forma_pgto_compra_automatica-texto').text(response.codigo + ' - ' + response.descricao)
            }
        })

        api_get_id('/tipo_recebimento/', fornecedor.tipo_pgto_compra_automatica_id).then(response => {
            if(response){
                $('#tipo_pgto_compra_automatica_id').val(response.codigo)
                $('#tipo_pgto_compra_automatica-texto').text(response.codigo + ' - ' + response.nome)
            }
        })



        
        $('#observacoes').val(fornecedor.observacoes)
        $('#observacoes2').val(fornecedor.observacoes2)
    
        $('#email_compra_automatica').val(fornecedor.email_compra_automatica)
        $('#prev_entrega_compra_automatica').val(fornecedor.prev_entrega_compra_automatica)
        
        for(let i = 0; i < fornecedor.prazo_entrega_estado.length; i++)
        {
            let prazo = fornecedor.prazo_entrega_estado[i]
            PrazoEntregaEstadoTb(
                prazo.estado,
                prazo.capital_interior,
                prazo.prazo,
                view
            )
        }
    }

}

function SalvarOutrosDados(fornecedor){
    fornecedor.cnae = $('#cnae').val()
    fornecedor.cliente_copia_id = $('#cliente_copia_id').val()
    fornecedor.transportadora_id = $('#transportadora_id').val()
    fornecedor.rede_grupo_id = $('#rede_grupo_id').val()
    fornecedor.depart_id = $('#depart_id').val()
    fornecedor.centro_custo_id = $('#centro_custo_id').val()
    fornecedor.projeto_id = $('#projeto_id').val()
    fornecedor.atividade_id = $('#atividade_id').val()
    
    fornecedor.observacoes = $('#observacoes').val()
    fornecedor.observacoes2 = $('#observacoes2').val()

    fornecedor.email_compra_automatica = $('#email_compra_automatica').val()
    fornecedor.prev_entrega_compra_automatica = $('#prev_entrega_compra_automatica').val()
    
    fornecedor.forma_pgto_compra_automatica_id = $('#forma_pgto_compra_automatica_id').val()
    fornecedor.tipo_pgto_compra_automatica_id = $('#tipo_pgto_compra_automatica_id').val()


    fornecedor.prazo_entrega_estado = []
    let prazo_estado_uf = $('.prazo_estado_uf')
    let prazo_estado_local = $('.prazo_estado_local')
    let prazo_estado_dias = $('.prazo_estado_dias')

    for(let i = 0; i < prazo_estado_uf.length; i++)
    {
        fornecedor.prazo_entrega_estado.push({
            estado: prazo_estado_uf[i].innerText,
            capital_interior: prazo_estado_local[i].innerText.toUpperCase(),
            prazo: prazo_estado_dias[i].innerText
        })
    }


    return fornecedor
}

function PrazoEntregaEstadoTb(uf, local, dias, view = true){
    let id = 'prazo_estado_tb_' + Math.floor(Math.random()*10000000)
    let html = '<tr id="' + id + '">' +
        '<td><span class="prazo_estado_uf">' + uf + '</span></td>' +
        '<td><span class="prazo_estado_local">' + local + '</span></td>' +
        '<td><span class="prazo_estado_dias">' + dias + '</span></td>' +
        '<td>' + (view ? '<a href="javascript:void(0)" class="text-danger" onclick="TableItemRemove(\''+id+'\')"><i class="fa fa-trash"></i></a>' : '') + '</td>' +
    '</tr>'

    $('#prazo_estado_tb').append(html)
}

function PrazoEntregaEstadoAdd(){
    let erro = false

    if($('#prazo_estado_uf').val() == '') {
        erro = true
        $('#prazo_estado_uf').addClass('is-invalid')
    }

    if($('#prazo_estado_local').val() == '') {
        erro = true
        $('#prazo_estado_local').addClass('is-invalid')
    }

    if($('#prazo_estado_dias').val() == '') {
        erro = true
        $('#prazo_estado_dias').addClass('is-invalid')
    }

    if(!erro)
    {
        PrazoEntregaEstadoTb(
            $('#prazo_estado_uf').val(),
            $('#prazo_estado_local').val(),
            $('#prazo_estado_dias').val()
        )

        $('#prazo_estado_uf').val('')
        //$('#prazo_estado_local').val('')
        $('#prazo_estado_dias').val('')

        $('#prazo_estado_uf').removeClass('is-invalid')
        $('#prazo_estado_local').removeClass('is-invalid')
        $('#prazo_estado_dias').removeClass('is-invalid')
    }
}

export { CarregaOutrosDados, SalvarOutrosDados, PrazoEntregaEstadoAdd, 
    ModalAtividades, ModalClientes, ModalTransportadoras, ModalRedeGrupos, ModalDeparts, ModalCentrosCusto, ModalProjetos, ModalProjetoAtividades, ModalFormaPgtoCA, ModalTipoPgtoCA }
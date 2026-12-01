import { api_get } from "../../../helpers/api/get.js";
import { api_get_id } from "../../../helpers/api/get_id.js";

// Vínculo vazio ou zerado (0 = "sem vínculo" no SAX desktop) não é consultado; resposta vazia ou
// erro da API também não quebram a tela (o campo só fica em branco).
async function buscarVinculo(endpoint, id) {
    const codigo = id === undefined || id === null ? "" : String(id).trim();
    if (codigo === "" || codigo === "0") return null;
    try {
        const resposta = await api_get_id(endpoint, codigo);
        return resposta && typeof resposta === "object" ? resposta : null;
    } catch (erro) {
        console.warn("Não foi possível carregar " + endpoint + codigo, erro);
        return null;
    }
}

async function CarregaOutrosDados(fornecedor = null, view = true) {
    if (fornecedor != null)
    {
        buscarVinculo('/atividade/', fornecedor.cnae).then(response => {
            if(response){
                $('#cnae').val(response.codigo)
                $('#cnae-texto').text(response.cnae + ' - ' + response.nome)
            }
        })
        
        buscarVinculo('/cliente/', fornecedor.cliente_copia_id).then(response => {
            if(response){
                $('#cliente_copia_id').val(response.codigo)
                $('#cliente_copia-texto').text(response.codigo + ' - ' + response.nome)
            }
        })
        
        buscarVinculo('/fornecedor/', fornecedor.transportadora_id).then(response => {
            if(response){
                $('#transportadora_id').val(response.codigo)
                $('#transportadora-texto').text(response.codigo + ' - ' + response.razao_social)
            }
        })
        
        buscarVinculo('/rede_grupo/', fornecedor.rede_grupo_id).then(response => {
            if(response){
                $('#rede_grupo_id').val(response.codigo)
                $('#rede_grupo-texto').text(response.codigo + ' - ' + response.nome)
            }
        })
        
        buscarVinculo('/centro_custo/', fornecedor.depart_id).then(response => {
            if(response){
                $('#depart_id').val(response.codigo)
                $('#depart-texto').text(response.codigo + ' - ' + response.nome)
            }
        })
        
        buscarVinculo('/plano_financeiro/', fornecedor.centro_custo_id).then(response => {
            if(response){
                $('#centro_custo_id').val(response.codigo)
                $('#centro_custo-texto').text(response.codigo + ' - ' + response.nome)
            }
        })
        
        buscarVinculo('/projeto/', fornecedor.projeto_id).then(response => {
            if(response){
                $('#projeto_id').val(response.id_projeto)
                $('#projeto-texto').text(response.id_projeto + ' - ' + response.descricao)
            }
        })
        
        buscarVinculo('/projeto_atividade/', fornecedor.atividade_id).then(response => {
            if(response){
                $('#atividade_id').val(response.id_atividade)
                $('#atividade-texto').text(response.id_atividade + ' - ' + response.descricao)
            }
        })
        
        buscarVinculo('/forma_pagamento/', fornecedor.forma_pgto_compra_automatica_id).then(response => {
            if(response){
                $('#forma_pgto_compra_automatica_id').val(response.codigo)
                $('#forma_pgto_compra_automatica-texto').text(response.codigo + ' - ' + response.descricao)
            }
        })

        buscarVinculo('/tipo_recebimento/', fornecedor.tipo_pgto_compra_automatica_id).then(response => {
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

export { CarregaOutrosDados, SalvarOutrosDados, PrazoEntregaEstadoAdd, buscarVinculo }

import { api_get_id } from "../../helpers/api/get_id.js";
import { api_put } from "../../helpers/api/put.js";
import { ModalRegioes, ModalVendedores } from "./utils/datatable.js";

function Add() {
    let erro = false
    let ibge = $('#tb_ibge').val()
    let cidade = $('#tb_cidade').val()
    let uf = $('#tb_estado').val()
    
    if (ibge == '') {
        $('#tb_ibge').addClass('is-invalid')
        erro = true
    }
    if (cidade == '') {
        $('#tb_cidade').addClass('is-invalid')
        erro = true
    }
    if (uf == '') {
        $('#tb_estado').addClass('is-invalid')
        erro = true
    }

    if (!erro)
    {
        AddTabela({
            id: Math.floor(Math.random()*10000000),
            ibge,
            cidade,
            uf,
        })

        $('table .form-control').val('')
        $('table .form-control').removeClass('is-invalid')
    }
}

function AddTabela(cidade) {
    $('#tb_cidades').append(
        '<tr id="tr_' + cidade.id + '">' +
            '<td class="tb_ibge">' + cidade.ibge + '</td>' +
            '<td class="tb_cidade">' + cidade.cidade + '</td>' +
            '<td class="tb_estado">' + cidade.uf + '</td>' +
            '<td><a href="javascript:void(0)" class="text-danger" onclick="TableItemRemove(\'tr_' + cidade.id + '\')"><i class="fa fa-trash"></i></a></td>' +
        '</tr>')
}

$(function () {
    api_get_id('/subregiao/', $("#id").val()).then(async response => {
        $('#nome').val(response.nome)
        $('#regiao_id').val(response.regiao_id)
        $('#vendedor_id').val(response.vendedor_id)

        if(response.regiao)
            $('#regiao-texto').text(response.regiao.codigo + ' - ' + response.regiao.nome)
        
        if(response.vendedor)
            $('#vendedor-texto').text(response.vendedor.codigo + ' - ' + response.vendedor.nome)
        
        if(response.cidades)
            for(let i = 0; i < response.cidades.length; i++)
                AddTabela(response.cidades[i])
            
    })

    $('form').on('submit', function(e){
        e.preventDefault();
        
        var form = $(this)[0];
        var body = {
            codigo: $('#id').val(),
            nome: $('#descricao').val(),
            regiao_id: $('#regiao_id').val(),
            vendedor_id: $('#vendedor_id').val(),
            cidades: []
        };

        let tb_ibge = $('.tb_ibge')
        let tb_cidade = $('.tb_cidade')
        let tb_estado = $('.tb_estado')
        
        for(let i = 0; i < tb_ibge.length; i++)
        {
            body.cidades.push({
                ibge: tb_ibge[i].innerText,
                cidade: tb_cidade[i].innerText.toUpperCase(),
                uf: tb_estado[i].innerText
            })
        }
        
        api_put('/subregiao/', $("#id").val(), JSON.stringify(body)).then(response => {
            toastr["success"]("Colaborador #"+$("#id").val()+" editado.", "Sucesso");
            //window.history.back();
            location.href = '/general/Subregions'
        });
    });
    
    $('#regiao-texto').on('click', ()=>{ ModalRegioes() })
    $('#regiao-buscar').on('click', ()=>{ ModalRegioes() })

    $('#vendedor-texto').on('click', ()=>{ ModalVendedores() })
    $('#vendedor-buscar').on('click', ()=>{ ModalVendedores() })

    $('#btn_add').on('click', ()=>{ Add() })
});

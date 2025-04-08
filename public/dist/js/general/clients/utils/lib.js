import { api_get_id } from "../../../helpers/api/get_id.js";
import { api_put } from "../../../helpers/api/put.js";
import { api_post } from "../../../helpers/api/post.js";

function Add() {
    let erro = false
    let nome = $('#tb_nome').val()
    let telefone = $('#tb_telefone').val()
    let email = $('#tb_email').val()
    let observacoes = $('#tb_observacoes').val()
    
    if (nome == '') {
        $('#tb_nome').addClass('is-invalid')
        erro = true
    }

    if (!erro)
    {
        AddTabela({
            id: Math.floor(Math.random()*10000000),
            codigo: '',
            nome,
            telefone,
            email,
            observacoes,
        })

        $('table .form-control').val('')
        $('table .form-control').removeClass('is-invalid')
    }
}

function AddTabela(contato, remover = true) {
    $('#tb_contatos').append(
        '<tr id="tr_' + contato.id + '">' +
            '<td class="tb_codigo">' + contato.codigo + '</td>' +
            '<td class="tb_nome">' + contato.nome + '</td>' +
            '<td class="tb_telefone">' + contato.telefone + '</td>' +
            '<td class="tb_email">' + contato.email + '</td>' +
            '<td class="tb_observacoes">' + contato.observacoes + '</td>' +
            '<td>' + (remover ? '<a href="javascript:void(0)" class="text-danger" onclick="TableItemRemove(\'tr_' + contato.id + '\')"><i class="fa fa-trash"></i></a>' : '') + '</td>' +
        '</tr>')
}

function Carregar(editar = true){
    api_get_id('/cliente/', $("#id").val()).then(response => {
        if(response.ativo == 'S') {
            $("input[data-bootstrap-switch]").bootstrapSwitch('state', true);
        } else {
            $("input[data-bootstrap-switch]").bootstrapSwitch('state', false);
        }
        $("input[name=nome]").val(response.nome);
        $("input[name=apelido]").val(response.apelido);
        $("input[name=doc]").val(response.doc);
        $("input[name=rg]").val(response.rg);
        $('input[name="telefone"]').val(response.telefone);
        $('input[name="email"]').val(response.email);
        $('input[name="cep"]').val(response.cep);
        $('input[name="logradouro"]').val(response.endereco);
        $('input[name="numero"]').val(response.numero);
        $('input[name="bairro"]').val(response.bairro);
        $('input[name="complemento"]').val(response.complemento);
        $('input[name="cidade"]').val(response.cidade);
        $('select[name="estado"]').val(response.estado);
        $('input[name="codibge"]').val(response.codigo_ibge);

        $("input[name=tipo][value=" + response.tipo + "]").prop('checked', true).trigger('change');
        if (response.tipo == "F") {
            $("input[name=doc]").inputmask("999.999.999-99");
        } else {
            $("input[name=doc]").inputmask("99.999.999/9999-99");
        }
        
        if (response.subregioes.length > 0)
        {
            $('#subregiao_id').val(response.subregioes[0].subregiao_id)
            api_get_id('/subregiao/', response.subregioes[0].subregiao_id).then(result => {
                $('#subregiao-texto').text(
                    result.codigo + ' - ' + result.nome
                )
            })
        }

        for(let i = 0; i < response.contatos.length; i++)
        {
            AddTabela({
                codigo: response.contatos[0].codigo,
                nome: response.contatos[0].nome,
                telefone: response.contatos[0].telefone,
                email: response.contatos[0].email,
                observacoes: response.contatos[0].observacoes,
            }, editar)
        }
    })
}

function Salvar(create = true){
    let subregioes = []
    if ($('#subregiao_id').val() != '')
        subregioes.push({ subregiao_id: $('#subregiao_id').val() })

    let contatos = []
    let tb_codigo = $('.tb_codigo')
    let tb_nome = $('.tb_nome')
    let tb_telefone = $('.tb_telefone')
    let tb_email = $('.tb_email')
    let tb_observacoes = $('.tb_observacoes')
    
    for(let i = 0; i < tb_nome.length; i++)
    {
        contatos.push({
            codigo: tb_codigo[i].innerText,
            nome: tb_nome[i].innerText,
            telefone: tb_telefone[i].innerText,
            email: tb_email[i].innerText,
            observacoes: tb_observacoes[i].innerText
        })
    }

    var body = {
        codigo: $('input[name="id"]').val(),
        tipo: $('input[name="tipo"]').val(),
        nome: $('input[name="nome"]').val(),
        apelido: $('input[name="apelido"]').val(),
        doc: $('input[name="doc"]').val(),
        rg: $('input[name="rg"]').val(),
        ativo: $('[name="ativo"]').is(":checked") ? 'S' : 'N',
        telefone: $('input[name="telefone"]').val(),
        email: $('input[name="email"]').val(),
        cep: $('input[name="cep"]').val(),
        endereco: $('input[name="logradouro"]').val(),
        numero: $('input[name="numero"]').val(),
        bairro: $('input[name="bairro"]').val(),
        complemento: $('input[name="complemento"]').val(),
        cidade: $('input[name="cidade"]').val(),
        estado: $('select[name="estado"]').val(),
        codigo_ibge: $('input[name="codibge"]').val(),
        subregioes,
        contatos,

        vendedor_id: 0,
		pais: 1058,
		observacoes: '',
		obs_bancaria: '',
		obs_comercial1: '',
		obs_comercial2: '',
		obs_comercial3: '',
		obs_pessoal: '',
		indicador_presenca: 0,
		rede_grupo_id: 0,
		transportadora_id: 0,
		forma_pagamento_id: 0,
		tipo_recebimento_id: 0,
    }
    
    if (create)
        api_post('/cliente/', JSON.stringify(body)).then(response => {
            toastr["success"]("Cliente #"+$("#id").val()+" editado.", "Sucesso");
            //window.history.back();
            location.href = '/general/clients'
        });
    else
        api_put('/cliente/', $("#id").val(), JSON.stringify(body)).then(response => {
            toastr["success"]("Cliente #"+$("#id").val()+" editado.", "Sucesso");
            //window.history.back();
            location.href = '/general/clients'
        });
}

export { Add, AddTabela, Carregar, Salvar };
import { api_post } from "../../helpers/api/post.js";

$(function () {
    $("input[data-bootstrap-switch]").each(function(){
        $(this).bootstrapSwitch('state', $(this).prop('checked'));
    });

    $('form').on('submit', function(e){
        e.preventDefault();
        var form = $(this)[0];
        var body = JSON.stringify({
            razao_social: $('input[name="razao_social"]').val(),
            nome_fantasia: $('input[name="nome_fantasia"]').val(),
            fis_jur: $('select[name="fis_jur"]').val(),
            regime_tribut: $('select[name="regime_tribut"]').val(),
            ativ_empr: $('select[name="ativ_empr"]').val(),
            cnpj: $('input[name="cnpj"]').val(),
            contrib: $('input[name="contrib"]').val(),
            para_consumo: $('input[name="para_consumo"]').val(),
            inscricao: $('input[name="inscricao"]').val(),
            cod_cidade_ibge: $('input[name="cod_cidade_ibge"]').val(),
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
            suframa: $('input[name="suframa"]').val(),
            pais: '1058'
        });

        api_post('/fornecedor/', body).then(response => {
            // toastr["success"]("Fornecedor #"+response.codigo+" criado.", "Sucesso");
            // window.history.back();
            location.href('/general/providers')
        });
    });
});



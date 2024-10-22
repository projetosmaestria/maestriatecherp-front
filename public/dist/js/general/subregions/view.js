import { api_get_id } from "../../helpers/api/get_id.js";

function AddTabela(cidade) {
    $('#tb_cidades').append(
        '<tr id="tr_' + cidade.id + '">' +
            '<td class="tb_ibge">' + cidade.ibge + '</td>' +
            '<td class="tb_cidade">' + cidade.cidade + '</td>' +
            '<td class="tb_estado">' + cidade.uf + '</td>' +
            '<td></td>' +
        '</tr>')
}

$(function () {
    api_get_id('/subregiao/', $("#id").val()).then(response => {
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

    $('span.form-control').attr('style','background:#e9ecef')
    $('.input-group-append').hide('input-group-append')
    $('table .form-control').hide('input-group-append')
    $('table a').hide('input-group-append')
    $('#btn_add').hide('input-group-append')
});

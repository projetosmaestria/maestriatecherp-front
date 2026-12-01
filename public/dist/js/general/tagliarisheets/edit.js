import { api_get } from "../../helpers/api/get.js";
import { api_get_id } from "../../helpers/api/get_id.js";
import { api_put } from "../../helpers/api/put.js";

function Regiao(id) {
    api_get('/regiao/', {}).then(async response => {
        let html = '<option></option>'
        await response.data.map(r=>{
            html += '<option value="' + r.codigo + '" ' + (id == r.codigo ? 'selected' : '') + '>' + r.nome + '</option>'
        })

        $('#slc_regiao').html(html)
    })
}

function Subregiao(regiao_id, subregiao_id = null) {
    api_get_id('/regiao/', regiao_id).then(async response => {
        if (!response) return

        let html = '<option></option>'
        await response.subregioes.map(r=>{
            html += '<option value="' + r.codigo + '" ' + (subregiao_id == r.codigo ? 'selected' : '') + '>' + r.nome + '</option>'
        })

        $('#slc_subregiao').html(html)
    })
}

$(function () {
    api_get_id('/tagliari_planilha/', $("#id").val()).then(response => {
        let mes = response.mes_emplacamentos.split('-')
        
        $('#codigo_municipio').text(response.codigo_municipio)
        $('#mes_emplacamentos').text(mes[1]+'/'+mes[0])
        $('#regiao').text(response.regiao)
        $('#regiao_estado').text(response.regiao_estado)
        $('#municipio').text(response.municipio)
        $('#fabricante').text(response.fabricante)
        $('#produto').text(response.produto)
        $('#familia_produtos').text(response.familia_produtos)
        $('#tipo_veiculo').text(response.tipo_veiculo)
        $('#chassi').text(response.chassi)
        $('#placa').text(response.placa)
        $('#quant').text(response.quant)
        $('#distribuidores').text(response.distribuidores)
        $('#marca_modelo').text(response.marca_modelo)
        $('#documento').text(response.documento)
        $('#proprietario').text(response.proprietario)
        //$('#motivo_vendas_perdidas').val(response.motivo_vendas_perdidas)
        $('#observacoes').text(response.observacoes)
        $('#atividade_economica').text(response.atividade_economica)
        $('#endereco').text(response.endereco)
        $('#bairro').text(response.bairro)
        $('#cidade').text(response.cidade)
        $('#estado').text(response.estado)
        $('#cep').text(response.cep)
        $('#cel_1').text(response.cel_1)
        $('#cel_2').text(response.cel_2)
        $('#cel_3').text(response.cel_3)
        $('#email_1').text(response.email_1)
        $('#email_2').text(response.email_2)
        $('#tel_1').text(response.tel_1)
        $('#tel_2').text(response.tel_2)
        $('#tel_3').text(response.tel_3)
        $('#tel_4').text(response.tel_4)
        $('#tel_5').text(response.tel_5)

        let situacao = $('#situacao')[0]
        for (let i = 0; i < situacao.length; i++)
        {
            if (situacao[i].value.toLowerCase() == response.situacao)
                situacao[i].selected = true
        }

        let options = $('#motivo_vendas_perdidas')[0]
        for (let i = 0; i < options.length; i++)
        {
            if (response.motivo_vendas_perdidas && options[i].value.toLowerCase() == response.motivo_vendas_perdidas.toLowerCase())
                options[i].selected = true
        }

        let subregiao = {
            codigo: response.subregiao ? response.subregiao.codigo : null,
            regiao_id: response.subregiao ? response.subregiao.regiao_id : null
        }
        
        Regiao(subregiao.regiao_id)
        Subregiao(subregiao.regiao_id, subregiao.codigo)
    })

    $('form').on('submit', function(e){
        e.preventDefault();
        
        var form = $(this)[0];
        var body = JSON.stringify({
            chassi: $('#id').val(),
            situacao: $('#situacao').val(),
            motivo_vendas_perdidas: $('#motivo_vendas_perdidas').val(),
            observacoes: $('#observacoes').val(),
            subregiao_id: $('#slc_subregiao').val()
        });
        api_put('/tagliari_planilha/', $("#id").val(), body).then(response => {
            toastr["success"]("Registro #"+$("#id").val()+" editado.", "Sucesso");
            //window.history.back();
            location.href = '/general/TagliariSheets'
        });
    });

    $('#slc_regiao').on('change',e=>{
        Subregiao(e.target.value)
    })
});

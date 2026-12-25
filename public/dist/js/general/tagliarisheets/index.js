import { api_get } from "../../helpers/api/get.js";
import { baixarDaApi } from "../../helpers/api/baixar.js";
import { datatable_html, datatable } from "./utils/datatable.js";
import { filters } from "../../helpers/filters.js";

var dataTable;

async function ModalDownload(){
    $('#mes').val('')
    $('#mes_erro').hide()
    $('#modal_download').modal('show')

    let response = await api_get('/tagliari_planilha/meses', {})

    let html = ''
    response.map(r=>{
        let mes = r.split('-')
        html += '<option value="' + r + '">' + mes[1] + '/' + mes[0] + '</option>'
    })
    $('#mes').html(html)
}

function Download() {
    let filename = $('#mes').val() + '.xlsx';
    let url = '/tagliari_planilha/planilha/' + filename;
    if ($('#subregiao').val()) {
        url += '/' + $('#subregiao').val();
    }
    // A API exige login no download: o arquivo vem com o token do usuário, e não por um link aberto
    baixarDaApi(url, filename);
    $('#modal_download').modal('hide');
}

async function SubRegiao() {
    let subregioes = await api_get('/subregiao/', { limit: -1 });
    let html = '<option value="">Selecione uma sub-região</option>';
    subregioes.data.map(r => {
        html += '<option value="' + r.codigo + '">' + r.nome + '</option>';
    });
    $('#subregiao').html(html);
}

async function Microrregiao() {
    let microrregioes = await api_get('/microrregiao/', {limit: -1})
    
    let html = '<option value=""></option>'
    microrregioes.data.map(r=>{
        html += '<option value="' + r.codigo + '">' + r.descricao + '</option>'
    })
    $('#microrregiao').html(html)
}

function SubgruposInexistentes(){
    api_get('/tagliari_planilha/', { offset: 0, limit: -1 }).then(response => {
        const subgrupos = []

        $.each(response.data, function (index, value) {
            if (!value.subgrupo_id)
            {
                if (!subgrupos.includes(value.produto))
                    subgrupos.push(value.produto)
            }
        })

        if (subgrupos.length > 0)
        {
            $('#subgrupos_inexistentes').show()
            $('#subgrupos_inexistentes div').append(subgrupos.join(', '))
        }
    })
}

$(document).ready(function() {
    SubRegiao()
    Microrregiao()
    SubgruposInexistentes()

    $("#datatable").html(datatable_html());
    dataTable = datatable();
    filters(dataTable, '/tagliarisheets/');
    
    $('#btn_filter_microrregiao').on('click',()=>{
        dataTable.destroy()
        dataTable = datatable();
        $('#modalFiltroList').modal('hide')
    })

    // Upload
    $('#btn_upload').on('click', ()=>{
        $('#planilha').val('')
        $('#planilha_erro').hide()
        $('#modal_upload').modal('show')
    })
    
    // Download
    $('#btn_download').on('click', ()=>{ ModalDownload() })

    $('#btn_download_enviar').on('click', ()=>{ Download() })

});


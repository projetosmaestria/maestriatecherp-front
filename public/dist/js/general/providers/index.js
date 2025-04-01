import { datatable_html, datatable } from "./utils/datatable.js";
import { filters } from "../../helpers/filters.js";
import { api_get } from "../../helpers/api/get.js";
import { BoxShow, BoxStart, ConverteData } from "../../helpers/box.js"

var dataTable;

function Box(id){
    console.log(id);
    api_get('/fornecedor/'+id, {}).then(response => {
        console.log(response);
        $('#box_codigo').text(response.codigo)
        $('#box_razao_social').text(response.razao_social)
        $('#box_nome_fantasia').text(response.nome_fantasia)
        $('#box_fis_jur').text(response.fis_jur=='J'?'CNPJ: ':'CPF: ')
        $('#box_cnpj').text(response.cnpj)
        $('#box_inscricao').text(response.inscricao)
        $('#box_email').text(response.email)
        $('#box_telefone').text(response.telefone)
        $('#box_celular').text(response.celular)
        $('#box_fax').text(response.fax)
        $('#box_data_cadastro').text(ConverteData(response.data_cadastro))
        $('#box_ativo').text(response.ativo=='S'?'Sim':'Não')
        $('#box_observacoes').text(response.observacoes)
        $('#box_observacoes2').text(response.observacoes2)
        $('#box_endereco').text(response.endereco)
        $('#box_numero').text(response.numero)
        $('#box_complemento').text(response.complemento)
        $('#box_bairro').text(response.bairro)
        $('#box_cep').text(response.cep)
        $('#box_cidade').text(response.cidade+' - '+response.estado)

        BoxShow()
    })
}

$(document).ready(function() {

    $("#datatable-list-providers").html(datatable_html());
    dataTable = datatable();
    filters(dataTable, '/fornecedor/');
    
    $("#datatable tbody").on("click", "tr td:nth-child(4)", function () {
        let codigo = $(this).closest("tr").find("td:nth-child(2)").text();
        Box(codigo);
    });
    
    BoxStart()
});


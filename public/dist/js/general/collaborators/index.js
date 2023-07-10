import { datatable_html, datatable } from "./utils/datatable.js";
import { filters } from "../../helpers/filters.js";
import { api_get } from "../../helpers/api/get.js";
import { BoxShow, BoxStart, ConverteData } from "../../helpers/box.js"

var dataTable;

function Box(id){
    api_get('/colaborador/'+id, {}).then(response => {
        
        $('#box_codigo').text(response.codigo)
        $('#box_nome').text(response.nome)
        $('#box_apelido').text(response.apelido)
        $('#box_tipo').text(response.tipo=='J'?'CNPJ: ':'CPF: ')
        $('#box_cpf').text(response.cpf)
        $('#box_rg').text(response.rg)
        $('#box_data_nasc').text(ConverteData(response.data_nasc))
        $('#box_email').text(response.email)
        $('#box_telefone').text([response.telefone,response.celular].join(' | '))
        $('#box_idioma_sistema').text(response.idioma_sistema)
        $('#box_acesso').text(response.acesso=='S'?'Sim':'Não')
        $('#box_supervisor').text(response.supervisor=='S'?'Sim':'Não')
        $('#box_comissionado').text(response.comissionado=='S'?'Sim':'Não')
        $('#box_endereco').text(response.endereco)
        $('#box_numero').text(response.numero)
        $('#box_complemento').text(response.complemento)
        $('#box_bairro').text(response.bairro)
        $('#box_cep').text(response.cep)
        $('#box_cidade').text(response.cidade + ' - ' + response.estado)
        $('#box_data_cadastro').text(ConverteData(response.data_cadastro))
        $('#box_ativo').text(response.ativo=='S'?'Sim':'Não')
        
        BoxShow()
    })
}
  
$(document).ready(function() {

    $("#datatable-list-collaborators").html(datatable_html());
    dataTable = datatable();
    filters(dataTable, '/colaborador/');
    
    $("#datatable tbody").on('click', 'tr', e=>{
        Box(e.currentTarget.children[1].innerText)
    })
  
    BoxStart()
});


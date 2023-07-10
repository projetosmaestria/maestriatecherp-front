import { datatable_html, datatable } from "./utils/datatable.js";
import { filters } from "../../helpers/filters.js";
import { api_get } from "../../helpers/api/get.js";
import { BoxShow, BoxStart, ConverteData } from "../../helpers/box.js"

var dataTable;
function Box(id){
    api_get('/cliente/'+id, {}).then(response => {
        
        $('#box_codigo').text(response.codigo)
        $('#box_nome').text(response.nome)
        $('#box_tipo').text(response.tipo=='J'?'CNPJ: ':'CPF: ')
        $('#box_doc').text(response.doc)
        $('#box_telefone').text(response.telefone)
        $('#box_endereco').text(response.endereco)
        $('#box_numero').text(response.numero)
        $('#box_complemento').text(response.complemento)
        $('#box_cep').text(response.cep)
        $('#box_bairro').text(response.bairro)
        $('#box_cidade').text(response.cidade + ' - ' + response.estado)
        $('#box_rede_grupo').text(response.rede_grupo?response.rede_grupo.codigo + ' - ' + response.rede_grupo.nome:'')
        $('#box_vendedor').text(response.vendedor?response.vendedor.codigo + ' - ' + response.vendedor.nome:'')
        $('#box_data_cadastro').text(ConverteData(response.data_cadastro))
        $('#box_ativo').text(response.ativo=='S'?'Sim':'Não')

        BoxShow()
    })
}
  
$(document).ready(function() {

    $("#datatable-list-client").html(datatable_html());
    dataTable = datatable();
    filters(dataTable, '/cliente/');
    
    $("#datatable tbody").on('click', 'tr', e=>{
        Box(e.currentTarget.children[1].innerText)
    })
  
    BoxStart()
});
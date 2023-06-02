import { datatable_html, datatable } from "./utils/datatable.js";
import { filters } from "../../helpers/filters.js";
import { api_get } from "../../helpers/api/get.js";

var dataTable;


function converteData(data){
    let strct = data.split('-')
    return strct[2]+'/'+strct[1]+'/'+strct[0]
}

function Box(id){
    api_get('/produto/'+id, {}).then(response => {
        $('#box_codigo').text(response.codigo)
        $('#box_descricao').text(response.descricao)
        $('#box_ativo').text(response.ativo=='S'?'Sim':'Não')
        $('#box_data_cadastro').text(converteData(response.data_cadastro))
        $('#box_marca').text(response.marca?response.marca.codigo+' - '+response.marca.descricao:'')
        $('#box_garantia').text(response.garantia)
        $('#box_grade').text(response.grade)
        $('#box_grupo').text(response.grupo?response.grupo.codigo+' - '+response.grupo.nome:'')
        $('#box_subgrupo').text(response.subgrupo?response.subgrupo.codigo+' - '+response.subgrupo.descricao:'')
        $('#box_categoria').text(response.categoria)
        $('#box_tabela').text(response.tabela.codigo+' - '+response.tabela.descricao)
        $('#box_ult_fornecedor').text(response.ult_fornecedor?response.ult_fornecedor.codigo+' - '+response.ult_fornecedor.razao_social:'')
        $('#box_num_fabricante').text(response.num_fabricante)
        $('#box_class_fiscal').text(response.class_fiscal)
        $('#box_custo_medio').text('R$ '+parseFloat(response.custo_medio).toFixed(2).replace('.',','))
        $('#box_ult_custo').text('R$ '+parseFloat(response.ult_custo).toFixed(2).replace('.',','))
        $('#box_estoque_min').text(parseFloat(response.estoque_min).toFixed(2).replace('.',','))
        $('#box_peso').text(parseFloat(response.peso).toFixed(2).replace('.',','))

        BoxShow()
    })
}

function BoxStart(){
    $(".box").hide();

    $(".button-close").bind("click", function () {
        BoxHide()
    });

    $(".button-open").bind("click", function () {
        BoxShow()
    });
}

function BoxShow(){
    $(".box").show(300);        
    if ($(this).attr("class") == "button-open"){
        $(".button-open").hide();
    }
}

function BoxHide(){
    $(".box").hide(300);

    if ($(this).attr("class") == "button-close"){
        $(".button-open").show();
    }
}

$(document).ready(function() {

    $("#datatable-list-products").html(datatable_html());
    dataTable = datatable();
    filters(dataTable, '/produto/');

    $("#datatable tbody").on('click', 'tr', e=>{
        Box(e.currentTarget.children[1].innerText)
    })
    
    BoxStart()
});


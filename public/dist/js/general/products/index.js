import { datatable_html, datatable } from "./utils/datatable.js";
import { filters } from "../../helpers/filters.js";
import { api_get } from "../../helpers/api/get.js";
import { BoxShow, BoxStart, ConverteData } from "../../helpers/box.js"

var dataTable;

function Box(id){
    BoxShow()

    api_get('/produto/'+id, {}).then(response => {
        // Dados
        $('#box_codigo').text(response.codigo)
        $('#box_descricao').text(response.descricao)
        $('#box_peso').text(parseFloat(response.peso).toFixed(2).replace('.',','))
        $('#box_garantia').text(response.garantia)
        $('#box_class_fiscal').text(response.class_fiscal)
        $('#box_cst').text(response.cest)
        $('#box_aplicacao').text(response.aplicacao)
        
        $('#box_data_cadastro').text(ConverteData(response.data_cadastro))
        $('#box_data_recad').text(ConverteData(response.data_recad.split('T')[0]))
        $('#box_grupo').text(response.grupo?response.grupo.codigo+' - '+response.grupo.nome:'')
        $('#box_subgrupo').text(response.subgrupo?response.subgrupo.codigo+' - '+response.subgrupo.descricao:'')
        $('#box_marca').text(response.marca?response.marca.codigo+' - '+response.marca.descricao:'')
        $('#box_categoria').text(response.categoria?response.categoria.codigo+' - '+response.categoria.descricao:'')
        
        $('#box_ativo').text(response.ativo=='S'?'Sim':'Não')

        
        // Preço
        $('#box_tabela').text(response.tabela.codigo+' - '+response.tabela.descricao)
        if(response.ult_compra != null){
            $('#box_ult_data_compra').text(ConverteData(response.ult_compra.data_cadastro))
        }
        
        if(response.tabelas.length > 0){
            let html = ''
            response.tabelas.map(t=>{
                html += "<tr>"
                html += "   <td>"+t.codigo+" - "+t.descricao+"</td>"
                html += "   <td></td>"
                html += "   <td>R$ "+parseFloat(t.tab_prod.preco).toFixed(2).replace('.',',')+"</td>"
                html += "   <td></td>"
                html += "   <td>R$ "+parseFloat(t.tab_prod.preco_minimo).toFixed(2).replace('.',',')+"</td>"
                html += "   <td>"+ConverteData(t.tab_prod.validade_preco_normal)+"</td>"
                html += "   <td>R$ "+parseFloat(t.tab_prod.promocao).toFixed(2).replace('.',',')+"</td>"
                html += "   <td>"+ConverteData(t.tab_prod.valid_prom)+"</td>"
                html += "</tr>"
            })
            $('#box_tb_tab_precos').html(html)
        }
        

        // Estoque
        if(response.estoque.length > 0){
            let html = ''
            response.estoque.map(e=>{
                html += "<tr>"
                html += "   <td>"+e.codigo+" - "+e.nome+"</td>"
                html += "   <td>"+e.est_atual+"</td>"
                html += "   <td>"+e.item.local_produto+"</td>"
                html += "   <td>"+parseFloat(e.item.estoque).toFixed(2).replace('.',',')+"</td>"
                html += "</tr>"
            })
            $('#box_tb_estoque').html(html)
        }
        //$('#box_grade').text(response.grade)
        
        $('#box_ult_fornecedor').text(response.ult_fornecedor?response.ult_fornecedor.codigo+' - '+response.ult_fornecedor.razao_social:'')
        $('#box_num_fabricante').text(response.num_fabricante)
        
        $('#box_custo_medio').text('R$ '+parseFloat(response.custo_medio).toFixed(2).replace('.',','))
        $('#box_ult_custo').text('R$ '+parseFloat(response.ult_custo).toFixed(2).replace('.',','))
        $('#box_estoque_min').text(parseFloat(response.estoque_min).toFixed(2).replace('.',','))

        $('.overlay').hide()
    })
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


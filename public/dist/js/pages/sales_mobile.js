import { Impostos } from "./sales_modules/impostos.js"
import { GetEmpresaId, GetEmpresaMobile } from "./sales_modules/empresa.js"
import { GetClienteMobile } from "./sales_modules/cliente.js"
import { GetVendedorId, GetVendedorMobile } from "./sales_modules/vendedor.js"
import { GetSetorEstoqueMobile } from "./sales_modules/setor_estoque.js"

function GetSerie() {
    if($('#filial_id').val() != ''){
        let params_get = {
            filial: $('#filial_id').val()
        }

        api_get('/serie/', params_get).then(response => {
            let html = '<option value="">Qualquer</option>'
            response.data.forEach(item=>{
                html += "<option value='"+item.id+"'>"+item.nome+"</option>"
            })
            $('#serie').html(html)
        })
    }
}

function GetParametros(){
    api_get('/parametros/', {}).then(response => {
        if(parseFloat(response.desconto_maximo) > 0){
            localStorage.setItem('desconto_maximo', parseFloat(response.desconto_maximo))
            let txt = 'Máximo de ' +response.desconto_maximo+ '%'
            $('.per_desc_max').text(txt.replace('.',','))
        }else{
            localStorage.setItem('desconto_maximo', 100)
        }
    })
}






let filial_id = ''
let cliente_id = ''
let vendedor_id = ''

async function Background() {
    while (true) {
        // Empresa
        if(filial_id != $('#filial_id').val()){
            filial_id = $('#filial_id').val()
            GetSerie()
            Impostos()
        }

        // Cliente
        if(cliente_id != $('#cliente_id').val()){
            cliente_id = $('#cliente_id').val()
            Impostos()
        }

        // Vendedor
        if(vendedor_id != $('#vendedor_id').val()){
            vendedor_id = $('#vendedor_id').val()
            GetVendedorId()
            //GetTabelaPrecoId()
        }

        await new Promise(resolve => setTimeout(resolve, 500));
    }
}


$(document).ready(()=>{
    GetEmpresaId()
    GetSerie()
    GetParametros()

    
    Impostos()
    //ProdutoTotais(false)
    //ServicoTotais(false)

    Background()


    
    $('#filial').on('click',()=>{ GetEmpresaMobile() })
    $('#filial_btn').on('click',()=>{ GetEmpresaMobile() })
    
    $('#cliente').on('click',()=>{ GetClienteMobile() })
    $('#cliente_btn').on('click',()=>{ GetClienteMobile() })
    
    $('#vendedor').on('click',()=>{ GetVendedorMobile() })
    $('#vendedor_btn').on('click',()=>{ GetVendedorMobile() })
    
    $('#setor').on('click',()=>{ GetSetorEstoqueMobile() })
    $('#setor_btn').on('click',()=>{ GetSetorEstoqueMobile() })
    
    // $('#centro_custo').on('click',()=>{ getCentroCusto() })
    // $('#centro_custo_btn').on('click',()=>{ getCentroCusto() })
    
    // $('#tipo_pedido').on('click',()=>{ getTipoPedido() })
    // $('#tipo_pedido_btn').on('click',()=>{ getTipoPedido() })
    
    // $('#tabela').on('click',()=>{ getTabPreco() })
    // $('#tabela_btn').on('click',()=>{ getTabPreco() })
})
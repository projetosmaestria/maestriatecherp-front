import { GetImpostos, Impostos } from "./sales_modules/impostos.js"
import { GetEmpresaId, GetEmpresaMobile } from "./sales_modules/empresa.js"
import { GetClienteMobile } from "./sales_modules/cliente.js"
import { GetVendedorId, GetVendedorMobile } from "./sales_modules/vendedor.js"
import { GetTecnicoExId, GetTecnicoExMobile } from "./sales_modules/tecnicoex.js"
import { GetTecnicoOsId, GetTecnicoOsMobile } from "./sales_modules/tecnicoos.js"
import { GetSetorEstoqueMobile } from "./sales_modules/setor_estoque.js"
import { GetCentroCustoMobile } from "./sales_modules/centro_custo.js"
import { GetTipoPedidoMobile } from "./sales_modules/tipo_pedido.js"
import { GetTipoOSMobile } from './sales_modules/tipos_os.js'
import { GetTabelaPrecoMobile } from "./sales_modules/tabela_preco.js"
import { GetAddProdutoMobile, ModalProduto, CalculaValoresProdutos, ProdutoRemover, ProdutoTotais, ModalProdutoSalvar, TotalGeral } from "./sales_modules/produto.js"
import { GetMarketplace } from "./sales_modules/marketplace.js"
import { GetInterPagamento } from "./sales_modules/inter_pagamento.js"
import { GetTransportadora } from "./sales_modules/transportadora.js"
import { GetFormaPagamento } from "./sales_modules/forma_pagamento.js"
import { api_get } from "../helpers/api/get.js";
import { Salvar } from "./sales_modules/salvar.js";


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
        // Técnico Ex
        if(tecnicoex_id != $('#vendedor_id').val()){
            tecnicoex_id = $('#vendedor_id').val()
            GetTecnicoExId()
            //GetTabelaPrecoId()
        }
        // Técnico OS
        if(tecnicoos_id != $('#vendedor_id').val()){
            tecnicoos_id = $('#vendedor_id').val()
            GetTecnicoOsId()
            //GetTabelaPrecoId()
        }

        TotalGeral();

        await new Promise(resolve => setTimeout(resolve, 500));
    }
}

$(document).ready(()=>{
    GetEmpresaId()
    GetSerie()
    GetParametros()

    Impostos()
    ProdutoTotais()
    //ServicoTotais(false)

    Background()

    $('#filial').on('click',()=>{ GetEmpresaMobile() })
    $('#filial_btn').on('click',()=>{ GetEmpresaMobile() })
    
    $('#cliente').on('click',()=>{ GetClienteMobile() })
    $('#cliente_btn').on('click',()=>{ GetClienteMobile() })
    
    $('#vendedor').on('click',()=>{ GetVendedorMobile() })
    $('#vendedor_btn').on('click',()=>{ GetVendedorMobile() })

    $('#tecnicoex').on('click',()=>{ GetTecnicoExMobile() })
    $('#tecnicoex_btn').on('click',()=>{ GetTecnicoExMobile() })

    $('#tecnicoos').on('click',()=>{ GetTecnicoOsMobile() })
    $('#tecnicoos_btn').on('click',()=>{ GetTecnicoOsMobile() })
    
    $('#setor').on('click',()=>{ GetSetorEstoqueMobile() })
    $('#setor_btn').on('click',()=>{ GetSetorEstoqueMobile() })
    
    $('#centro_custo').on('click',()=>{ GetCentroCustoMobile() })
    $('#centro_custo_btn').on('click',()=>{ GetCentroCustoMobile() })
    
    $('#tipo_pedido').on('click',()=>{ GetTipoPedidoMobile() })
    $('#tipo_pedido_btn').on('click',()=>{ GetTipoPedidoMobile() })

    $('#tipos_os').on('click',()=>{ GetTipoOSMobile() })
    $('#tipos_os_btn').on('click',()=>{ GetTipoOSMobile() })
    
    $('#tabela').on('click',()=>{ GetTabelaPrecoMobile(false) })
    $('#tabela_btn').on('click',()=>{ GetTabelaPrecoMobile(false) })

    $('#tabela_ref').on('click',()=>{ GetTabelaPrecoMobile(true) })
    $('#m_tabela_btn').on('click',()=>{ GetTabelaPrecoMobile(true) })

    $('#btnModalProduto').on('click',()=>{ ModalProduto() })
    $('#btnProdutoAdd').on('click',()=>{ ModalProdutoSalvar() })
    
    $('#produto').on('click',()=>{ GetAddProdutoMobile() })
    $('#produto_btn').on('click',()=>{ GetAddProdutoMobile() })

    $('.modalProdutoInput').on('change',e=>{ CalculaValoresProdutos(e.currentTarget.id) })
    
    $('#lista-produtos').on('click', e=>{
        if (e.target.nodeName == 'A') {
            let strct = e.target.id.split('-')
            switch (strct[0]) {
                case 'editar_produto': ModalProduto(strct[1]); break;
                case 'remover_produto': ProdutoRemover(strct[1]); break;
                case 'impostos_produto': 
                    GetImpostos(strct[1]);
                    $('#modal-impostos').modal('show');
                    break;
            }
        }
    })

    $('.decimalUnitVendas').on('change', ()=>{
        TotalGeral();
    })

    
    $('#intermediador_marketplace').on('click',()=>{ GetMarketplace() })
    $('#intermediador_marketplace_btn').on('click',()=>{ GetMarketplace() })

    $('#tipo_os').on('click',()=>{ GetTipoOS() })
    $('#tipo_os_btn').on('click',()=>{ GetTipoOS() })
    
    $('#intermediador_pagamento').on('click',()=>{ GetInterPagamento() })
    $('#intermediador_pagamento_btn').on('click',()=>{ GetInterPagamento() })
    
    $('#transportadora').on('click',()=>{ GetTransportadora() })
    $('#transportadora_btn').on('click',()=>{ GetTransportadora() })
    
    $('#forma_pagamento').on('click',()=>{ GetFormaPagamento() })
    $('#forma_pagamento_btn').on('click',()=>{ GetFormaPagamento() })

    
    $('#salvar_btn').on('click',()=>{
        Salvar()
    })
    $('#salvar_finalizar_btn').on('click',()=>{ 
        Salvar("AI") 
    })
});

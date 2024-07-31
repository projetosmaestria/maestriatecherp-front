import { GetImpostos, Impostos } from "./sales_modules/impostos.js"
import { GetEmpresaId, GetEmpresaMobile } from "./sales_modules/empresa.js"
import { GetClienteMobile } from "./sales_modules/cliente.js"
import { GetVendedorId, GetVendedorMobile } from "./sales_modules/vendedor.js"
import { GetSetorEstoqueMobile } from "./sales_modules/setor_estoque.js"
import { GetCentroCustoMobile } from "./sales_modules/centro_custo.js"
import { GetTipoPedidoMobile } from "./sales_modules/tipo_pedido.js"
import { GetTabelaPrecoMobile } from "./sales_modules/tabela_preco.js"
import { GetAddProdutoMobile, ModalProduto, CalculaValoresProdutos, ProdutoSalvar, ProdutoRemover, ProdutoTotais } from "./sales_modules/produto.js"
import { GetMarketplace } from "./sales_modules/marketplace.js"
import { GetInterPagamento } from "./sales_modules/inter_pagamento.js"
import { GetTransportadora } from "./sales_modules/transportadora.js"
import { GetFormaPagamento } from "./sales_modules/forma_pagamento.js"
import { api_get } from "../helpers/api/get.js";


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

async function ModalProdutoSalvar(){
    let item = {
        id: $('#produto_id').val(),
        quantidade: $('#m_quantidade').val(),
        preco: $('#m_preco').val(),
        per_desc: $('#m_per_desc').val(),
        desconto: $('#m_desconto').val(),
        total: $('#m_total').val(),
    }
    
    await ProdutoSalvar(item)
                
    ProdutoTotais()
    // Impostos()
    TotalGeral()
    
    if($('#position').val() != ''){
        $('#modal-produto').modal('hide')
    }else{
        ModalProduto()
    }
}

function TotalGeral(){
    let ipi = $('#total_ipi').val().replace('.','').replace(',','.')
    let frete_seguro = $('#frete_seguro').val().replace('.','').replace(',','.')
    let outras_despesas = $('#outras_despesas').val().replace('.','').replace(',','.')

    let total_produtos = $('#total_produtos').val().replace('.','').replace(',','.') - $('#desconto_produto').val().replace('.','').replace(',','.')
    let total_servicos = $('#total_servico').val().replace('.','').replace(',','.') - $('#desconto_servico').val().replace('.','').replace(',','.')

    let adic_financeiro = $('#adic_financeiro').val().replace('.','').replace(',','.')

    $('#total_geral').val(
        (
            parseFloat(ipi) +
            parseFloat(frete_seguro) + 
            parseFloat(outras_despesas) + 
            parseFloat(total_produtos) + 
            parseFloat(total_servicos) + 
            parseFloat(adic_financeiro)
        ).toFixed($('#decimal_prod_unit_vendas').val()).replace('.',',')
    )

    //CalculaValorParcelas()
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
    ProdutoTotais()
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
    
    $('#centro_custo').on('click',()=>{ GetCentroCustoMobile() })
    $('#centro_custo_btn').on('click',()=>{ GetCentroCustoMobile() })
    
    $('#tipo_pedido').on('click',()=>{ GetTipoPedidoMobile() })
    $('#tipo_pedido_btn').on('click',()=>{ GetTipoPedidoMobile() })
    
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

function SalvarValidaCampos(){
    let erro = false

    $('.form-control').removeClass('is-invalid')

    if($('#filial_id').val() == ''){
        $('#filial_id').addClass('is-invalid')
        erro = true;
    }
    // data_cadastro
    if($('#hora_cadastro').val() == ''){
        $('#hora_cadastro').addClass('is-invalid')
        erro = true;
    }
    if($('#cliente_id').val() == ''){
        //$('#cliente').addClass('is-invalid')
        erro = true;
    }
    if($('#vendedor_id').val() == ''){
        //$('#vendedor').addClass('is-invalid')
        erro = true;
    }
    // if($('#previsao_entrega').val() == ''){
    //     $('#previsao_entrega').addClass('is-invalid')
    //     erro = true;
    // }
    if($('#hora_previsao').val() == ''){
        $('#hora_previsao').addClass('is-invalid')
        erro = true;
    }
    if($('#setor_id').val() == ''){
        //$('#setor').addClass('is-invalid')
        erro = true;
    }
    // if($('#tabela_id').val() == ''){
    //     $('#tabela').addClass('is-invalid')
    //     erro = true;
    // }
    
    if($('#forma_pagamento_id').val() == ''){
        //$('#forma_pagamento').addClass('is-invalid')
        erro = true;
    }

    // setEstoque_id
    // centro_custo_id
    // tipo_pedido_id
    // tabela

    if($('#indicador_presenca').val() >= 2){
        if($('#intermediador_marketplace_id').val() == ''){
            $('#intermediador_marketplace_id').addClass('is-invalid')
            $('#intermediador_marketplace').addClass('is-invalid')
            erro = true;
        }
        if($('#intermediador_pagamento_id').val() == ''){
            $('#intermediador_pagamento_id').addClass('is-invalid')
            $('#intermediador_pagamento').addClass('is-invalid')
            erro = true;
        }
    }
    
    return erro;
}

async function Salvar(situacao = "EA"){
    $('#salvar_btn').attr('disabled', true)
    $('#salvar_btn').html('<span class="spinner-border spinner-border-sm" role="status" aria-hidden="true"></span> Salvando...')
    $('#salvar_finalizar_btn').attr('disabled', true)
    $('#salvar_finalizar_btn').html('<span class="spinner-border spinner-border-sm" role="status" aria-hidden="true"></span> Salvando...')

    let erro = SalvarValidaCampos()

    let prod_id = $('.produtos_id')
    let prod_seq = $('.produtos_seq')
    let prod_qtd = $('.produtos_qtd')
    let prod_preco = $('.produtos_preco')
    let prod_desc = $('.produtos_desc')
    let prod_total = $('.produtos_total')

    let impostos = null
    if(prod_id.length > 0){
        try{
            impostos = await GetImpostos();
        }catch{}
    }
    
    let total_produtos = 0;
    let produtos = []
    for(let i = 0; i < prod_id.length; i++){
        let produto_item = {
            sequencia: prod_seq[i].value,
            produto: prod_id[i].value,
            quantidade: prod_qtd[i].innerText.replace('.','').replace(',','.'),
            desconto: prod_desc[i].innerText.replace('.','').replace(',','.'),
            unitario: prod_preco[i].innerText.replace('.','').replace(',','.'),
            total_liq: prod_total[i].innerText.replace('.','').replace(',','.'),
            
            grade: 0,
            padronizado: 0,
            complemento: '',
            unidade: 'UND',
            item_unid: 1,
            frete: 0,
            peso: 0
        }

        if(impostos != null && impostos.produtos != undefined){
            let id_produto_imposto = null

            for(let x = 0; x < impostos.produtos.length; x++){
                if(impostos.produtos[x].produto_id == prod_id[i].value){
                    id_produto_imposto = x
                    break
                }
            }

            
            produto_item.regra_pis_cofins = impostos.produtos[id_produto_imposto].regra_pis_cofins||0
            produto_item.aliquota_pis = impostos.produtos[id_produto_imposto].aliquota_pis||0
            produto_item.incidencia_pis = impostos.produtos[id_produto_imposto].incidencia_pis||0
            produto_item.base_pis = impostos.produtos[id_produto_imposto].base_pis||0
            produto_item.valor_pis = impostos.produtos[id_produto_imposto].valor_pis||0
            produto_item.cst_pis = impostos.produtos[id_produto_imposto].cst_pis||0
            produto_item.aliquota_cofins = impostos.produtos[id_produto_imposto].aliquota_cofins||0
            produto_item.incidencia_cofins = impostos.produtos[id_produto_imposto].incidencia_cofins||0
            produto_item.base_cofins = impostos.produtos[id_produto_imposto].base_cofins||0
            produto_item.valor_cofins = impostos.produtos[id_produto_imposto].valor_cofins||0
            produto_item.cst_cofins = impostos.produtos[id_produto_imposto].cst_cofins||0
            produto_item.aliquota_difal = impostos.produtos[id_produto_imposto].aliquota_difal||0
            produto_item.base_difal = impostos.produtos[id_produto_imposto].base_difal||0
            produto_item.valor_difal = impostos.produtos[id_produto_imposto].valor_difal||0
            produto_item.regra_icms = impostos.produtos[id_produto_imposto].regra_icms||0
            produto_item.aliquota_icms = impostos.produtos[id_produto_imposto].aliquota_icms||0
            produto_item.incidencia_icms = impostos.produtos[id_produto_imposto].incidencia_icms||0
            produto_item.base_icms = impostos.produtos[id_produto_imposto].base_icms||0
            produto_item.valor_icms = impostos.produtos[id_produto_imposto].valor_icms||0
            produto_item.cst_icms = impostos.produtos[id_produto_imposto].cst_icms||0
            produto_item.aliquota_icms_subtracao = impostos.produtos[id_produto_imposto].aliquota_icms_subtracao||0
            produto_item.incidencia_icms_subtracao = impostos.produtos[id_produto_imposto].incidencia_icms_subtracao||0
            produto_item.aliquota_icmsst = impostos.produtos[id_produto_imposto].aliquota_icmsst||0
            produto_item.incidencia_icmsst = impostos.produtos[id_produto_imposto].incidencia_icmsst||0
            produto_item.margem_icmsst = impostos.produtos[id_produto_imposto].margem_icmsst||0
            produto_item.pauta_icmsst = impostos.produtos[id_produto_imposto].pauta_icmsst||0
            produto_item.base_icmsst = impostos.produtos[id_produto_imposto].base_icmsst||0
            produto_item.valor_icmsst = impostos.produtos[id_produto_imposto].valor_icmsst||0
            produto_item.regra_ipi = impostos.produtos[id_produto_imposto].regra_ipi||0
            // produto_item.base_ipi = impostos.produtos[id_produto_imposto].base_ipi||0
            // produto_item.valor_ipi = impostos.produtos[id_produto_imposto].valor_ipi||0
            produto_item.cst_ipi = impostos.produtos[id_produto_imposto].cst_ipi||0
            produto_item.tipo_tributo_ipi = 'V'
            produto_item.aliq_val_ipi = impostos.produtos[id_produto_imposto].valor_ipi||0
            produto_item.regra_fcp = impostos.produtos[id_produto_imposto].regra_fcp||0
            produto_item.aliquota_fcp = impostos.produtos[id_produto_imposto].aliquota_fcp||0
            produto_item.base_fcp = impostos.produtos[id_produto_imposto].base_fcp||0
            produto_item.valor_fcp = impostos.produtos[id_produto_imposto].valor_fcp||0
            produto_item.valor_recolhimento = impostos.produtos[id_produto_imposto].valor_recolhimento||0
            
        }
        
        produtos.push(produto_item)

        total_produtos += prod_total[i].innerText.replace(',','.')
    }

    let serv_id = $('.servicos_id')
    let serv_seq = $('.servicos_seq')
    let serv_qtd = $('.servicos_qtd')
    let serv_preco = $('.servicos_preco')
    let serv_desc = $('.servicos_desc')
    let serv_total = $('.servicos_total')

    let servicos = []
    for(let i = 0; i < serv_id.length; i++){
        servicos.push({
            servico: serv_id[i].value,
            sequencia: serv_seq[i].value,
            quantidade: serv_qtd[i].innerText.replace('.','').replace(',','.'),
            unitario: serv_preco[i].innerText.replace('.','').replace(',','.'),
            desconto: serv_desc[i].innerText.replace('.','').replace(',','.'),
            complemento: ""
        })
    }

    
    let parcelas_seq = $('.parcelas_seq')
    let parcelas_valor = $('.parcelas_valor')
    let parcelas_vencimento = $('.parcelas_vencimento')
    let parcelas_tipo_recebimento = $('.parcelas_tipo_recebimento')

    let parcelas = []
    for(let i = 0; i < parcelas_seq.length; i++){
        parcelas.push({
            parcela: parcelas_seq[i].value,
            valor: parcelas_valor[i].value.replace('.','').replace(',','.'),
            vencimento: parcelas_vencimento[i].value,
            tipo_receb: parcelas_tipo_recebimento[i].value,
            ordem_fatur: 0,
            faturado: 'N'
        })
    }
       
    if(!erro){
        let pedido = {
            codigo: $('#codigo').val(),
            id_interna: $('#id_interna').val(),
            cod_externo: 0,
            filial_id: $('#filial_id').val(),
            data_cadastro: $('#data_cadastro').val(),
            hora_cadastro: $('#hora_cadastro').val(),
            cliente_id: $('#cliente_id').val(),
            vendedor_id: $('#vendedor_id').val(),
            previsao_entrega: $('#previsao_entrega').val(),
            contato: $('#contato').val(),
            setor_id: $('#setor_id').val(),
            centro_custo_id: $('#centro_custo_id').val(),
            tipo_pedido_id: $('#tipo_pedido_id').val()||0,
            tabela_id: $('#tabela_id').val(),
            forma_pagamento_id: $('#forma_pagamento_id').val(),
            lig_id_usuario: 1,

            // OBSERVAÇÕES
            observacoes: $('#observacoes').val(),
            observacoes2: $('#observacoes2').val(),
            complemento: $('#complemento').val(),
            serie_id: $('#serie_id').val(),
            indicador_presenca: $('#indicador_presenca').val(),
            intermediador_marketplace_id: $('#intermediador_marketplace_id').val(),
            intermediador_pagamento_id: $('#intermediador_pagamento_id').val(),
            
            // FRETE
            frete: $('#frete').val(),
            transportadora_id: $('#transportadora_id').val(),
            quantidade: $('#quantidade').val(),
            quantidade_fiscal: $('#quantidade_fiscal').val(),
            especie: $('#especie').val(),
            marca: $('#marca').val(),
            numero: $('#numero').val(),
            valor_frete: $('#valor_frete').val().replace('.','').replace(',','.').replace('.','').replace(',','.'),
            valor_seguro: $('#valor_seguro').val().replace('.','').replace(',','.'),

            // VEÍCULO
            placa_veiculo: $('#placa_veiculo').val(),
            estado_veiculo: $('#estado_veiculo').val(),
            rntc_veiculo: $('#rntc_veiculo').val(),
            placa_reboque_1: $('#placa_reboque_1').val(),
            estado_reboque_1: $('#estado_reboque_1').val(),
            rntc_reboque_1: $('#rntc_reboque_1').val(),
            placa_reboque_2: $('#placa_reboque_2').val(),
            estado_reboque_2: $('#estado_reboque_2').val(),
            rntc_reboque_2: $('#rntc_reboque_2').val(),

            // TOTAIS
            tributos: $('#tributos').val()=='on'?'S':'N',
            base_ipi: $('#base_ipi').val().replace('.','').replace(',','.'),
            total_ipi: $('#total_ipi').val().replace('.','').replace(',','.'),
            subtr_irff: $('#subtr_irff').val()=='on'?'S':'N',
            irrf: $('#irrf').val().replace('.','').replace(',','.'),
            subtr_inss: $('#subtr_inss').val()=='on'?'S':'N',
            inss: $('#inss').val().replace('.','').replace(',','.'),
            confins_dest: $('#confins_dest').val().replace('.','').replace(',','.'),
            pis_dest: $('#pis_dest').val().replace('.','').replace(',','.'),
            csll_dest: $('#csll_dest').val().replace('.','').replace(',','.'),
            base_icms_sub: $('#base_icms_sub').val().replace('.','').replace(',','.'),
            valor_icms_sub: $('#valor_icms_sub').val().replace('.','').replace(',','.'),
            valor_icms_rec: $('#valor_icms_rec').val().replace('.','').replace(',','.'),
            base_fcp: $('#base_fcp').val().replace('.','').replace(',','.'),
            valor_fcp: $('#valor_fcp').val().replace('.','').replace(',','.'),
            //valor_difal: $('#valor_difal').val().replace('.','').replace(',','.'),
            base_issqn: $('#base_issqn').val().replace('.','').replace(',','.'),
            issqn: $('#issqn').val().replace('.','').replace(',','.'),
            issqn_retido: $('#issqn_retido').val().replace('.','').replace(',','.'),

            frete_seguro: $('#frete_seguro').val().replace('.','').replace(',','.'),
            outras_despesas: $('#outras_despesas').val().replace('.','').replace(',','.'),
            qtde_produtos: $('#qtde_produtos').val().replace('.','').replace(',','.'),
            total_produtos: $('#total_produtos').val().replace('.','').replace(',','.'),
            per_desconto_produto: $('#per_desconto_produto').val().replace('.','').replace(',','.'),
            desconto_produto: $('#desconto_produto').val().replace('.','').replace(',','.'),
            qtde_servicos: $('#qtde_servicos').val().replace('.','').replace(',','.'),
            per_desconto_produto: $('#per_desconto_produto').val().replace('.','').replace(',','.'),
            per_desconto_servico: $('#per_desconto_servico').val().replace('.','').replace(',','.'),
            desconto_servico: $('#desconto_servico').val().replace('.','').replace(',','.'),
            adic_financeiro: $('#adic_financeiro').val().replace('.','').replace(',','.'),
            total_geral: $('#total_geral').val().replace('.','').replace(',','.'),
            data_cancelamento: null,
            
            destacar: "N",
            data_inicio_separacao: null,
            peso_bruto: 0,
            peso_liquido: 0,
            //data_pedido: $('#data_cadastro').val(),
            //hora_pedido: $('#hora_cadastro').val(),
            //data_aprov: $('#data_cadastro').val(),
            //hora_aprov: $('#hora_cadastro').val(),
            data_prazo_faturamento: "1870-01-01",
            ultima_atualizacao: $('#data_cadastro').val()+' '+$('#hora_cadastro').val(),
            data_atualizacao_integracao: "1899-12-30 00:00:00",
            situacao: situacao,

            produtos,
            servicos,
            parcelas,
        }

        if($("#status").val() != undefined)
            pedido.status = $("#status").val();
        if($("#tecnico_id").val() != undefined)
            pedido.tecnico_orcamento_os_id = $("#tecnico_id").val();
        
        let result = null
        let json = JSON.stringify(pedido)

        if(pedido.codigo == ''){
            result = await api_post('/pedido', json)
        }else{
            result = await api_put('/pedido/', '', json)
        }

        $('#salvar_btn').html('Salvar')
        $('#salvar_btn').attr('disabled', false)
        $('#salvar_finalizar_btn').html('Salvar e Finalizar')
        $('#salvar_finalizar_btn').attr('disabled', false)

        if(result.codigo) {
            //location.href = '/sales'
            window.history.back();
        } else {
            console.log(result)
            alert('Erro')
        }
    }
}

import { api_post } from "../../helpers/api/post.js";
import { api_put } from "../../helpers/api/put.js";
import { GetImpostos } from "./impostos.js";

async function Salvar(situacao = "EA"){
    console.log('[Salvar] Iniciando função Salvar');
    
    $('#salvar_btn').attr('disabled', true)
    $('#salvar_btn').html('<span class="spinner-border spinner-border-sm" role="status" aria-hidden="true"></span> Salvando...')
    $('#salvar_finalizar_btn').attr('disabled', true)
    $('#salvar_finalizar_btn').html('<span class="spinner-border spinner-border-sm" role="status" aria-hidden="true"></span> Salvando...')

    let erro = SalvarValidaCampos()
    console.log(`[Salvar] Validação de campos: ${erro ? 'COM ERRO' : 'OK'}`);
    
    if (erro) {
        $('#salvar_btn').removeAttr('disabled')
        $('#salvar_btn').html('Salvar')
        $('#salvar_finalizar_btn').removeAttr('disabled')
        $('#salvar_finalizar_btn').html('Salvar e Finalizar')
        return;
    }

    let prod_id = $('.produtos_id')
    let prod_seq = $('.produtos_seq')
    let prod_qtd = $('.produtos_qtd')
    let prod_preco = $('.produtos_preco')
    let prod_desc = $('.produtos_desc')
    let prod_total = $('.produtos_total')

    console.log(`[Salvar] Produtos encontrados: ${prod_id.length}`);

    let impostos = null
    if(prod_id.length > 0){
        try{
            console.log('[Salvar] Buscando impostos...');
            impostos = await GetImpostos();
            console.log('[Salvar] Impostos encontrados:', impostos);
        }catch(error){
            console.error('❌ [Salvar] Erro ao buscar impostos:', error);
        }
    }
    
    
    let total_produtos = 0;
    let produtos = []
    for(let i = 0; i < prod_id.length; i++){
        var desc = prod_desc[i].innerText.replace('.','').replace(',','.');
        var qtd = prod_qtd[i].innerText.replace('.','').replace(',','.');
        var desc_qtd = desc * qtd;
        let produto_item = {
            sequencia: prod_seq[i].value,
            produto: prod_id[i].value,
            quantidade: prod_qtd[i].innerText.replace('.','').replace(',','.'),
            desconto: desc_qtd,
            unitario: prod_preco[i].innerText.replace('.','').replace(',','.'),
            total_liq: prod_total[i].innerText.replace('.','').replace(',','.'),
            tabela_preco: $('#tabela_id').val() || 0,
            
            grade: 0,
            padronizado: 0,
            complemento: '',
            unidade: 'UND',
            item_unid: 1,
            frete: 0,
            peso: 0,
            tipo_tributo_ipi: 'A',
            aliq_val_ipi: 0,
        };

        if(impostos != null && impostos.produtos != undefined){
            let id_produto_imposto = null

            for(let x = 0; x < impostos.produtos.length; x++){
                if(impostos.produtos[x].produto_id == prod_id[i].value){
                    id_produto_imposto = x
                    break
                }
            }

            if (id_produto_imposto !== null && impostos.produtos[id_produto_imposto]) {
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
                produto_item.cst_ipi = impostos.produtos[id_produto_imposto].cst_ipi||0
                produto_item.tipo_tributo_ipi = 'V'
                produto_item.aliq_val_ipi = impostos.produtos[id_produto_imposto].valor_ipi||0
                produto_item.regra_fcp = impostos.produtos[id_produto_imposto].regra_fcp||0
                produto_item.aliquota_fcp = impostos.produtos[id_produto_imposto].aliquota_fcp||0
                produto_item.base_fcp = impostos.produtos[id_produto_imposto].base_fcp||0
                produto_item.valor_fcp = impostos.produtos[id_produto_imposto].valor_fcp||0
                produto_item.valor_recolhimento = impostos.produtos[id_produto_imposto].valor_recolhimento||0
            }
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

    console.log(`[Salvar] Serviços encontrados: ${serv_id.length}`);

    let servicos = []
    for(let i = 0; i < serv_id.length; i++){
        var desc = serv_desc[i].innerText.replace('.','').replace(',','.');
        var qtd = serv_qtd[i].innerText.replace('.','').replace(',','.');
        var desc_qtd = desc * qtd;
        servicos.push({
            servico: serv_id[i].value,
            sequencia: serv_seq[i].value,
            quantidade: serv_qtd[i].innerText.replace('.','').replace(',','.'),
            unitario: serv_preco[i].innerText.replace('.','').replace(',','.'),
            desconto: desc_qtd,
            complemento: ""
        })
    }

    
    let parcelas_seq = $('.parcelas_seq')
    let parcelas_valor = $('.parcelas_valor')
    let parcelas_vencimento = $('.parcelas_vencimento')
    let parcelas_tipo_recebimento = $('.parcelas_tipo_recebimento')

    console.log(`[Salvar] Parcelas encontradas: ${parcelas_seq.length}`);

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
       
    let tipo = 0;
    const currentPage = window.location.pathname;
    if (currentPage.includes('budget')) {
        tipo = 1;
    } else if (currentPage.includes('work_order')) {
        tipo = 3;
    }
    
    console.log(`[Salvar] Tipo de pedido detectado: ${tipo}`);
    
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
        centro_custo_id: $('#centro_custo_id').val() || 0,
        tipo: tipo,
        tipo_pedido_id: $('#tipo_pedido_id').val() || 0,
        tabela_id: $('#tabela_id').val(),
        forma_pagamento_id: $('#forma_pagamento_id').val(),
        lig_id_usuario: 1,

        // OBSERVAÇÕES
        observacoes: $('#observacoes').val(),
        observacoes2: $('#observacoes2').val(),
        complemento: $('#complemento').val(),
        serie_id: $('#serie_id').val() || 0,
        indicador_presenca: $('#indicador_presenca').val() || 0,
        intermediador_marketplace_id: $('#intermediador_marketplace_id').val() || 0,
        intermediador_pagamento_id: $('#intermediador_pagamento_id').val() || 0,
        
        // FRETE
        frete: $('#frete').val() || 'S',
        transportadora_id: $('#transportadora_id').val() || 0,
        quantidade: $('#quantidade').val() || 0,
        quantidade_fiscal: $('#quantidade_fiscal').val() || 0,
        especie: $('#especie').val() || '',
        marca: $('#marca').val() || '',
        numero: $('#numero').val() || 0,
        valor_frete: parseFloat($('#valor_frete').val().replace('.','').replace(',','.')) || 0,
        valor_seguro: parseFloat($('#valor_seguro').val().replace('.','').replace(',','.')) || 0,

        // VEÍCULO
        placa_veiculo: $('#placa_veiculo').val() || '',
        estado_veiculo: $('#estado_veiculo').val() || '',
        rntc_veiculo: $('#rntc_veiculo').val() || '',
        placa_reboque_1: $('#placa_reboque_1').val() || '',
        estado_reboque_1: $('#estado_reboque_1').val() || '',
        rntc_reboque_1: $('#rntc_reboque_1').val() || '',
        placa_reboque_2: $('#placa_reboque_2').val() || '',
        estado_reboque_2: $('#estado_reboque_2').val() || '',
        rntc_reboque_2: $('#rntc_reboque_2').val() || '',

        // TOTAIS
        tributos: ($('#tributos').val()=='on' || $('#tributos').is(':checked')) ? 'S' : 'N',
        base_ipi: parseFloat($('#base_ipi').val().replace('.','').replace(',','.')) || 0,
        total_ipi: parseFloat($('#total_ipi').val().replace('.','').replace(',','.')) || 0,
        subtr_irff: ($('#subtr_irff').val()=='on' || $('#subtr_irff').is(':checked')) ? 'S' : 'N',
        irrf: parseFloat($('#irrf').val().replace('.','').replace(',','.')) || 0,
        subtr_inss: ($('#subtr_inss').val()=='on' || $('#subtr_inss').is(':checked')) ? 'S' : 'N',
        inss: parseFloat($('#inss').val().replace('.','').replace(',','.')) || 0,
        confins_dest: parseFloat($('#confins_dest').val().replace('.','').replace(',','.')) || 0,
        pis_dest: parseFloat($('#pis_dest').val().replace('.','').replace(',','.')) || 0,
        csll_dest: parseFloat($('#csll_dest').val().replace('.','').replace(',','.')) || 0,
        base_icms_sub: parseFloat($('#base_icms_sub').val().replace('.','').replace(',','.')) || 0,
        valor_icms_sub: parseFloat($('#valor_icms_sub').val().replace('.','').replace(',','.')) || 0,
        valor_icms_rec: parseFloat($('#valor_icms_rec').val().replace('.','').replace(',','.')) || 0,
        base_fcp: parseFloat($('#base_fcp').val().replace('.','').replace(',','.')) || 0,
        valor_fcp: parseFloat($('#valor_fcp').val().replace('.','').replace(',','.')) || 0,
        base_issqn: parseFloat($('#base_issqn').val().replace('.','').replace(',','.')) || 0,
        issqn: parseFloat($('#issqn').val().replace('.','').replace(',','.')) || 0,
        issqn_retido: parseFloat($('#issqn_retido').val().replace('.','').replace(',','.')) || 0,

        frete_seguro: parseFloat($('#frete_seguro').val().replace('.','').replace(',','.')) || 0,
        outras_despesas: parseFloat($('#outras_despesas').val().replace('.','').replace(',','.')) || 0,
        qtde_produtos: parseFloat($('#qtde_produtos').val().replace('.','').replace(',','.')) || 0,
        total_produtos: parseFloat($('#total_produtos').val().replace('.','').replace(',','.')) || 0,
        per_desconto_produto: parseFloat($('#per_desconto_produto').val().replace('.','').replace(',','.')) || 0,
        desconto_produto: parseFloat($('#desconto_produto').val().replace('.','').replace(',','.')) || 0,
        qtde_servicos: parseFloat($('#qtde_servicos').val().replace('.','').replace(',','.')) || 0,
        per_desconto_servico: parseFloat($('#per_desconto_servico').val().replace('.','').replace(',','.')) || 0,
        desconto_servico: parseFloat($('#desconto_servico').val().replace('.','').replace(',','.')) || 0,
        adic_financeiro: parseFloat($('#adic_financeiro').val().replace('.','').replace(',','.')) || 0,
        total_geral: parseFloat($('#total_geral').val().replace('.','').replace(',','.')) || 0,
        data_cancelamento: "0001-01-01",
        
        destacar: "N",
        data_inicio_separacao: null,
        peso_bruto: 0,
        peso_liquido: 0,
        data_prazo_faturamento: "1870-01-01",
        ultima_atualizacao: $('#data_cadastro').val()+' '+$('#hora_cadastro').val(),
        data_atualizacao_integracao: "1899-12-30 00:00:00",
        situacao: situacao,

        // CAMPOS ADICIONAIS
        data_pedido: "0001-01-01",
        hora_pedido: "00:00:00",
        data_aprov: "0001-01-01",
        hora_aprov: "00:00:00",
        veiculo: 0,
        pis_subtr: 0,
        confins_subtr: 0,
        data_inicio: $('#data_cadastro').val(),
        hora_inicio: $('#hora_cadastro').val(),
        data_termino: "0001-01-01",
        hora_termino: "00:00:00",
        cod_prod_os: 0,
        tipos_os: 0,
        tecnico_execucao_os_id: 0,
        tecnico_orcamento_os_id: 0,
        caminho_fotos: "[]",
        logradouro: "",
        numero: "",
        complemento: "",
        bairro: "",
        cidade: "",
        estado: "",
        cep: "",
        codigo_ibge: "",
        id_projeto: 0,
        data_entrega: "0000-00-00",

        produtos,
        servicos,
        parcelas,
    };

    // Status e técnico se existirem
    if($("#status").val() != undefined)
        pedido.status = $("#status").val();
    if($("#tecnico_id").val() != undefined)
        pedido.tecnico_orcamento_os_id = $("#tecnico_id").val();

    console.log('[Salvar] Objeto pedido construído:', pedido);
    console.log('[Salvar] Campos críticos:', {
        filial_id: pedido.filial_id,
        cliente_id: pedido.cliente_id,
        vendedor_id: pedido.vendedor_id,
        setor_id: pedido.setor_id,
        tipo: pedido.tipo,
        situacao: pedido.situacao
    });

    let result = null
    let json = JSON.stringify(pedido)
    
    console.log('[Salvar] JSON a ser enviado:', json.substring(0, 500) + '...');

    try {
        // Corrigindo a chamada da API
        if(pedido.codigo == '' || pedido.codigo == null || pedido.codigo == undefined){
            console.log('[Salvar] Criando novo pedido via POST...');
            result = await api_post('/pedido', json)
        }else{
            console.log('[Salvar] Atualizando pedido existente via PUT...');
            // Corrigido: passando o código corretamente
            result = await api_put('/pedido/' + pedido.codigo, json)
        }

        console.log('[Salvar] Resposta da API:', result);
        console.log('[Salvar] Result tem codigo?', result && result.codigo);
        console.log('[Salvar] Result completo:', JSON.stringify(result, null, 2));

        $('#salvar_btn').html('Salvar')
        $('#salvar_btn').attr('disabled', false)
        $('#salvar_finalizar_btn').html('Salvar e Finalizar')
        $('#salvar_finalizar_btn').attr('disabled', false)

        if(result && result.codigo) {
            console.log(`[Salvar] Pedido salvo com sucesso: ${result.codigo}`);
            Swal.fire({
                title: "Sucesso!",
                text: `Orçamento #${result.codigo} salvo com sucesso.`,
                icon: "success",
                confirmButtonText: "OK"
            }).then(() => {
                // Redireciona para /general/sales após sucesso
                location.href = '/general/sales';
            });
        } else {
            console.error('❌ [Salvar] Erro ao salvar pedido. Resultado:', result);
            
            let errorMessage = "Erro ao salvar o pedido";
            if (result && result.message) {
                errorMessage = result.message;
            } else if (result && result.erro) {
                errorMessage = result.erro;
            } else if (result && typeof result === 'string') {
                errorMessage = result;
            }
            
            // Em caso de erro na resposta, mas sem exception, redireciona sem mostrar erro
            console.warn('[Salvar] Redirecionando para /general/sales devido a erro na resposta');
            location.href = '/general/sales';
        }
    } catch (error) {
        console.error('[Salvar] Erro na requisição:', error);
        $('#salvar_btn').html('Salvar')
        $('#salvar_btn').attr('disabled', false)
        $('#salvar_finalizar_btn').html('Salvar e Finalizar')
        $('#salvar_finalizar_btn').attr('disabled', false)
        
        // Redireciona imediatamente para /general/sales sem mostrar erro
        console.warn('[Salvar] Redirecionando para /general/sales devido a erro na requisição');
        location.href = '/general/sales';
    }
}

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
        erro = true;
    }
    if($('#vendedor_id').val() == ''){
        erro = true;
    }
    if($('#hora_previsao').val() == ''){
        $('#hora_previsao').addClass('is-invalid')
        erro = true;
    }
    if($('#setor_id').val() == ''){
        erro = true;
    }

    if($('#indicador_presenca').val() >= 2){
        if($('#intermediador_marketplace_id').val() == ''){
            $('#intermediador_marketplace').closest('.panel-collapse').show();
            $('#intermediador_marketplace_id').addClass('is-invalid')
            $('#intermediador_marketplace').addClass('is-invalid')
            erro = true;
        }
        if($('#intermediador_pagamento_id').val() == ''){
            $('#intermediador_pagamento_id').closest('.panel-collapse').show();
            $('#intermediador_pagamento_id').addClass('is-invalid')
            $('#intermediador_pagamento').addClass('is-invalid')
            erro = true;
        }
    }
    
    if($('#forma_pagamento_id').val() == ''){
        $('#forma_pagamento_id').closest('.panel-collapse').show();
        $('#forma_pagamento').addClass('is-invalid')
        $('#forma_pagamento_id').addClass('is-invalid')
        erro = true;
    }
    
    return erro;
}

export { Salvar }